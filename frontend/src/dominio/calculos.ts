import { AREIA_KG_L, ficaNaAgua, tocaDe, verificarAguaVista } from './aquario';
import { MADEIRA_TAMPO, PUMPS, RODS, VASO_MAT, VASO_PET } from './constantes';
import { aguasDe, medidasNaAgua, andaresDoCanteiro, apoiosDe, box, levels, lvIdx, medidasDoVaso, porId } from './geometria';
import { cargaNosPes, parts } from './partes';
import { arranjoDosPes, BALANCO, capacidadeDosPes, paresDePes, perfilDosPes, temPes, type ArranjoDosPes, type PerfilDosPes } from './pes';
import { capacidadeDaBase, capacidadeDaMesa, EMPILHAVEIS } from './bases';
import { CARGA_DA_LAJOTA, medidasDaLajota, pesoDasLajotas } from './tijolos';
import { calcularPesoChurrasqueira } from './churrasqueira';
import { aguaRetida, pesoDaSementeira } from './sementeira';
import { calcularLitrosBacia, calcularPesoBacia, medirBacia, medirFundo, conterTerra } from './bacia';
import { litrosUteis, pesoDoTanqueVazio } from './tanque';
import type { Barra, Caixa3D, CargaDoAndar, Contexto, Corte, InfoRodizio, Nivel, Peca } from './tipos';

export const vol = (o: Peca): number =>
  o.vol ? +o.vol
    : o.type === 'aquario' ? o.L * o.W * o.H / 1000
    : o.type === 'caixad' ? Math.PI * (o.D / 2) ** 2 * o.A / 1000 * 0.85
    : o.type === 'tambor' ? Math.PI * (o.D / 2) ** 2 * o.A / 1000
    : o.type === 'tanque' ? litrosUteis(o)
    : o.type === 'sementeira' ? aguaRetida(o)
    : o.type === 'bacia' && !conterTerra(o) ? calcularLitrosBacia(medirBacia(o), medirBacia(o).cheio)
    : 0;

/** Vazão mínima (L/h) da bomba de um recipiente: o aquário troca a água 4 vezes por hora. */
export const minFlow = (o: Peca): number => Math.ceil(vol(o) * (o.type === 'aquario' ? 4 : 1));

export const pumpOf = (v: any): number[] => PUMPS.find(p => p[0] === +v) || PUMPS[0];

/** Vazão (L/h) que sobra da bomba depois de subir `metros` (Hortiva, estimativa em linha reta até a altura máxima dela). */
export function vazaoNaAltura(v: any, metros: number): number {
  const p = pumpOf(v);
  return Math.max(0, p[0] * (1 - Math.max(0, metros) / p[1]));
}

