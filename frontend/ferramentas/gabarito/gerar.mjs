// Gera os gabaritos do domínio executando o PRÓPRIO protótipo (docs/referencia/simulador.html) no jsdom.
// Para cada frontend/src/dominio/testes/fixtures/<nome>.json grava o Resumo em ../gabaritos/<nome>.json
// (e, para a fixture "migracao", também <nome>.carregado.json com o estado logo depois de migrate()).
// Como rodar: cd frontend && node ferramentas/gabarito/gerar.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { abrir, resumo, arred, RAIZ } from './harness.mjs';

const base = path.join(RAIZ, 'frontend/src/dominio/testes');
const dirFix = path.join(base, 'fixtures');
const dirGab = path.join(base, 'gabaritos');
mkdirSync(dirGab, { recursive: true });
const grava = (arq, obj) => writeFileSync(arq, JSON.stringify(obj, null, 2) + '\n');

let n = 0;
for (const f of readdirSync(dirFix).filter(f => f.endsWith('.json')).sort()) {
  const nome = f.replace(/\.json$/, '');
  const { sim, carregado } = await abrir(JSON.parse(readFileSync(path.join(dirFix, f), 'utf8')));
  const r = resumo(sim, carregado);
  grava(path.join(dirGab, nome + '.json'), r);
  n++;
  if (nome === 'migracao') { grava(path.join(dirGab, 'migracao.carregado.json'), carregado); n++; }
  console.log(`${nome}: ${r.objs.length} peças, ${r.avisos.length} avisos`);
}

// Projetos reais (testes/local/, fora do Git): mesmo gabarito, só nesta máquina.
const dirLocal = path.join(base, 'local');
if (existsSync(path.join(dirLocal, 'fixtures'))) {
  mkdirSync(path.join(dirLocal, 'gabaritos'), { recursive: true });
  for (const f of readdirSync(path.join(dirLocal, 'fixtures')).filter(f => f.endsWith('.json')).sort()) {
    const { sim, carregado } = await abrir(JSON.parse(readFileSync(path.join(dirLocal, 'fixtures', f), 'utf8')));
    const r = resumo(sim, carregado);
    grava(path.join(dirLocal, 'gabaritos', f), r);
    console.log(`local/${f.replace(/\.json$/, '')}: ${r.objs.length} peças, ${r.avisos.length} avisos`);
  }
}

// Operações sobre o projeto, comparadas à parte: isoTile (cobrirComIsopor), isoCut (cortarIsoporEmVolta),
// qBase (pecasDaCotacao) e subset (subconjuntoDaCotacao). Os números saem arredondados (a 4ª casa).
const redondo = v => Array.isArray(v) ? v.map(redondo) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redondo(x)])) : typeof v === 'number' ? arred(v) + 0 : v;
const copia = v => JSON.parse(JSON.stringify(v));
const lerFix = nome => JSON.parse(readFileSync(path.join(dirFix, nome + '.json'), 'utf8'));
// Lê um número do texto da tela do protótipo ("R$ 1.234,56" ou "7 de 9 cotados").
const numero = t => { const m = /-?[\d.]*\d(?:,\d+)?/.exec(t); return m ? +m[0].replace(/\./g, '').replace(',', '.') : null; };
const NOMES_DAS_LOJAS = ['Atacado & Cia', 'Casa do Cultivo', 'Loja 3'];

/**
 * Cenários de preços conhecidos para as chaves dos itens (um valor por loja; null = sem preço).
 * No protótipo os preços são o texto digitado, então vazio, número como texto e zero também entram.
 */
const CENARIOS = {
  // loja 1 completa, loja 2 incompleta, loja 3 com empates, vazios e zero
  padrao: i => [10 + i * 1.5, i % 3 === 0 ? null : 9 + i * 2, i % 4 === 0 ? 10 + i * 1.5 : i % 4 === 1 ? 0 : i % 4 === 2 ? null : 20 + i],
  // loja 3 completa e a mais barata; as outras incompletas
  'loja3-completa': i => [i % 2 ? null : 10 + i, i % 3 ? 12 + i : null, 8 + i * 0.8],
  // nenhuma loja tem todos os preços
  'nenhuma-completa': i => [i === 2 ? null : 10 + i, i === 3 ? null : 11 + i, i === 4 ? null : 12 + i],
  // duas lojas completas com o mesmo total: a de menor índice vence
  empate: i => [10 + i, 10 + i, 30 + i],
  'sem-precos': () => [null, null, null],
};

