"""
Gera uma release do Hortiva a partir da main: calcula a próxima versão (semver vX.Y.Z), monta as notas
pelos commits desde a última release, grava a versão (VERSION, version.ts do front e package.json do
front) num commit "chore(release): vX.Y.Z" na main, cria a tag anotada nesse commit e sobe a branch
release/release-vX.Y.Z.
O push da branch release/* dispara o pipeline de publicação, quando ele existir (Fase 8 do plano).

Uso (na raiz do repositório):
  python .claude/skills/gerar-release/scripts/release.py                 # simulação: não altera nada
  python .claude/skills/gerar-release/scripts/release.py --apply         # grava, commita, cria tag e sobe
  python .claude/skills/gerar-release/scripts/release.py --bump minor    # força o tipo (major|minor|patch|auto)

Versão automática (--bump auto, padrão): há commit feat desde a última release -> minor;
senão -> patch. Major só quando pedido explicitamente. Primeira release: v1.0.0.

Árvore de trabalho: mudanças NÃO relacionadas (do usuário) são permitidas e ficam de fora — o commit
da release leva só os arquivos de versão. Bloqueia se algum arquivo de versão tiver mudança pendente
ou se a main local diferir do origin (commit não enviado).
"""
import argparse
import json
import re
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
VERSION_FILE = ROOT / 'VERSION'
FRONT_VERSION_TS = ROOT / 'frontend' / 'src' / 'app' / 'core' / 'version.ts'
FRONT_PACKAGE = ROOT / 'frontend' / 'package.json'
VERSION_FILES = (VERSION_FILE, FRONT_VERSION_TS, FRONT_PACKAGE)

VERSION_RE = re.compile(r'^v(\d+)\.(\d+)\.(\d+)$')
BRANCH_PREFIX = 'release/release-'
FIRST_VERSION = (1, 0, 0)

# Tipo do commit (padrão do projeto: tipo(escopo): descrição) -> seção das notas.
SECTIONS = [
    ('feat', 'Funcionalidades'),
    ('fix', 'Correções'),
    ('perf', 'Desempenho'),
    ('refactor', 'Refatorações'),
    ('docs', 'Documentação'),
    ('test', 'Testes'),
    ('chore', 'Manutenção e governança'),
]
SUBJECT_RE = re.compile(r'^(?P<type>[a-z]+)(?:\((?P<scope>[^)]*)\))?!?:\s*(?P<desc>.+)$')


def git(*args: str, check: bool = True) -> str:
    res = subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if check and res.returncode != 0:
        raise SystemExit(f'FALHOU: git {" ".join(args)}\n{res.stderr.strip()}')
    return res.stdout.strip()


def parse(tag: str) -> tuple[int, int, int] | None:
    m = VERSION_RE.match(tag)
    return (int(m[1]), int(m[2]), int(m[3])) if m else None


def fmt(v: tuple[int, int, int]) -> str:
    return f'v{v[0]}.{v[1]}.{v[2]}'


