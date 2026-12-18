// Gera os gabaritos do domínio executando o PRÓPRIO protótipo (docs/referencia/simulador.html) no jsdom.
// Para cada frontend/src/dominio/testes/fixtures/<nome>.json grava o Resumo em ../gabaritos/<nome>.json
// (e, para a fixture "migracao", também <nome>.carregado.json com o estado logo depois de migrate()).
// Como rodar: cd frontend && node ferramentas/gabarito/gerar.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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

// Operações sobre o projeto, comparadas à parte: isoTile (cobrirComIsopor), isoCut (cortarIsoporEmVolta),
// qBase (pecasDaCotacao) e subset (subconjuntoDaCotacao). Os números saem arredondados (a 4ª casa).
const redondo = v => Array.isArray(v) ? v.map(redondo) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redondo(x)])) : typeof v === 'number' ? arred(v) + 0 : v;
const copia = v => JSON.parse(JSON.stringify(v));
const lerFix = nome => JSON.parse(readFileSync(path.join(dirFix, nome + '.json'), 'utf8'));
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
  const { sim, carregado } = await abrir(lerFix('cotacao'));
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
}
grava(path.join(dirGab, 'operacoes.json'), operacoes);
n++;
console.log(`${n} gabaritos gerados.`);
process.exit(0);
