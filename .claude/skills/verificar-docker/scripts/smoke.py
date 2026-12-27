"""
Smoke test do Hortiva no Docker local (skill verificar-docker).

Uso (na raiz do repositório):
  python .claude/skills/verificar-docker/scripts/smoke.py            # testa o que está no ar
  python .claude/skills/verificar-docker/scripts/smoke.py --rebuild  # recria os containers antes

Confere também se há outro Docker na máquina com uma cópia do Hortiva e se o Wi-Fi serve o último build.
Imprime uma linha por verificação e sai com código 1 se alguma falhar. Só biblioteca padrão.
"""
import argparse
import json
import re
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[4]
WEB = 'http://localhost:4210'
API = 'http://localhost:5140'
CONTAINERS = ('hortiva-postgres', 'hortiva-keycloak', 'hortiva-api', 'hortiva-web')

resultados: list[tuple[bool, str, str]] = []


def checar(nome: str, ok: bool, detalhe: str = '') -> None:
    resultados.append((ok, nome, detalhe))
    print(f"{'OK   ' if ok else 'FALHA'} {nome}{f' ({detalhe})' if detalhe else ''}")


def get(url: str, timeout: float = 10, contexto: ssl.SSLContext | None = None) -> tuple[int, str, str]:
    try:
        with urllib.request.urlopen(url, timeout=timeout, context=contexto) as r:
            return r.status, r.headers.get('Content-Type', ''), r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get('Content-Type', ''), e.read().decode('utf-8', 'replace')
    except Exception as e:  # conexão recusada, timeout
        return 0, '', str(e)


def esperar(url: str, segundos: int) -> bool:
    fim = time.time() + segundos
    while time.time() < fim:
        if get(url, timeout=5)[0] == 200:
            return True
        time.sleep(3)
    return False


def docker(*args: str) -> str:
    try:
        return subprocess.run(['docker', *args], capture_output=True, text=True, timeout=15).stdout
    except subprocess.TimeoutExpired:
        return ''


def checar_dockers() -> None:
    """Docker do sistema e Docker Desktop são separados: cada um tem os próprios containers, imagens e bancos."""
    atual = docker('context', 'show').strip()
    com_hortiva = {}
    for contexto in docker('context', 'ls', '--format', '{{.Name}}').split():
        nomes = docker('--context', contexto, 'ps', '-a', '--filter', 'name=^hortiva-(web|api|postgres|keycloak|wifi)$', '--format', '{{.Names}} ({{.State}})')
        if nomes.strip():
            com_hortiva[contexto] = nomes.split('\n')[:-1]
    if len(com_hortiva) < 2:
        checar('um Docker só com o Hortiva', True, f'em uso: {atual}')
        return
    checar('um Docker só com o Hortiva', False, f'há cópias em {len(com_hortiva)}; em uso: {atual}. Pergunte ao dono qual vale antes de parar uma delas')
    for contexto, nomes in com_hortiva.items():
        print(f'      {contexto}: {", ".join(nomes)}')


def script_principal(index: str) -> str | None:
    m = re.search(r'main-[A-Z0-9]+\.js', index)
    return m.group(0) if m else None


def checar_wifi() -> None:
    """O hortiva-wifi guarda uma cópia do site feita no build da imagem: sem novo build, o celular vê a versão antiga."""
    env = RAIZ / '.env'
    valores = dict(l.split('=', 1) for l in env.read_text().splitlines() if '=' in l and not l.startswith('#')) if env.exists() else {}
    if 'wifi' not in valores.get('COMPOSE_PROFILES', ''):
        print('----- Wi-Fi desligado: sem conferência')
        return
    sem_conferir = ssl.create_default_context()  # certificado próprio, conferido no aparelho
    sem_conferir.check_hostname = False
    sem_conferir.verify_mode = ssl.CERT_NONE
    status, _, index = get(f"https://{valores.get('HORTIVA_WIFI_IP', '').strip()}:4211/", contexto=sem_conferir)
    servido = script_principal(index)
    checar('Wi-Fi responde com o index', status == 200 and servido is not None, f'HTTP {status}')
    local = RAIZ / 'frontend' / 'dist' / 'hortiva-web' / 'browser' / 'index.html'
    if servido and local.exists():
        esperado = script_principal(local.read_text())
        checar('Wi-Fi serve o último npm run build', servido == esperado, f'servido {servido}, build {esperado}')


def main() -> int:
    parser = argparse.ArgumentParser(description='Smoke test do Hortiva no Docker local.')
    parser.add_argument('--rebuild', action='store_true', help='recria os containers antes de testar')
    args = parser.parse_args()

    if args.rebuild:
        subprocess.run(['docker', 'compose', 'up', '-d', '--build'], cwd=RAIZ, check=True)

    checar_dockers()

    estados = subprocess.run(
        ['docker', 'inspect', '--format', '{{.Name}} {{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}', *CONTAINERS],
        capture_output=True, text=True,
    ).stdout.split('\n')
    for linha in filter(None, estados):
        nome, status, *saude = linha.lstrip('/').split()
        ok = status == 'running' and (not saude or saude[0] == 'healthy')
        checar(f'container {nome}', ok, ' '.join([status, *saude]))
    if len([l for l in estados if l]) < len(CONTAINERS):
        checar('todos os containers existem', False, 'rode com --rebuild')

    status, _, corpo = get(f'{API}/api/health')
    banco = json.loads(corpo).get('verificacoes', {}).get('banco') if status == 200 else None
    checar('API /api/health direto', status == 200 and banco == 'Healthy', f'HTTP {status}, banco {banco}')

    if not esperar(f'{WEB}/', 300):
        checar('front responde', False, 'ng serve não respondeu em 5 minutos')
    else:
        status, tipo, index = get(f'{WEB}/')
        checar('front responde com o index', status == 200 and '<app-root' in index, f'HTTP {status}')
        status, _, profunda = get(f'{WEB}/rota/que/nao/existe')
        checar('rota profunda cai no index', status == 200 and '<app-root' in profunda, f'HTTP {status}')
        script = next((p.split('"')[0] for p in index.split('src="')[1:] if p.split('"')[0].endswith('.js')), None)
        status = get(f'{WEB}/{script}')[0] if script else 0
        checar('assets do front servidos', status == 200, f'{script}: HTTP {status}')
        status, _, corpo = get(f'{WEB}/api/health')
        checar('proxy /api do front para a API', status == 200 and 'Healthy' in corpo, f'HTTP {status}')
        status, _, corpo = get(f'{WEB}/sso/realms/hortiva/.well-known/openid-configuration')
        emissor = json.loads(corpo).get('issuer') if status == 200 else None
        checar('login pelo proxy do front', emissor == f'{WEB}/sso/realms/hortiva', f'HTTP {status}, emissor {emissor}')
        status = get(f'{WEB}/api/projetos')[0]
        checar('API recusa quem não entrou', status == 401, f'HTTP {status}')

    checar_wifi()

    falhas = [r for r in resultados if not r[0]]
    print(f'\n{len(resultados) - len(falhas)} OK, {len(falhas)} falha(s).')
    return 1 if falhas else 0


if __name__ == '__main__':
    sys.exit(main())
