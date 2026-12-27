// Guarda do repositório público: o que o CLAUDE.md proíbe e dá para conferir sem leitura.
//
// Modos (primeiro argumento):
//   comando     PreToolUse de Bash/PowerShell. Recusa `git push` forçado, `git commit --no-verify` e mensagem de commit
//               com assinatura de IA; e recusa commitar num clone sem o pre-commit ligado.
//   pos-push    PostToolUse de Bash/PowerShell. Depois de um `git push`, lembra de acompanhar a CI até o fim.
//   pre-commit  Chamado por .githooks/pre-commit em todo commit, do Claude ou feito à mão. Recusa projeto real, cópia do
//               banco, chave, certificado, segredo e dado pessoal nas linhas que entram.
//
// Dado pessoal nunca é escrito neste arquivo, que é público. Os valores vêm de dois lugares fora do Git:
//   - .env: senhas, e-mail e endereço na rede de casa;
//   - .claude/hooks/guarda-do-repositorio.local.txt: uma linha por termo proibido, ou `arquivo:caminho` para um arquivo
//     com mudança só desta máquina. Linha com # é comentário.
// A recusa diz o arquivo e o motivo, nunca o valor. Testes: node --test .claude/hooks/guarda-do-repositorio.teste.mjs

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const ARQUIVOS_PROIBIDOS = [
  [/(^|\/)\.env(\.(?!example$)[^/]+)?$/, 'arquivo de ambiente, com senhas'],
  [/(^|\/)docs\/referencia\/projeto-[^/]*\.json$|(^|\/)testes\/local\//, 'projeto real do dono'],
  [/\.(dump|pgdump|bak)$/i, 'cópia do banco'],
  [/\.(pem|key|p12|pfx|crt|cer)$/i, 'chave ou certificado'],
  [/(^|\/)guarda-do-repositorio\.local\.txt$/, 'lista de dados pessoais'],
];

const SEGREDOS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'chave privada'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{30,}/, 'token do GitHub'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}/, 'chave da Anthropic'],
  [/\bAKIA[A-Z0-9]{16}\b/, 'chave da AWS'],
  [/\beyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, 'token de login (JWT)'],
];

/** Valores do .env que não podem aparecer num commit: [valor, nome da variável]. Valor curto fica fora, para não dar falso positivo. */
export function valoresDoEnv(texto) {
  return texto.split(/\r?\n/).flatMap((l) => {
    const m = l.match(/^\s*([A-Z0-9_]*(?:SENHA|PASSWORD|SECRET|TOKEN|EMAIL|WIFI_IP)[A-Z0-9_]*)\s*=\s*["']?([^"'\r\n]*?)["']?\s*$/);
    return m && m[2].length >= 8 ? [[m[2], `valor de ${m[1]} do .env`]] : [];
  });
}

/** Lista local: { termos: [[texto, motivo]], arquivos: [caminho] }. */
export function listaLocal(texto) {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  return {
    termos: linhas.filter((l) => !l.startsWith('arquivo:')).map((l) => [l, 'termo da lista de dados pessoais']),
    arquivos: linhas.filter((l) => l.startsWith('arquivo:')).map((l) => l.slice(8).trim()),
  };
}

/** `entradas`: [{ arquivo, linhas }] com o que entra no commit. Devolve os problemas, sem o valor encontrado. */
export function problemasDoCommit(entradas, termos = [], arquivosLocais = []) {
  const achados = [];
  for (const { arquivo, linhas } of entradas) {
    for (const [regex, motivo] of ARQUIVOS_PROIBIDOS) if (regex.test(arquivo)) achados.push(`${arquivo}: ${motivo}`);
    if (arquivosLocais.includes(arquivo)) achados.push(`${arquivo}: tem mudança só desta máquina; tire com git restore --staged ${arquivo}`);
    for (const [regex, motivo] of SEGREDOS) if (regex.test(linhas)) achados.push(`${arquivo}: ${motivo}`);
    const minusculas = linhas.toLowerCase();
    for (const [termo, motivo] of termos) if (minusculas.includes(termo.toLowerCase())) achados.push(`${arquivo}: ${motivo}`);
  }
  return [...new Set(achados)];
}

