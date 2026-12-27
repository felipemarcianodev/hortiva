// Padrão de código: o que dá para medir sem opinião em C# e TypeScript. A norma está no CLAUDE.md e em docs/padrao-de-codigo.md.
//
// Regras: método com até 50 linhas (tamanho), nome começando por verbo no infinitivo (infinitivo) e sem preposição
// (preposicao), e record no lugar de class só de leitura em C# (record).
//
// Modos (primeiro argumento):
//   pos-edicao  PostToolUse de Edit/Write/MultiEdit. Aponta na hora o que a edição trouxe de novo fora do padrão e, pela regra
//               do escoteiro, o que já estava fora dentro de um método que foi alterado. A comparação é com a versão do HEAD.
//   conferir    Pre-commit e CI. Falha se o total de alguma regra for diferente do registrado em padrao-codigo.limites.json:
//               para cima é código novo fora do padrão; para baixo é dívida paga, que precisa ser registrada.
//   divida      Registra os totais atuais. Recusa aumento, salvo com --inicial.
//   listar      Mostra o que está fora do padrão, no projeto todo ou só nos caminhos que contêm o texto do segundo argumento.
//
// Exceção justificada: o nome do método ou da classe em padrao-codigo.excecoes.txt, um por linha, com o motivo depois de #.
// A leitura é aproximada, sem compilador: na dúvida, ela deixa passar. Testes: node --test .claude/hooks/padrao-codigo.teste.mjs

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PASTA = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(PASTA, '..', '..');
const LIMITES = join(PASTA, 'padrao-codigo.limites.json');
const MAXIMO_LINHAS = 50;
const REGRAS = ['tamanho', 'infinitivo', 'preposicao', 'record'];

const FORA = /(^|\/)(node_modules|dist|bin|obj|\.angular|coverage|Migrations|migrations|tests?|testes|e2e|ferramentas|\.claude|scripts)\/|\.Tests?\/|\.(spec|test|teste|d|g|designer)\.(ts|cs)$|Tests?\.cs$|ModelSnapshot\.cs$/i;
const PREPOSICOES = new Set('de do da dos das em no na nos nas por pelo pela pelos pelas para com sem ao aos ate sobre entre'.split(' '));
// Verbos em inglês que as plataformas usam; no imperativo, equivalem ao infinitivo.
const VERBOS = new Set(`add use map get set configure invoke execute handle dispose build create update delete remove find load save read
  write send receive validate parse format convert transform register resolve reset clear open close start stop run check ensure apply
  try is has can should equals compare match render show hide toggle select filter sort group merge split join copy move fetch list
  count sum init initialize destroy bind emit dispatch publish subscribe consume enqueue process generate calculate compute import
  export upload download refresh retry cancel confirm submit search query seed migrate notify log track observe intercept authorize
  authenticate login logout connect disconnect encode decode encrypt decrypt hash sign verify normalize sanitize append insert replace
  increment decrement push pop lock unlock wait throw raise next activate deactivate enable disable write to on ng main
  accept analyze approve ask change choose clamp claim classify clean clip commit complete compose cut decide describe detect discard
  dismiss draft draw edit end enrich escape evaluate exists expand extract fail fill finish fit flush focus go invalidate keep link mark
  mask matches mock navigate patch pick place plan post prepare preview probe propose protect record reject release reload rename reopen
  report request require reschedule resend restore review revoke schedule scroll setup skip strip suggest summarize switch sync test
  translate trim truncate undo unprotect upsert walk wrap zoom`.split(/\s+/));
const NAO_E_TIPO = /^(return|await|new|throw|else|in|is|as|case|yield|using|namespace|class|record|struct|interface|enum|delegate|operator|goto|not|and|or|when|where|var|out|ref|select|from|public|private|protected|internal|static|async|virtual|override|abstract|sealed|partial|extern|unsafe|readonly)$/;
const NAO_E_METODO = new Set('if for while switch catch return constructor function super with await typeof new do else throw'.split(' '));

