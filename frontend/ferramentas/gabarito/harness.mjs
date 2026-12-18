// Harness compartilhado: carrega o protótipo (docs/referencia/simulador.html) no jsdom,
// só em memória, e expõe as funções internas em window.__sim.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { JSDOM, VirtualConsole } from 'jsdom';

const aqui = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(aqui, '../../..');
const HTML = readFileSync(path.join(RAIZ, 'docs/referencia/simulador.html'), 'utf8');
const CHAVE = 'simulador-cultivo-v1';
const ULTIMA = 'if(hot?.ready)hot.ready(boot);else boot(hot?.data);';
const SNAP = 'hot?.snapshot(()=>S);';

function preparar(html) {
  html = html.replace(/<script\s+[^>]*src=[^>]*>\s*<\/script>/gi, '');
  if (!html.includes(ULTIMA) || !html.includes(SNAP)) throw new Error('Protótipo mudou: âncoras de substituição não encontradas.');
  // guarda o estado logo depois de migrate() (boot chama migrate antes do snapshot)
  html = html.replace(SNAP, `window.__carregado=JSON.parse(JSON.stringify({cfg:S.cfg,seq:S.seq,objs:S.objs,quotes:S.quotes}));${SNAP}`);
  html = html.replace(ULTIMA, `${ULTIMA}
window.__sim={compute,buyItems,peso,rodInfo,route,getS:()=>S,setS:v=>{S=v},addObj,isoTile,isoCut,example,box,byId,fmt,TYPES,PUMPS,TAMB,minFlow,qBase,subset,renderQuotes};`);
  return html;
}

/** Abre o protótipo com o projeto (objeto JSON ou null para o exemplo) e devolve { sim, janela, carregado }. */
export async function abrir(projeto) {
  const html = preparar(HTML);
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    url: 'http://localhost/',
    virtualConsole: vc,
    beforeParse(w) {
      if (projeto) w.localStorage.setItem(CHAVE, JSON.stringify(projeto));
      w.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      w.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
      w.confirm = () => true;
      w.alert = () => {};
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView ??= () => {};
    },
  });
  const w = dom.window;
  if (!w.__sim) throw new Error('boot falhou: ' + erros.join(' | '));
  return { sim: w.__sim, janela: w, carregado: w.__carregado, erros };
}

export const arred = v => Math.round(v * 1e4) / 1e4;

/** Monta o Resumo no formato do contrato, a partir do projeto já migrado. */
export function resumo(sim, carregado) {
  sim.setS(JSON.parse(JSON.stringify(carregado)));
  const S = sim.getS();
  const r = sim.compute();
  const compras = sim.buyItems(r);
  const n = v => (typeof v === 'number' ? arred(v) : v);
  const pts = p => p.map(q => q.map(arred));
  const res = {
    objs: S.objs.map(o => {
      const x = { id: o.id };
      // cano não tem posição: x, y e z só entram quando numéricos
      for (const k of ['x', 'y', 'z']) if (typeof o[k] === 'number' && isFinite(o[k])) x[k] = arred(o[k]);
      x.rot = arred(+o.rot || 0);
      if (typeof o.W === 'number') x.W = arred(o.W);
      return x;
    }),
    avisos: r.warns.map(w => (typeof w === 'string' ? { pecaId: null, texto: w } : { pecaId: w.id ?? null, texto: w.t })),
    tabuas: r.tb.map(b => b.cuts.map(c => arred(c.len))),
    caibros: r.cb.map(b => b.cuts.map(c => arred(c.len))),
    canos: Object.fromEntries(r.pb.map(p => [String(p.dm), p.bins.map(b => b.cuts.map(c => arred(c.len)))])),
    rotas: {},
    pesos: {},
    rodizios: {},
    compras: compras.map(i => ({ key: i.key, name: i.name, qty: n(i.qty), unit: i.unit, detail: i.detail })),
    totais: { elb: r.elb, luvas: r.luvas, lit: arred(r.lit), isoA: arred(r.isoA), cable: arred(r.cable), kwh: arred(r.kwh), ferro: arred(r.ferro), fio: arred(r.fio), pets: r.pets, potes: r.potes },
  };
  // canos: a chave do protótipo é o diâmetro; barras de r.pb já vêm agrupadas por diâmetro
  S.objs.forEach(o => {
    if (o.type === 'cano') {
      const rt = sim.route(o);
      res.rotas[o.id] = rt ? { pts: pts(rt.pts), needPump: rt.needPump, lift: arred(rt.lift), elbows: rt.elbows, len: arred(rt.len) } : null;
    } else {
      res.pesos[o.id] = arred(sim.peso(o));
      const ri = sim.rodInfo(o);
      if (ri) res.rodizios[o.id] = { kg: arred(ri.kg), n: ri.n, per: arred(ri.per), ok: ri.ok };
    }
  });
  return res;
}