const semHeredoc = (c) => c.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\s|$)/g, '$3');
/** Chamadas de `git <sub>` em posição de comando, com os argumentos até o fim do comando. */
function chamadas(comando, sub) {
  const regex = new RegExp(`(?:^|[;&|(\\n]|\\b(?:then|do|else)\\s)\\s*(?:\\w+=\\S*\\s+)*git(?:\\s+-[cC]\\s+\\S+)*\\s+${sub}\\b([^\\n;&|]*)`, 'g');
  return [...semHeredoc(comando).matchAll(regex)].map((m) => m[1]);
}

/** Motivo para recusar o comando, ou null. */
export function problemaDoComando(comando, preCommitLigado = true) {
  if (chamadas(comando, 'push').some((a) => /\s(--force\b|--force-with-lease\b|-[a-zA-Z]*f[a-zA-Z]*\b|\+\S)/.test(a))) {
    return 'O CLAUDE.md proíbe push forçado. Traga o que está no GitHub (git fetch e rebase ou merge) e envie sem forçar.';
  }
  const commits = chamadas(comando, 'commit');
  if (!commits.length) return null;
  if (commits.some((a) => /\s(--no-verify\b|-n\b)/.test(a))) return 'O commit não pode pular os hooks (--no-verify). Corrija o que o hook apontou.';
  if (/(^|["'\n])\s*(co-authored-by:|claude-session:|(🤖\s*)?generated with\b)/im.test(comando)) {
    return 'O CLAUDE.md proíbe assinatura ou atribuição de IA no commit, e isso vale mais que o padrão da ferramenta. Tire a linha.';
  }
  if (!preCommitLigado) return 'Este clone está sem a conferência do commit. Ligue com: git config core.hooksPath .githooks';
  return null;
}

export const fezPush = (comando) => chamadas(comando, 'push').some((a) => !/--dry-run|\s-n\b/.test(a));

// ---------------------------------------------------------------------------

const git = (args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const lerSeHouver = (caminho) => (existsSync(caminho) ? readFileSync(caminho, 'utf8') : '');
const responder = (evento, campos) => process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: evento, ...campos } }));

function comandoDaEntrada() {
  try { return String(JSON.parse(readFileSync(0, 'utf8') || '{}').tool_input?.command ?? ''); } catch { return ''; }
}

function preCommitLigado() {
  try { return git(['config', 'core.hooksPath']).trim() === '.githooks'; } catch { return false; }
}

function preCommit() {
  const entradas = git(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']).split('\0').filter(Boolean).map((arquivo) => ({
    arquivo,
    linhas: git(['diff', '--cached', '-U0', '--no-color', '--', arquivo]).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).join('\n'),
  }));
  const local = listaLocal(lerSeHouver(join(RAIZ, '.claude', 'hooks', 'guarda-do-repositorio.local.txt')));
  const problemas = problemasDoCommit(entradas, [...valoresDoEnv(lerSeHouver(join(RAIZ, '.env'))), ...local.termos], local.arquivos);
  if (!problemas.length) return;
  console.error(`Commit recusado: o repositório é público.\n${problemas.map((p) => `  - ${p}`).join('\n')}`);
  process.exitCode = 1;
}

function principal(modo) {
  if (modo === 'pre-commit') return preCommit();
  const comando = comandoDaEntrada();
  if (modo === 'comando') {
    const motivo = problemaDoComando(comando, preCommitLigado());
    if (motivo) responder('PreToolUse', { permissionDecision: 'deny', permissionDecisionReason: motivo });
  } else if (modo === 'pos-push' && fezPush(comando)) {
    responder('PostToolUse', { additionalContext: 'Houve um git push. A entrega só termina com a CI verde: acompanhe até o fim pela skill acompanhar-ci e conte o resultado ao dono, mesmo que seja falha.' });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal(process.argv[2]);