/** Troca comentário, texto e regex por espaço, sem mudar posição nem quebra de linha. */
export function mascarar(texto, linguagem) {
  const saida = texto.split('');
  const apagar = (de, ate) => { for (let k = de; k < ate && k < saida.length; k++) if (saida[k] !== '\n') saida[k] = ' '; return ate; };
  const fimDoTexto = (i, aspas) => { let k = i + 1; while (k < texto.length && texto[k] !== aspas && texto[k] !== '\n') k += texto[k] === '\\' ? 2 : 1; return k + 1; };
  const fimDoModelo = (i) => {
    let k = i + 1;
    while (k < texto.length && texto[k] !== '`') {
      if (texto[k] === '\\') { k += 2; continue; }
      if (texto[k] === '$' && texto[k + 1] === '{') {
        let nivel = 1; k += 2;
        while (k < texto.length && nivel > 0) {
          if (texto[k] === '`') { k = fimDoModelo(k); continue; }
          if (texto[k] === '"' || texto[k] === "'") { k = fimDoTexto(k, texto[k]); continue; }
          if (texto[k] === '{') nivel++;
          if (texto[k] === '}') nivel--;
          k++;
        }
        continue;
      }
      k++;
    }
    return k + 1;
  };
  let i = 0;
  while (i < texto.length) {
    const c = texto[i], d = texto[i + 1];
    if (c === '/' && d === '/') { const f = texto.indexOf('\n', i); i = apagar(i, f < 0 ? texto.length : f); }
    else if (c === '/' && d === '*') { const f = texto.indexOf('*/', i + 2); i = apagar(i, f < 0 ? texto.length : f + 2); }
    else if (linguagem === 'cs' && texto.startsWith('"""', i)) {
      const aspas = texto.slice(i).match(/^"+/)[0], f = texto.indexOf(aspas, i + aspas.length);
      i = apagar(i, f < 0 ? texto.length : f + aspas.length);
    } else if (linguagem === 'cs' && c === '"' && /@\$?$/.test(texto.slice(Math.max(0, i - 2), i))) {
      let k = i + 1;
      while (k < texto.length && !(texto[k] === '"' && texto[k + 1] !== '"')) k += texto[k] === '"' ? 2 : 1;
      i = apagar(i, k + 1);
    } else if (c === '"' || c === "'") i = apagar(i, fimDoTexto(i, c));
    else if (linguagem === 'ts' && c === '`') i = apagar(i, fimDoModelo(i));
    else if (linguagem === 'ts' && c === '/' && /(^|[(,=:[!&|?{};\n]|\breturn|=>)\s*$/.test(texto.slice(Math.max(0, i - 20), i))) {
      let k = i + 1, classe = false;
      while (k < texto.length && texto[k] !== '\n' && (classe || texto[k] !== '/')) {
        if (texto[k] === '\\') k++; else if (texto[k] === '[') classe = true; else if (texto[k] === ']') classe = false;
        k++;
      }
      i = apagar(i, k + 1);
    } else i++;
  }
  return saida.join('');
}

const PARES = { '(': ')', '[': ']', '{': '}' };
/** Posição do fechamento do par aberto em `i`, ou -1. */
function achar(m, i) {
  let nivel = 0;
  for (let k = i; k < m.length; k++) {
    if (PARES[m[k]]) nivel++;
    else if (m[k] === ')' || m[k] === ']' || m[k] === '}') if (--nivel === 0) return k;
  }
  return -1;
}
const pular = (m, i) => { while (/\s/.test(m[i] ?? '')) i++; return i; };
/** Fim de uma expressão: o `;` ou a `,` do mesmo nível, ou o fechamento de quem a contém. */
function acharFim(m, i, virgula) {
  let nivel = 0;
  for (let k = i; k < m.length; k++) {
    if (PARES[m[k]]) nivel++;
    else if (')]}'.includes(m[k])) { if (--nivel < 0) return k - 1; }
    else if (nivel === 0 && (m[k] === ';' || (virgula && m[k] === ','))) return k;
  }
  return m.length - 1;
}

function acharFimCs(m, parenteses) {
  let k = pular(m, achar(m, parenteses) + 1);
  if (m.startsWith('where', k)) while (k < m.length && m[k] !== '{' && m[k] !== ';' && !m.startsWith('=>', k)) k++;
  if (m[k] === '{') return achar(m, k);
  if (m.startsWith('=>', k)) return acharFim(m, k + 2, false);
  return m[k] === ';' ? k : -1;
}

function acharFimTs(m, parenteses, seta) {
  let k = pular(m, achar(m, parenteses) + 1);
  if (m[k] === ':') {
    k = pular(m, k + 1);
    for (; k < m.length; k++) {
      if (m[k] === '{' && !/[:|&<,(>=]\s*$|\bis\s*$/.test(m.slice(Math.max(0, k - 8), k))) break;
      if (PARES[m[k]]) { k = achar(m, k); if (k < 0) return -1; continue; }
      if (seta && m.startsWith('=>', k)) break;
      if (m[k] === ';' || m[k] === '=') return -1;
    }
  }
  if (seta) {
    if (!m.startsWith('=>', k)) return -1;
    k = pular(m, k + 2);
    return m[k] === '{' ? achar(m, k) : acharFim(m, k, true);
  }
  return m[k] === '{' ? achar(m, k) : -1;
}

const contarLinhas = (m, de, ate) => m.slice(de, ate).split('\n').length;

/** Métodos e funções: [{ nome, linha, linhas, corpo, livre }]. `livre`: o nome vem de fora (override) e não é cobrado. */
export function extrairMetodos(texto, linguagem) {
  const m = mascarar(texto, linguagem), metodos = [];
  const guardar = (nome, inicio, fim, livre = false) => {
    if (fim < 0) return;
    metodos.push({ nome, linha: contarLinhas(m, 0, inicio), linhas: contarLinhas(m, inicio, fim + 1), corpo: texto.slice(inicio, fim + 1), livre });
  };
  if (linguagem === 'cs') {
    const regex = /^[ \t]*((?:\[[^\]\n]*\][ \t]*)*(?:(?:public|private|protected|internal|static|async|virtual|override|abstract|sealed|partial|extern|unsafe|new)[ \t]+)*)([\w(][\w<>[\],.?() \t]*?[ \t]+)([A-Z]\w*)[ \t]*(?:<[^>()\n]*>)?[ \t]*\(/gm;
    for (const a of m.matchAll(regex)) {
      const tipo = a[2].trim();
      if (tipo.split(/[^\w]+/).filter(Boolean).some((p) => NAO_E_TIPO.test(p)) || /^[a-z]\w*\(/.test(tipo)) continue;
      guardar(a[3], a.index + a[0].search(/\S/), acharFimCs(m, a.index + a[0].length - 1), /\boverride\b/.test(a[1]));
    }
    return metodos;
  }
  const formas = [
    [/^[ \t]*(?:export[ \t]+)?(?:default[ \t]+)?(?:async[ \t]+)?function[ \t]*\*?[ \t]*([\w$]+)[ \t]*(?:<[^(\n]*>)?[ \t]*\(/gm, false],
    [/^[ \t]*(?:(?:public|private|protected|static|async|override|readonly)[ \t]+)*([a-z#][\w$]*)[ \t]*(?:<[^(\n]*>)?[ \t]*\(/gm, false],
    [/^[ \t]*(?:export[ \t]+)?(?:const[ \t]+)?(?:(?:public|private|protected|static|readonly)[ \t]+)*([\w$#]+)(?:[ \t]*:[^=\n]+)?[ \t]*=[ \t]*(?:async[ \t]*)?(?:<[^(\n]*>)?\(/gm, true],
  ];
  for (const [regex, seta] of formas) for (const a of m.matchAll(regex)) {
    if (NAO_E_METODO.has(a[1])) continue;
    guardar(a[1].replace('#', ''), a.index + a[0].search(/\S/), acharFimTs(m, a.index + a[0].length - 1, seta), /\boverride\b/.test(a[0]));
  }
  return metodos;
}

/** Classes C# que só têm propriedade de leitura e nenhum comportamento de instância. */
export function extrairClassesLeitura(texto) {
  const m = mascarar(texto, 'cs'), classes = [];
  for (const a of m.matchAll(/^[ \t]*((?:public|internal|private|protected|sealed|partial|file)[ \t]+)*class[ \t]+(\w+)[^{;]*\{/gm)) {
    if (/\b(static|abstract)\b/.test(a[0]) || /(Exception|Attribute|Options|Controller)$/.test(a[2])) continue;
    const abre = a.index + a[0].length - 1, corpo = m.slice(abre + 1, achar(m, abre));
    const leitura = (corpo.match(/\{\s*get;\s*(?:init;\s*)?\}/g) ?? []).length;
    const muda = /\bset;|\bset\s*[{=]|^\s*(?:private|protected|internal|public)\s+(?!static|const|readonly)[\w<>[\],.? ]+\s\w+\s*(?:=[^>][^;]*)?;/m.test(corpo);
    const age = extrairMetodos(corpo, 'cs').some((x) => !x.livre && !/^\s*(?:\w+\s+)*static\b/.test(x.corpo));
    const campos = /\bprivate\s+readonly\b/.test(corpo);
    if (leitura && !muda && !age && !campos) classes.push({ nome: a[2], linha: contarLinhas(m, 0, a.index + 1), corpo: texto.slice(a.index, abre + corpo.length + 2) });
  }
  return classes;
}

const separar = (nome) => nome.replace(/Async$/, '').match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g)?.map((p) => p.toLowerCase()) ?? [];

/** O que está fora do padrão num arquivo: [{ regra, nome, linha, tamanho, corpo, texto }]. */
export function verificar(texto, linguagem, excecoes = new Set()) {
  const achados = [];
  for (const { nome, linha, linhas, corpo, livre } of extrairMetodos(texto, linguagem)) {
    const apontar = (regra, frase) => achados.push({ regra, nome, linha, tamanho: linhas, corpo, texto: frase });
    if (linhas > MAXIMO_LINHAS && !excecoes.has(nome)) apontar('tamanho', `${nome} tem ${linhas} linhas; o limite é ${MAXIMO_LINHAS}. Divida em passos com nome.`);
    if (livre || excecoes.has(nome) || /(Guard|Interceptor|Resolver|Validator|Fn)$/.test(nome)) continue;
    const palavras = separar(nome);
    if (!palavras.length) continue;
    const verbo = VERBOS.has(palavras[0]) || (palavras[0] !== 'por' && /[aeio]r$/.test(palavras[0]));
    if (!verbo) apontar('infinitivo', `${nome} não começa por verbo no infinitivo.`);
    const preposicao = palavras.slice(1).find((p) => PREPOSICOES.has(p));
    if (preposicao) apontar('preposicao', `${nome} tem a preposição "${preposicao}".`);
  }
  if (linguagem === 'cs') for (const c of extrairClassesLeitura(texto)) {
    if (!excecoes.has(c.nome)) achados.push({ regra: 'record', nome: c.nome, linha: c.linha, tamanho: 0, corpo: c.corpo, texto: `${c.nome} é só de leitura: use record.` });
  }
  return achados;
}

/** Separa o que é novo do que já existia no HEAD e está num trecho alterado. */
export function comparar(atuais, antigos) {
  const restantes = antigos.slice(), novos = [], tocados = [];
  for (const a of atuais) {
    const iguais = restantes.map((x, k) => [x, k]).filter(([x]) => x.regra === a.regra && x.nome === a.nome);
    const par = iguais.find(([x]) => x.corpo === a.corpo) ?? iguais[0];
    if (!par) { novos.push(a); continue; }
    restantes.splice(par[1], 1);
    if (a.regra === 'tamanho' && a.tamanho > par[0].tamanho) novos.push(a);
    else if (a.corpo !== par[0].corpo) tocados.push(a);
  }
  return { novos, tocados };
}

// ---------------------------------------------------------------------------

const git = (args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const obterLinguagem = (caminho) => (/\.cs$/.test(caminho) ? 'cs' : /\.ts$/.test(caminho) ? 'ts' : null);

function lerExcecoes() {
  const caminho = join(PASTA, 'padrao-codigo.excecoes.txt');
  if (!existsSync(caminho)) return new Set();
  return new Set(readFileSync(caminho, 'utf8').split(/\r?\n/).map((l) => l.split('#')[0].trim()).filter(Boolean));
}

function varrer(filtro = '') {
  const excecoes = lerExcecoes();
  const arquivos = [...new Set(git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0'))];
  return arquivos.filter((a) => obterLinguagem(a) && !FORA.test(a) && a.includes(filtro) && existsSync(join(RAIZ, a)))
    .flatMap((a) => verificar(readFileSync(join(RAIZ, a), 'utf8'), obterLinguagem(a), excecoes).map((x) => ({ arquivo: a, ...x })));
}

const contar = (achados) => Object.fromEntries(REGRAS.map((r) => [r, achados.filter((a) => a.regra === r).length]));
const lerLimites = () => (existsSync(LIMITES) ? JSON.parse(readFileSync(LIMITES, 'utf8')) : null);

function posEdicao() {
  let entrada;
  try { entrada = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return; }
  const caminho = entrada.tool_input?.file_path;
  if (!caminho) return;
  const relativo = relative(RAIZ, isAbsolute(caminho) ? caminho : resolve(RAIZ, caminho)).replace(/\\/g, '/');
  const linguagem = obterLinguagem(relativo);
  if (!linguagem || relativo.startsWith('..') || FORA.test(relativo)) return;
  let antes = '';
  try { antes = git(['show', `HEAD:${relativo}`]); } catch { /* arquivo novo */ }
  const excecoes = lerExcecoes();
  const { novos, tocados } = comparar(verificar(readFileSync(join(RAIZ, relativo), 'utf8'), linguagem, excecoes), verificar(antes, linguagem, excecoes));
  if (!novos.length && !tocados.length) return;
  const mostrar = (lista) => lista.slice(0, 15).map((a) => `  - linha ${a.linha}: ${a.texto}`).join('\n');
  process.stdout.write(JSON.stringify({
    decision: 'block',
    reason: `Padrão de código em ${relativo}.` +
      (novos.length ? `\nNovo fora do padrão, corrija agora:\n${mostrar(novos)}` : '') +
      (tocados.length ? `\nJá estava fora do padrão e você mexeu nele (regra do escoteiro): corrija se couber nesta mudança.\n${mostrar(tocados)}` : '') +
      '\nRegras em docs/padrao-de-codigo.md. Nome imposto por framework ou biblioteca entra, com o motivo, em .claude/hooks/padrao-codigo.excecoes.txt.',
  }));
}

function conferir() {
  const limites = lerLimites(), totais = contar(varrer());
  if (!limites) { console.error('Falta registrar a dívida inicial: node .claude/hooks/padrao-codigo.mjs divida --inicial'); process.exitCode = 1; return; }
  const subiram = REGRAS.filter((r) => totais[r] > (limites[r] ?? 0)), desceram = REGRAS.filter((r) => totais[r] < (limites[r] ?? 0));
  for (const r of subiram) console.error(`Padrão de código: "${r}" subiu de ${limites[r] ?? 0} para ${totais[r]}. Veja com: node .claude/hooks/padrao-codigo.mjs listar`);
  for (const r of desceram) console.error(`Padrão de código: "${r}" desceu de ${limites[r]} para ${totais[r]}. Registre com: node .claude/hooks/padrao-codigo.mjs divida`);
  if (subiram.length || desceram.length) process.exitCode = 1;
  else console.log(`Padrão de código sem mudança: ${REGRAS.map((r) => `${r} ${totais[r]}`).join(', ')}.`);
}

function registrarDivida(inicial) {
  const limites = lerLimites(), totais = contar(varrer());
  if (limites && !inicial && REGRAS.some((r) => totais[r] > (limites[r] ?? 0))) {
    console.error('A dívida só pode diminuir. Corrija o código novo fora do padrão antes de registrar.');
    process.exitCode = 1;
    return;
  }
  writeFileSync(LIMITES, `${JSON.stringify(totais, null, 2)}\n`);
  console.log(`Dívida registrada: ${REGRAS.map((r) => `${r} ${totais[r]}`).join(', ')}.`);
}

function listar(filtro) {
  const achados = varrer(filtro);
  for (const a of achados.sort((x, y) => REGRAS.indexOf(x.regra) - REGRAS.indexOf(y.regra) || y.tamanho - x.tamanho)) console.log(`${a.regra}\t${a.arquivo}:${a.linha}\t${a.texto}`);
  console.log(`Total: ${REGRAS.map((r) => `${r} ${contar(achados)[r]}`).join(', ')}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [modo, argumento] = process.argv.slice(2);
  if (modo === 'pos-edicao') { try { posEdicao(); } catch { /* o hook nunca derruba a sessão */ } }
  else if (modo === 'conferir') conferir();
  else if (modo === 'divida') registrarDivida(argumento === '--inicial');
  else if (modo === 'listar') listar(argumento);
  else { console.error('Use: pos-edicao, conferir, divida ou listar.'); process.exitCode = 1; }
}