/** Vazão da bomba na altura, já com o registro fechado em parte (`reg`, em %; vazio = todo aberto). */
export function vazaoDaBomba(b: Peca, metros: number): number {
  const r = b.reg === '' || b.reg == null || !isFinite(+b.reg) ? 100 : Math.min(100, Math.max(0, +b.reg));
  return vazaoNaAltura(b.vz, metros) * r / 100;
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

/** Litros de uma camada de areia; na bacia, ela acompanha o fundo que se abre. */
function calcularAreia(ctx: Contexto, h: Peca | undefined, alt: number): number {
  return h?.type === 'bacia' ? calcularLitrosBacia(medirBacia(h), alt) : aguasDe(ctx, h).reduce((s, a) => s + 4 * a.mx * a.mz, 0) * alt / 1000;
}
/** Litros de areia no fundo, somando os tanques do bloco. */
export const litrosDeAreia = (ctx: Contexto, o: Peca): number => calcularAreia(ctx, porId(ctx, o.em), medidasNaAgua(ctx, o).h);

/** Peso, fora da água, de uma peça que fica dentro do aquário ou do tanque. */
export function pesoNaAgua(ctx: Contexto, o: Peca): number {
  const m = medidasNaAgua(ctx, o), l = m.L * m.W * m.h / 1000;
  return o.type === 'areia' ? litrosDeAreia(ctx, o) * AREIA_KG_L : o.type === 'toca' ? l * tocaDe(o).kgPorL : o.type === 'tronco' ? l * 0.3 : 0.3;
}

export function pesoProprio(ctx: Contexto, o: Peca): number {
  if (ficaNaAgua(o)) return pesoNaAgua(ctx, o);
  let kg = 0;
  try { parts(ctx, o).forEach(p => { if (p.k === 'tabua' || p.k === 'caibro' || p.k === 'pronta') kg += p.size![0] * p.size![1] * p.size![2] * 0.00055; else if (p.k === 'metalon') { const q = perfilDosPes(o); kg += (q.a ** 2 - q.b ** 2) * p.len! * 0.00785; } }); } catch { /* como no protótipo */ }
  const T = ctx.cfg.tt;
  if (o.type === 'caixa') kg += Math.max(0, (o.L - 2 * T) * (o.W - 2 * T) * (o.H - (o.fundo ? T : 0))) / 1000 * 1.3;
  if (o.type === 'lajota') kg += pesoDasLajotas(o);
  if (o.type === 'churrasqueira') kg += calcularPesoChurrasqueira(o).kg;
  if (o.type === 'vaso') kg += litrosDoVaso(o) * 1.3 + pesoDoVasoVazio(o);
  if (o.type === 'tambor') kg += vol(o) + 10;
  if (o.type === 'caixad') kg += vol(o) + 20;
  if (o.type === 'aquario') kg += vol(o) * 1.3;
  if (o.type === 'sementeira') kg += pesoDaSementeira(o);
  if (o.type === 'bacia') kg += calcularPesoBacia(o);
  if (o.type === 'tanque') kg += vol(o) + pesoDoTanqueVazio(o);
  // Areia e pedra tomam o lugar de parte da água: só a diferença, perto de 60% do peso delas, soma no recipiente.
  if (verificarAguaVista(o)) kg += 0.6 * ctx.objs.filter(x => ficaNaAgua(x) && x.em === o.id).reduce((s, x) => s + pesoNaAgua(ctx, x), 0);
  if (o.type === 'jardim') kg += o.tipo === 'pet' ? Math.max(1, Math.round(o.n)) * 2.5
    : o.tipo === 'pvc' ? Math.max(1, Math.round(o.n)) * o.L / 100 * (3 + 6)
    : o.tipo === 'ripasc' ? Math.max(1, Math.round(o.n)) * Math.max(1, Math.round(o.col)) * 3.5 + o.L * o.H / 1500
    : o.L * o.H / 1500;
  return kg;
}

/** Peso da peça somado ao de tudo o que está apoiado nela (até 6 níveis). */
export function peso(ctx: Contexto, o: Peca, d = 0): number {
  // Palete e caixote dividem com os vizinhos o que está em cima, pela área de contato.
  if (EMPILHAVEIS.includes(o.type)) return pesoProprio(ctx, o) + (d < 6 ? pesoEmCima(ctx, o, d) : 0);
  return pesoProprio(ctx, o) + (d < 6 ? ctx.objs.filter(x => x.apoio === o.id && x !== o).reduce((s, x) => s + peso(ctx, x, d + 1), 0) : 0);
}

/** Parcela do peso das peças apoiadas em `o` que chega nela. */
function pesoEmCima(ctx: Contexto, o: Peca, d = 0, soNoTopo = false): number {
  return ctx.objs.filter(x => x.apoio && x !== o).reduce((s, x) => {
    if (soNoTopo && x.apoio === o.id && lvIdx(ctx, x, o) < levels(ctx, o).length - 1) return s;
    const a = apoiosDe(ctx, x).find(y => y.peca === o);
    return a ? s + a.parte * peso(ctx, x, d + 1) : s;
  }, 0);
}

/** Carga em cima de um palete ou caixote e o que ele aguenta (Hortiva, estimativa). */
export function cargaDaBase(ctx: Contexto, o: Peca): { kg: number; capacidade: number; ok: boolean } | null {
  if (!EMPILHAVEIS.includes(o.type) && o.type !== 'lajota') return null;
  const kg = pesoEmCima(ctx, o, 0, true), capacidade = o.type === 'lajota' ? CARGA_DA_LAJOTA * medidasDaLajota(o).L * medidasDaLajota(o).W : capacidadeDaBase(ctx, o);
  return { kg, capacidade, ok: kg <= capacidade };
}

export function rodInfo(ctx: Contexto, o: Peca): InfoRodizio | null {
  const r = RODS[o.rod];
  if (!r || temPes(o)) return null;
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
  if (o.type === 'mesa') {
    const pecas = ctx.objs.filter(x => x.apoio === o.id && x !== o), kg = pecas.reduce((s, x) => s + peso(ctx, x), 0), capacidade = capacidadeDaMesa(ctx, o);
    return [{ nivel: levels(ctx, o)[0], kg, capacidade, ok: kg <= capacidade, pecas }];
  }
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

/** Base com pés: o arranjo, o perfil, a carga em cima e o que ela aguenta (estimativa). */
export function infoDosPes(ctx: Contexto, o: Peca): { arranjo: ArranjoDosPes; perfil: PerfilDosPes; kg: number; capacidade: number; ok: boolean } | null {
  if (!temPes(o)) return null;
  const pares = paresDePes(o, cargaNosPes(o)), kg = peso(ctx, o), capacidade = capacidadeDosPes(o, pares);
  return { arranjo: arranjoDosPes(o, pares), perfil: perfilDosPes(o), kg, capacidade, ok: kg <= capacidade };
}

export interface SobraNoApoio {
  /** Nome do apoio, ou de quantos são quando a peça fica em cima de vários. */
  nome: string;
  apoios: Peca[];
  /** Quanto a peça passa do apoio em cada lado, em cm (0 = não passa). */
  esq: number; dir: number; tras: number; frente: number;
  /** Maior sobra aceita em cada lado e menor apoio, no comprimento (x) e na profundidade (z) do cômodo. */
  limiteX: number; limiteZ: number; minimoX: number; minimoZ: number;
  /** Maior vão sem apoio no meio, em cm, quando há mais de um apoio. */
  vao: number;
  ok: boolean;
}
/** Vão aceito no meio, entre dois apoios separados. */
export const VAO_ENTRE_APOIOS = 40;
const APOIOS_COM_SOBRA = ['bancada', 'estante', 'caixa', 'mesa', 'palete', 'caixote', 'tampo', 'lajota'];

/** Maior trecho descoberto entre faixas [início, fim]. */
function maiorVao(fs: Array<[number, number]>): number {
  const o = [...fs].sort((a, b) => a[0] - b[0]);
  let fim = o[0][1], v = 0;
  for (const [a, b] of o) { v = Math.max(v, a - fim); fim = Math.max(fim, b); }
  return v;
}

/** O que encosta no apoio, visto de cima: a peça inteira ou, na bacia, só o fundo. */
function recortarFundo(ctx: Contexto, o: Peca): Caixa3D {
  const A = box(ctx, o), [fw, fd] = medirFundo(o), w = A.w * fw, d = A.d * fd;
  return { ...A, x0: A.cx - w / 2, z0: A.cz - d / 2, w, d };
}

/** Sobra de uma peça para fora do que está embaixo dela. O aquário de vidro não pode sobrar. */
export function sobraNoApoio(ctx: Contexto, o: Peca): SobraNoApoio | null {
  const apoios = apoiosDe(ctx, o).map(a => a.peca);
  if (!apoios.length || !APOIOS_COM_SOBRA.includes(apoios[0].type)) return null;
  const A = recortarFundo(ctx, o), Bs = apoios.map(s => box(ctx, s)), f = o.type === 'aquario' || o.type === 'bacia' ? 0 : BALANCO, fora = (v: number): number => Math.max(0, Math.round(v * 10) / 10);
  const x0 = Math.min(...Bs.map(b => b.x0)), x1 = Math.max(...Bs.map(b => b.x0 + b.w)), z0 = Math.min(...Bs.map(b => b.z0)), z1 = Math.max(...Bs.map(b => b.z0 + b.d));
  const esq = fora(x0 - A.x0), dir = fora(A.x0 + A.w - x1), tras = fora(z0 - A.z0), frente = fora(A.z0 + A.d - z1);
  const limiteX = A.w * f, limiteZ = A.d * f, vao = Math.max(maiorVao(Bs.map(b => [b.x0, b.x0 + b.w])), maiorVao(Bs.map(b => [b.z0, b.z0 + b.d])));
  const tipo = apoios[0].type === 'palete' ? 'paletes' : 'caixotes', nome = apoios.length === 1 ? apoios[0].name : `${apoios.length} ${apoios.every(a => a.type === apoios[0].type) ? tipo : 'apoios'}`;
  return {
    nome, apoios, esq, dir, tras, frente, limiteX, limiteZ, minimoX: A.w - 2 * limiteX, minimoZ: A.d - 2 * limiteZ, vao,
    ok: Math.max(esq, dir) <= limiteX + 0.05 && Math.max(tras, frente) <= limiteZ + 0.05 && vao <= (o.type === 'aquario' ? 2 : VAO_ENTRE_APOIOS),
  };
}
