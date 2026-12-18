import { RODS } from './constantes';
import { peso, rodInfo } from './calculos';
import { route } from './canos';
import { itensDeCompra } from './compras';
import type { Resultado, Resumo } from './tipos';

/** Arredonda na 4ª casa; o `+ 0` troca -0 por 0. */
const arred = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;
const finito = (v: unknown): v is number => typeof v === 'number' && isFinite(v);

/** Formato estável do resultado, comparado com o gabarito gerado pelo protótipo. */
export function resumir(r: Resultado): Resumo {
  const ctx = r.projeto;
  const objs: Resumo['objs'] = r.objs.map(o => {
    const item: Resumo['objs'][number] = { id: o.id } as Resumo['objs'][number];
    if (finito(o.x)) item.x = arred(o.x);
    if (finito(o.y)) item.y = arred(o.y);
    if (finito(o.z)) item.z = arred(o.z);
    item.rot = finito(o.rot) ? arred(o.rot) : (isFinite(+o.rot) ? arred(+o.rot) : 0);
    if (finito(o.W)) item.W = arred(o.W);
    return item;
  });
  const canos: Resumo['canos'] = {};
  r.pb.forEach(p => { canos[p.dm] = p.bins.map(b => b.cuts.map(x => arred(x.len))); });
  const rotas: Resumo['rotas'] = {};
  r.objs.filter(o => o.type === 'cano').forEach(o => {
    const rt = route(ctx, o);
    rotas[o.id] = rt ? { pts: rt.pts.map(p => p.map(arred)), needPump: !!rt.needPump, lift: arred(rt.lift), elbows: rt.elbows, len: arred(rt.len) } : null;
  });
  const pesos: Resumo['pesos'] = {}, rodizios: Resumo['rodizios'] = {};
  r.objs.filter(o => o.type !== 'cano').forEach(o => {
    pesos[o.id] = arred(peso(ctx, o));
    if (RODS[o.rod]) { const ri = rodInfo(ctx, o)!; rodizios[o.id] = { kg: arred(ri.kg), n: ri.n, per: arred(ri.per), ok: ri.ok }; }
  });
  return {
    objs,
    avisos: r.avisos.map(a => ({ pecaId: a.pecaId, texto: a.texto })),
    tabuas: r.tb.map(b => b.cuts.map(x => arred(x.len))),
    caibros: r.cb.map(b => b.cuts.map(x => arred(x.len))),
    ...(r.cbs.length ? { madeiras: Object.fromEntries(r.cbs.map(s => [`${s.a}x${s.b}`, s.bins.map(b => b.cuts.map(x => arred(x.len)))])) } : {}),
    canos, rotas, pesos, rodizios,
    compras: itensDeCompra(r).map(i => ({ ...i, qty: arred(i.qty) })),
    totais: { elb: r.elb, luvas: r.luvas, lit: arred(r.lit), isoA: arred(r.isoA), cable: arred(r.cable), kwh: arred(r.kwh), ferro: arred(r.ferro), fio: arred(r.fio), pets: r.pets, potes: r.potes },
  };
}
