"""
Smoke test do Hortiva no Docker local (skill verificar-docker).

Uso (na raiz do repositório):
  python .claude/skills/verificar-docker/scripts/smoke.py            # testa o que está no ar
  python .claude/skills/verificar-docker/scripts/smoke.py --rebuild  # recria os containers antes

Imprime uma linha por verificação e sai com código 1 se alguma falhar. Só biblioteca padrão.
"""
import argparse
import json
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


def get(url: str, timeout: float = 10) -> tuple[int, str, str]:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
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


def main() -> int:
    parser = argparse.ArgumentParser(description='Smoke test do Hortiva no Docker local.')
    parser.add_argument('--rebuild', action='store_true', help='recria os containers antes de testar')
    args = parser.parse_args()

    if args.rebuild:
        subprocess.run(['docker', 'compose', 'up', '-d', '--build'], cwd=RAIZ, check=True)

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

    falhas = [r for r in resultados if not r[0]]
    print(f'\n{len(resultados) - len(falhas)} OK, {len(falhas)} falha(s).')
    return 1 if falhas else 0


if __name__ == '__main__':
    sys.exit(main())
