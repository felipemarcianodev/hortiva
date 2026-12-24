import { MADEIRA_TAMPO, PUMPS, RODS, VASO_MAT, VASO_PET } from './constantes';
import { andaresDoCanteiro, levels, lvIdx, medidasDoVaso } from './geometria';
import { parts } from './partes';
import { aguaRetida, pesoDaSementeira } from './sementeira';
import { litrosUteis, pesoDoTanqueVazio } from './tanque';
import type { Barra, CargaDoAndar, Contexto, Corte, InfoRodizio, Nivel, Peca } from './tipos';

export const vol = (o: Peca): number =>
  o.vol ? +o.vol
    : o.type === 'aquario' ? o.L * o.W * o.H / 1000
    : o.type === 'caixad' ? Math.PI * (o.D / 2) ** 2 * o.A / 1000 * 0.85
    : o.type === 'tambor' ? Math.PI * (o.D / 2) ** 2 * o.A / 1000
    : o.type === 'tanque' ? litrosUteis(o)
    : o.type === 'sementeira' ? aguaRetida(o)
    : 0;

/** Vazão mínima (L/h) da bomba de um recipiente: o aquário troca a água 4 vezes por hora. */
export const minFlow = (o: Peca): number => Math.ceil(vol(o) * (o.type === 'aquario' ? 4 : 1));

export const pumpOf = (v: any): number[] => PUMPS.find(p => p[0] === +v) || PUMPS[0];

/** Vazão (L/h) que sobra da bomba depois de subir `metros` (Hortiva, estimativa em linha reta até a altura máxima dela). */
export function vazaoNaAltura(v: any, metros: number): number {
  const p = pumpOf(v);
  return Math.max(0, p[0] * (1 - Math.max(0, metros) / p[1]));
}

/** Litros de terra de um vaso (85% do volume, como no canteiro). */
export function litrosDoVaso(o: Peca): number {
  if (o.formato === 'pet') return VASO_PET.litros;
  const [D, A] = medidasDoVaso(o), area = o.formato === 'quadrado' ? D * D : Math.PI * (D / 2) ** 2;
  return area * A * 0.85 / 1000;
}

/** Peso do vaso vazio, pelo material e pelo volume do vaso. */
export function pesoDoVasoVazio(o: Peca): number {
  if (o.formato === 'pet') return VASO_PET.kg;
  const [D, A] = medidasDoVaso(o), area = o.formato === 'quadrado' ? D * D : Math.PI * (D / 2) ** 2;
  return area * A / 1000 * (VASO_MAT[o.mat] || VASO_MAT['plastico'])[1];
}

export function pesoProprio(ctx: Contexto, o: Peca): number {
  let kg = 0;
  try { parts(ctx, o).forEach(p => { if (p.k === 'tabua' || p.k === 'caibro') kg += p.size![0] * p.size![1] * p.size![2] * 0.00055; }); } catch { /* como no protótipo */ }
  const T = ctx.cfg.tt;
  if (o.type === 'caixa') kg += Math.max(0, (o.L - 2 * T) * (o.W - 2 * T) * (o.H - (o.fundo ? T : 0))) / 1000 * 1.3;
  if (o.type === 'vaso') kg += litrosDoVaso(o) * 1.3 + pesoDoVasoVazio(o);
  if (o.type === 'tambor') kg += vol(o) + 10;
  if (o.type === 'caixad') kg += vol(o) + 20;
  if (o.type === 'aquario') kg += vol(o) * 1.3;
  if (o.type === 'sementeira') kg += pesoDaSementeira(o);
  if (o.type === 'tanque') kg += vol(o) + pesoDoTanqueVazio(o);
  if (o.type === 'jardim') kg += o.tipo === 'pet' ? Math.max(1, Math.round(o.n)) * 2.5
    : o.tipo === 'pvc' ? Math.max(1, Math.round(o.n)) * o.L / 100 * (3 + 6)
    : o.tipo === 'ripasc' ? Math.max(1, Math.round(o.n)) * Math.max(1, Math.round(o.col)) * 3.5 + o.L * o.H / 1500
    : o.L * o.H / 1500;
  return kg;
}

/** Peso da peça somado ao de tudo o que está apoiado nela (até 6 níveis). */
export function peso(ctx: Contexto, o: Peca, d = 0): number {
  return pesoProprio(ctx, o) + (d < 6 ? ctx.objs.filter(x => x.apoio === o.id && x !== o).reduce((s, x) => s + peso(ctx, x, d + 1), 0) : 0);
}