/** Roda o renderQuotes do protótipo (nos 3 modos e nos cenários de preços) e lê números e textos da tela. */
function lerRenderQuotes(sim, carregado, janela, modos) {
  const doc = janela.document;
  const txt = el => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const uniao = new Set();
  for (const [modo, extra] of Object.entries(modos)) {
    sim.setS(copia(carregado));
    sim.getS().quotes = { ...sim.getS().quotes, mode: modo, ids: [], ...extra };
    sim.buyItems(sim.compute(sim.subset())).forEach(i => uniao.add(i.key));
  }
  const chaves = [...uniao];
  const saida = { lojas: NOMES_DAS_LOJAS, cenarios: {} };
  for (const [nomeDoCenario, fn] of Object.entries(CENARIOS)) {
    const precos = {}, prices = {};
    chaves.forEach((k, i) => {
      const p = fn(i);
      precos[k] = p;
      prices[k] = p.map((v, j) => v == null ? '' : j === 1 ? String(v) : v);
    });
    const cen = { precos, modos: {} };
    for (const [modo, extra] of Object.entries(modos)) {
      sim.setS(copia(carregado));
      const S = sim.getS();
      S.quotes = { ...S.quotes, mode: modo, ids: [], ...extra, stores: [...NOMES_DAS_LOJAS], prices: copia(prices) };
      doc.getElementById('qtb').dataset.keys = '';
      sim.renderQuotes();
      const kpis = [...doc.querySelectorAll('#qk .kpi')].map(k => ({ valor: txt(k.querySelector('b')), texto: txt(k.querySelector('span')) }));
      const linhas = [...doc.querySelectorAll('#qtb tr')].map(tr => {
        const ins = [...tr.querySelectorAll('input')];
        return { chave: ins[0]?.dataset.q ?? null, melhorTotal: numero(txt(tr.cells[5])), destaques: ins.map(i => i.classList.contains('win')) };
      });
      cen.modos[modo] = {
        titulo: txt(doc.getElementById('qhead')),
        totais: [1, 2, 3].map(j => numero(kpis[j].valor)),
        cotados: [1, 2, 3].map(j => numero(/(\d+) de \d+ cotados/.exec(kpis[j].texto)[1])),
        totalDeItens: linhas.length,
        melhorTotal: numero(kpis[0].valor),
        lojaMaisBarata: kpis[4].valor === '—' ? null : NOMES_DAS_LOJAS.indexOf(kpis[4].valor),
        textoDaLojaMaisBarata: kpis[4].texto,
        linhas,
        porStatus: [...doc.querySelectorAll('#sts div')].map(d => numero(txt(d.querySelector('b')))),
      };
    }
    saida.cenarios[nomeDoCenario] = cen;
  }
  return saida;
}
const operacoes = { isoTile: {}, isoCut: {}, cotacao: {} };
{
  // obstaculos: o projeto é calculado antes (compute posiciona as peças), como na tela
  const { sim, carregado } = await abrir(lerFix('obstaculos'));
  const aplica = fn => {
    sim.setS(copia(carregado));
    sim.compute();
    const r = fn(sim.getS());
    const S = sim.getS();
    return { seq: S.seq, ultima: r ? r.id : null, objs: redondo(S.objs.map(copia)) };
  };
  for (const par of ['fundo', 'esq', 'dir', 'chao', 'teto']) operacoes.isoTile[par] = aplica(() => sim.isoTile(par));
  for (const id of carregado.objs.filter(o => o.type === 'isopor').map(o => o.id)) operacoes.isoCut[id] = aplica(S => sim.isoCut(sim.byId(id)));
}
{
  const { sim, carregado, janela } = await abrir(lerFix('cotacao'));
  const ids = ['o1', 'o3'];
  const modos = { all: {}, st1: {}, custom: { ids } };
  for (const [modo, extra] of Object.entries(modos)) {
    sim.setS(copia(carregado));
    sim.getS().quotes = { ...sim.getS().quotes, mode: modo, ids: [], ...extra };
    const sub = sim.subset();
    // a cotação calcula só o subconjunto: compute(subset()) e buyItems
    const compras = sim.buyItems(sim.compute(sub)).map(i => ({ key: i.key, name: i.name, qty: redondo(i.qty), unit: i.unit, detail: i.detail }));
    operacoes.cotacao[modo] = { ids: extra.ids ?? [], base: sim.qBase().map(o => o.id), subconjunto: sub.map(o => o.id), compras };
  }
  operacoes.cotacao.resumo = lerRenderQuotes(sim, carregado, janela, modos);
}
grava(path.join(dirGab, 'operacoes.json'), operacoes);
n++;
console.log(`${n} gabaritos gerados.`);
process.exit(0);