def rel(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()


def last_release() -> tuple[tuple[int, int, int], str] | None:
    """Maior versão entre as tags locais/remotas e as branches release/release-v* do origin."""
    found: dict[tuple[int, int, int], str] = {}
    for tag in git('tag', '-l', 'v*').splitlines():
        if (v := parse(tag.strip())):
            found[v] = tag.strip()
    for line in git('ls-remote', '--tags', '--heads', 'origin', check=False).splitlines():
        ref = line.split('\t')[-1]
        name = ref.removeprefix('refs/tags/').removeprefix(f'refs/heads/{BRANCH_PREFIX}').removesuffix('^{}')
        if (v := parse(name)):
            found.setdefault(v, name)
    if not found:
        return None
    best = max(found)
    return best, found[best]


def commits_since(tag: str | None) -> list[str]:
    rng = f'{tag}..origin/main' if tag and git('rev-parse', '-q', '--verify', f'refs/tags/{tag}', check=False) else 'origin/main'
    subjects = git('log', rng, '--format=%s', '--no-merges').splitlines()
    # O commit que grava a versão de uma release não entra nas notas da seguinte.
    return [x for x in subjects if x.strip() and not x.startswith('chore(release)')]


def next_version(current: tuple[int, int, int] | None, bump: str, subjects: list[str]) -> tuple[tuple[int, int, int], str]:
    if current is None:
        return FIRST_VERSION, 'primeira release'
    if bump == 'auto':
        has_feat = any((m := SUBJECT_RE.match(s)) and m['type'] == 'feat' for s in subjects)
        bump = 'minor' if has_feat else 'patch'
        reason = 'há funcionalidades novas (feat)' if has_feat else 'só correções e manutenção'
    else:
        reason = f'tipo pedido: {bump}'
    major, minor, patch = current
    if bump == 'major':
        return (major + 1, 0, 0), reason
    if bump == 'minor':
        return (major, minor + 1, 0), reason
    return (major, minor, patch + 1), reason


def release_notes(version: str, subjects: list[str], first: bool) -> str:
    """Notas em texto puro (mesma regra dos commits: sem markdown, listas com hífen)."""
    lines = [f'Release {version} ({date.today().isoformat()})', '']
    if first:
        # Primeira release: o histórico inteiro não cabe numa nota útil — vai o resumo por tipo.
        counts: dict[str, int] = {}
        for s in subjects:
            m = SUBJECT_RE.match(s)
            key = m['type'] if m else 'outros'
            counts[key] = counts.get(key, 0) + 1
        lines += ['Primeira release versionada do Hortiva (marco inicial do ciclo de releases).',
                  f'Commits até aqui: {len(subjects)}', '']
        for t, title in SECTIONS:
            if counts.get(t):
                lines.append(f'- {title}: {counts.pop(t)}')
        if sum(counts.values()):
            lines.append(f'- Outros: {sum(counts.values())}')
        return '\n'.join(lines).rstrip() + '\n'

    groups: dict[str, list[str]] = {}
    others: list[str] = []
    for s in subjects:
        m = SUBJECT_RE.match(s)
        if m and any(m['type'] == t for t, _ in SECTIONS):
            scope = f"{m['scope']}: " if m['scope'] else ''
            groups.setdefault(m['type'], []).append(f"- {scope}{m['desc']}")
        else:
            others.append(f'- {s}')
    for t, title in SECTIONS:
        if groups.get(t):
            lines += [title, *groups[t], '']
    if others:
        lines += ['Outros', *others, '']
    if not subjects:
        lines += ['Sem mudanças desde a release anterior.', '']
    return '\n'.join(lines).rstrip() + '\n'


def write_version_files(version: str) -> list[str]:
    """Grava a versão (sem o "v") nos arquivos lidos pela API (VERSION) e pelo front."""
    number = version.removeprefix('v')
    VERSION_FILE.write_bytes(f'{number}\n'.encode('utf-8'))
    FRONT_VERSION_TS.write_bytes((
        '// Gerado pela skill gerar-release (scripts/release.py) a partir do arquivo VERSION — não editar à mão.\n'
        f"export const APP_VERSION = '{number}';\n"
    ).encode('utf-8'))
    raw = FRONT_PACKAGE.read_bytes().decode('utf-8')
    pkg = re.sub(r'("version"\s*:\s*")[^"]*(")', rf'\g<1>{number}\g<2>', raw, count=1)
    json.loads(pkg)  # continua JSON válido
    FRONT_PACKAGE.write_bytes(pkg.encode('utf-8'))  # preserva os finais de linha do arquivo
    return [rel(p) for p in VERSION_FILES]


def preflight() -> tuple[list[str], list[str]]:
    """Release só sai da main, igual à do origin e com os arquivos de versão intocados.
    Devolve (bloqueios, avisos). Mudanças não relacionadas são do usuário: só avisam."""
    problems: list[str] = []
    warnings: list[str] = []
    if git('rev-parse', '--abbrev-ref', 'HEAD') != 'main':
        problems.append('a release é gerada estando na branch main (git checkout main)')
    version_paths = {rel(p) for p in VERSION_FILES}
    # Sem strip na saída inteira: a 1ª linha do porcelain pode começar com espaço (" M arquivo").
    raw = subprocess.run(['git', 'status', '--porcelain'], cwd=ROOT, capture_output=True, text=True,
                         encoding='utf-8', errors='replace').stdout
    pending = [line for line in raw.splitlines() if line.strip()]
    touched = [line for line in pending if line[3:].strip().strip('"') in version_paths]
    if touched:
        problems.append('arquivos de versão com mudança pendente (só a release altera): '
                        + ', '.join(line[3:] for line in touched))
    others = [line for line in pending if line not in touched]
    if others:
        warnings.append(f'{len(others)} mudança(s) não commitada(s) fora dos arquivos de versão — ficam de fora da release:')
        warnings += [f'  {line}' for line in others]
    local = git('rev-parse', 'main', check=False)
    remote = git('rev-parse', 'origin/main', check=False)
    if not local or not remote:
        problems.append('branch main ou origin/main não encontrada')
    elif local != remote:
        ahead = git('rev-list', '--count', 'origin/main..main')
        behind = git('rev-list', '--count', 'main..origin/main')
        problems.append(f'main local difere do origin (à frente {ahead}, atrás {behind}) — faça push/pull antes')
    return problems, warnings


def main() -> int:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description='Gera release vX.Y.Z do Hortiva a partir da main.')
    parser.add_argument('--apply', action='store_true', help='Grava a versão, cria a tag e sobe a branch (sem isso, só simula).')
    parser.add_argument('--bump', choices=['auto', 'major', 'minor', 'patch'], default='auto')
    args = parser.parse_args()

    git('fetch', 'origin', '--tags', '--prune')
    previous = last_release()
    prev_tag = previous[1] if previous else None
    subjects = commits_since(prev_tag)
    version_t, reason = next_version(previous[0] if previous else None, args.bump, subjects)
    version = fmt(version_t)
    branch = f'{BRANCH_PREFIX}{version}'
    notes = release_notes(version, subjects, first=previous is None)

    print(f'Última release : {prev_tag or "(nenhuma)"}')
    print(f'Nova versão    : {version}  ({reason})')
    print(f'Branch         : {branch}  (a partir de origin/main {git("rev-parse", "--short", "origin/main")})')
    print(f'Commits        : {len(subjects)}')
    print('\n----- notas da tag -----')
    print(notes)

    problems, warnings = preflight()
    if git('rev-parse', '-q', '--verify', f'refs/tags/{version}', check=False):
        problems.append(f'a tag {version} já existe')
    if git('ls-remote', '--heads', 'origin', branch, check=False):
        problems.append(f'a branch {branch} já existe no origin')
    for w in warnings:
        print(w if w.startswith('  ') else f'AVISO: {w}')
    if problems:
        print('BLOQUEADO:')
        for p in problems:
            print(f'- {p}')
        return 1

    if not args.apply:
        print('Simulação OK. Rode com --apply para gravar a versão, criar a tag e subir a branch.')
        return 0

    # 1) Versão gravada num commit próprio na main, só com os arquivos de versão (o pathspec no
    #    commit garante que nada mais que esteja no index entra).
    files = write_version_files(version)
    git('add', '--', *files)
    git('commit', '-m', f'chore(release): {version}', '--', *files)
    git('push', 'origin', 'main')
    # 2) Tag anotada nesse commit e branch de release a partir dele.
    with tempfile.NamedTemporaryFile('w', encoding='utf-8', suffix='.txt', delete=False) as f:
        f.write(notes)
        notes_file = f.name
    git('tag', '-a', version, '-F', notes_file, 'HEAD')
    Path(notes_file).unlink(missing_ok=True)
    git('push', 'origin', f'HEAD:refs/heads/{branch}')
    git('push', 'origin', version)
    print(f'Release {version} criada: commit {git("rev-parse", "--short", "HEAD")}, tag {version} e branch {branch} enviadas ao origin.')
    print('Se o pipeline de publicação já existir (Fase 8 do plano), ele roda sozinho nessa branch.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