export function rodInfo(ctx: Contexto, o: Peca): InfoRodizio | null {
  const r = RODS[o.rod];
  if (!r) return null;
  const kg = peso(ctx, o), n = r.base ? 1 : Math.max(3, +o.nrod || 4), per = r.base ? kg : kg / Math.max(1, n - 1);
  return { r, kg, n, per, ok: per <= r.kg };
}

/** Plano de corte: primeira posição que cabe, das peças maiores para as menores. */
export function pack(cuts: Corte[], stock: number, K: number): Barra[] {
  cuts.sort((a, b) => b.len - a.len);
  const bins: Barra[] = [];
  for (const c of cuts) {
    let b = bins.find(b => b.rem >= c.len + K - 1e-9);
    if (!b) { b = { rem: stock + K, cuts: [] }; bins.push(b); }
    b.rem -= c.len + K; b.cuts.push(c); c.b = bins.indexOf(b);
  }
  return bins;
}

/**
 * Carga e capacidade estimada de cada andar de bancada do canteiro (Hortiva).
 * Carga: a madeira do andar mais tudo o que está apoiado nele. Capacidade: o menor valor entre a flexão
 * das tábuas do tampo e a flecha de vão/200, com a carga espalhada sobre o vão entre as estacas
 * (metade do vão com o reforço no meio).
 */
export function cargasDosAndares(ctx: Contexto, o: Peca): CargaDoAndar[] {
  const a = andaresDoCanteiro(ctx, o);
  if (!a.n) return [];
  const T = ctx.cfg.tt, { tensao, modulo, flecha } = MADEIRA_TAMPO;
  const vao = Math.max(1, (o.L - 2 * T - a.esa) / (a.meio ? 2 : 1)), W = Math.max(1, +o.W || 1);
  const flexao = 8 * tensao * W * T ** 2 / (6 * vao);
  const deflexao = 384 * modulo * (W * T ** 3 / 12) / (5 * flecha * vao ** 2);
  const capacidade = Math.min(flexao, deflexao);
  const madeira = parts(ctx, o).filter(p => (p.k === 'tabua' || p.k === 'caibro') && / do andar (\d+)$/.test(p.name || ''));
  return a.tampos.map((_, k) => {
    const n = k + 1, sufixo = ` do andar ${n}`;
    const kgMadeira = madeira.filter(p => p.name!.endsWith(sufixo)).reduce((s, p) => s + p.size![0] * p.size![1] * p.size![2] * 0.00055, 0);
    const kgPecas = ctx.objs.filter(x => x.apoio === o.id && x !== o && lvIdx(ctx, x, o) === n).reduce((s, x) => s + peso(ctx, x), 0);
    const kg = kgMadeira + kgPecas;
    return { andar: n, kg, capacidade, vao, ok: kg <= capacidade };
  });
}

/**
 * Carga e capacidade estimada de cada nível de uma bancada ou estante (Hortiva), com a mesma conta dos andares do
 * canteiro: carga espalhada, madeira de pinus e flecha de vão/200. Na bancada, as duas travessas compridas ajudam as tábuas;
 * na estante, as tábuas vencem o vão sozinhas.
 */
export function cargasDosNiveis(ctx: Contexto, o: Peca): Array<{ nivel: Nivel; kg: number; capacidade: number; ok: boolean; pecas: Peca[] }> {
  if (o.type !== 'bancada' && o.type !== 'estante') return [];
  const T = ctx.cfg.tt, cs = ctx.cfg.cs, { tensao, modulo, flecha } = MADEIRA_TAMPO, vao = Math.max(1, o.L - cs), W = Math.max(1, +o.W || 1);
  const travessas = o.type === 'bancada' ? 2 * cs ** 4 / 12 : 0, inercia = W * T ** 3 / 12 + travessas;
  const flexao = 8 * tensao * inercia / ((travessas ? Math.max(cs, T) : T) / 2 * vao);
  const capacidade = Math.min(flexao, 384 * modulo * inercia / (5 * flecha * vao ** 2));
  return levels(ctx, o).map((nivel, i) => {
    const pecas = ctx.objs.filter(x => x.apoio === o.id && x !== o && lvIdx(ctx, x, o) === i), kg = pecas.reduce((s, x) => s + peso(ctx, x), 0);
    return { nivel, kg, capacidade, ok: kg <= capacidade, pecas };
  });
}
