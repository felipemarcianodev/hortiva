import { PLACE } from './constantes';
import { AQUECEDOR_LIGADO, COMPRESSOR_W, ficaNaAgua } from './aquario';
import { avisoDeEmenda, avisosDaPeca, avisosDeVao, avisosDoCano } from './avisos';
import { brutoDaParte } from './bruto';
import { calcularLitrosBacia, medirBacia, conterTerra } from './bacia';
import { litrosDoVaso, pack, pumpOf } from './calculos';
import { avisosDoCircuito } from './circuito';
import { route } from './canos';
import { furInfo, height, jw, placeOn, porId } from './geometria';
import { parts } from './partes';
import { place } from './posicionamento';
import type { Aviso, Corte, Parte, Peca, Projeto, Resultado } from './tipos';

/**
 * Calcula o projeto: plano de corte, canos, luvas, joelhos, isopor, energia e avisos.
 * Faz um clone profundo do projeto e aplica nele as mesmas mutações do `compute` do protótipo
 * (apoios, W da luz, posições resolvidas). A entrada nunca é mutada.
 * `ids` restringe o cálculo a um subconjunto de peças (o `compute(objs)` do protótipo).
 */
export function calcular(projeto: Projeto, ids?: string[]): Resultado {
  const proj: Projeto = structuredClone(projeto);
  const ctx = proj, c = proj.cfg, K = (+c.kerf || 0) / 10;
  const avisos: Aviso[] = [];
  const all: Parte[] = [];
  const objs: Peca[] = ids ? proj.objs.filter(o => ids.includes(o.id)) : proj.objs;

  proj.objs.forEach(o => { if (o.type === 'luz') o.W = Math.max(20, +o.W || 20); });
  // Uma volta por nível de apoio: bancada, reservatório e as bandejas empilhadas passam dos 3 níveis do protótipo.
  for (let i = 0; i < 6; i++) proj.objs.forEach(o => PLACE.includes(o.type) && o.apoio && placeOn(ctx, o));
  avisos.push(...avisosDeVao(ctx));
  proj.objs.forEach(o => (['isopor', 'bomba', 'chuveiro', 'timer', 'suspenso', 'janela'].includes(o.type) || jw(o)) && place(ctx, o));
  proj.objs.forEach(o => ficaNaAgua(o) && place(ctx, o));
  proj.objs.forEach(o => o.type === 'luz' && place(ctx, o));

  for (const o of objs) {
    if (o.type === 'cano') continue;
    const P = parts(ctx, o);
    P.forEach(p => p.o = o);
    all.push(...P);
    avisos.push(...avisosDaPeca(ctx, o));
  }

  const split = (list: Parte[], stock: number, label: string): Corte[] => {
    const cuts: Corte[] = [];
    list.forEach(p => {
      if (p.len! > stock) {
        const n = Math.ceil(p.len! / stock);
        p.split = n;
        avisos.push(avisoDeEmenda(p.o!.name, p.name!, p.len!, label));
        for (let k = 0; k < n; k++) cuts.push({ p, len: Math.min(stock, p.len! - k * stock) });
      } else cuts.push({ p, len: p.len! });
    });
    return cuts;
  };
  const tabs = all.filter(p => p.k === 'tabua' && p.len! > 0), cais = all.filter(p => p.k === 'caibro' && p.len! > 0 && !p.sec);
  // Madeira que sai do material bruto da própria peça (Hortiva) tem plano à parte e não entra nas barras do projeto.
  const comprar = (p: Parte): boolean => !brutoDaParte(ctx, p.o!, p);
  const tb = pack(split(tabs.filter(comprar), c.th, 'comprimento da tábua'), c.th, K), cb = pack(split(cais.filter(comprar), c.ch, 'comprimento do caibro'), c.ch, K);
  // Estacas de seção própria (andares do canteiro, Hortiva): um plano de corte por seção, em barras do comprimento do caibro.
  const secoes = new Map<string, { a: number; b: number; partes: Parte[] }>();
  all.filter(p => p.k === 'caibro' && p.len! > 0 && p.sec && comprar(p)).forEach(p => {
    const [a, b] = p.sec!, k = `${a}x${b}`;
    if (!secoes.has(k)) secoes.set(k, { a, b, partes: [] });
    secoes.get(k)!.partes.push(p);
  });
  const cbs = [...secoes.values()].map(s => ({ ...s, bins: pack(split(s.partes, c.ch, `comprimento da madeira de ${s.a} × ${s.b} cm`), c.ch, K) }));
  tb.forEach((b, i) => b.cuts.forEach(x => x.p!.b = i));

  const pipes = objs.filter(o => o.type === 'cano').map(o => ({ o, r: route(ctx, o) }));
  const pcuts: Corte[] = [], elbD: Record<string, number> = {}, luvD: Record<string, number> = {};
  let elb = 0, luvas = 0;
  pipes.forEach(({ o, r }) => {
    avisos.push(...avisosDoCano(ctx, o, r));
    if (!r) return;
    elb += r.elbows; elbD[o.dm] = (elbD[o.dm] || 0) + r.elbows;
    {
      const fu = proj.objs.find(x => x.type === 'chuveiro' && x.forma === 'furado' && x.cano === o.id);
      if (fu) {
        const f = furInfo(ctx, fu);
        let L = f.L, k = 0;
        while (L > 0.5) { const s2 = Math.min(L, c.pb); pcuts.push({ o, len: s2, dm: o.dm }); L -= s2; if (k++) { luvas++; luvD[o.dm] = (luvD[o.dm] || 0) + 1; } }
      }
    }
    r.segs.forEach(([u, v]) => {
      let L = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]), k = 0;
      while (L > 0.5) { const s = Math.min(L, c.pb); pcuts.push({ o, len: s, dm: o.dm }); L -= s; if (k++) { luvas++; luvD[o.dm] = (luvD[o.dm] || 0) + 1; } }
    });
  });
  avisos.push(...avisosDoCircuito(ctx).filter(a => objs.some(o => o.id === a.pecaId)));
  const byDm: Record<string, Corte[]> = {};
  pcuts.forEach(x => (byDm[x.dm] = byDm[x.dm] || []).push(x));
  const pb = Object.entries(byDm).map(([dm, l]) => ({ dm, bins: pack(l, c.pb, K) }));
  const hinge = all.filter(p => p.k === 'metal');
  const lit = objs.filter(o => o.type === 'suspenso').reduce((s, o) => s + Math.PI * ((+o.D || 25) / 2) ** 2 * height(ctx, o) * 0.6 / 1000, 0)
    + objs.filter(o => o.type === 'caixa').reduce((s, o) => s + Math.max(0, (o.L - 2 * c.tt) * (o.W - 2 * c.tt) * (o.H - (o.fundo ? c.tt : 0))) / 1000, 0)
    + objs.filter(o => o.type === 'vaso').reduce((s, o) => s + litrosDoVaso(o), 0)
    + objs.filter(conterTerra).reduce((s, o) => s + calcularLitrosBacia(medirBacia(o), medirBacia(o).cheio), 0);
  const iso = all.filter(p => p.k === 'isopor'), isoA = iso.reduce((s, p) => s + p.w! * p.h!, 0) / 1e4, isoBy: Record<string, number> = {};
  iso.forEach(p => { const e = +p.o!.e || 2; isoBy[e] = (isoBy[e] || 0) + 1; });
  const lights = objs.filter(o => o.type === 'luz'), pumps = objs.filter(o => o.type === 'bomba');
  // Luz no canteiro com andares (Hortiva): o fio desce pela estaca até o chão e segue para a tomada.
  const cable = lights.reduce((s, o) => s + (o.fix === 'parede' ? 200 : o.fix === 'andar' || o.fix === 'estaca' ? Math.max(0, o.y) + 200 : Math.max(0, c.rh - (o.y + 6)) + 200), 0);
  const kwh = (lights.reduce((s, o) => s + o.W, 0) * 12 + pumps.reduce((s, o) => {
    const t = proj.objs.find(x => x.type === 'timer' && porId(ctx, x.cano)?.de === o.em), f = t && +t.cada > 0 ? Math.min(1, Math.max(0, +t.dura) / +t.cada) : 1;
    return s + pumpOf(o.vz)[2] * f;
  }, 0) * 24
    // Aquecedor e compressor de ar do filtro de esponja (Hortiva): o termostato liga só parte do dia.
    + objs.reduce((s, o) => s + (o.type === 'aquecedor' ? (+o.W || 0) * AQUECEDOR_LIGADO : o.type === 'esponja' ? COMPRESSOR_W : 0), 0) * 24) * 30 / 1000;
  const ferro = all.filter(p => p.k === 'ferro').reduce((s, p) => s + p.len!, 0), fio = all.filter(p => p.k === 'fio').reduce((s, p) => s + p.len!, 0);
  return {
    projeto: proj, objs, elbD, luvD, all, tabs, cais, tb, cb, cbs, pipes, pb, elb, luvas, hinge, lit, iso, isoA, isoBy, lights, pumps, cable, kwh, ferro, fio, avisos,
    pets: all.filter(p => p.k === 'pet').length, potes: all.filter(p => p.k === 'pote').length,
  };
}

/** Avisos do projeto (as regras de validação do simulador). */
export function validar(projeto: Projeto): Aviso[] { return calcular(projeto).avisos; }

