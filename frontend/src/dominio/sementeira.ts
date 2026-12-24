/** Sementeira usada como filtro (Hortiva, não existe no protótipo): água retida, peso, vazão e saída da água. */
import { RECHEIOS, SEMENTEIRA } from './constantes';
import type { Contexto, Peca } from './tipos';

const num = (v: unknown, padrao: number): number => { const n = +(v as number); return v === '' || v === null || v === undefined || !isFinite(n) ? padrao : n; };

export const recheioDe = (o: Peca) => RECHEIOS[o.recheio] || RECHEIOS['vazia'];

/** Só tem água livre (sem lã, argila nem pedras): serve de reservatório para a bomba. */
export const temAguaLivre = (o: Peca): boolean => recheioDe(o) === RECHEIOS['vazia'];

/** Medidas em cm; `camada` é a altura do recheio, ou a da água na bandeja vazia, nunca maior que a bandeja. */
export function medidasDaSementeira(o: Peca): { L: number; W: number; H: number; camada: number } {
  const H = Math.max(1, num(o.H, 18));
  return { L: Math.max(1, num(o.L, 60)), W: Math.max(1, num(o.W, 40)), H, camada: Math.min(H, Math.max(0, num(o.camada, 9))) };
}

const areaM2 = (o: Peca): number => { const m = medidasDaSementeira(o); return m.L * m.W / 1e4; };

/** Litros ocupados pelo recheio (ou pela água, na bandeja vazia). */
export function litrosDoRecheio(o: Peca): number { const m = medidasDaSementeira(o); return m.L * m.W * m.camada / 1000; }

/** Água retida entre os grãos ou na lã; na bandeja vazia, toda a água. */
export const aguaRetida = (o: Peca): number => litrosDoRecheio(o) * recheioDe(o).poros;

/** Peso molhado: bandeja de plástico, recheio seco e a água retida. */
export function pesoDaSementeira(o: Peca): number {
  const m = medidasDaSementeira(o);
  return m.L * m.W * m.H / 1000 * SEMENTEIRA.kgPorLitro + litrosDoRecheio(o) * recheioDe(o).kgPorLitro + aguaRetida(o);
}

/** Vazão que o recheio deixa passar, em L/h (estimativa pela área); sem recheio, não há limite. */
export const capacidadeDeVazao = (o: Peca): number => { const v = recheioDe(o).vazao; return v ? v * areaM2(o) : Infinity; };

/** Peças que podem receber a água que pinga de uma bandeja. */
export const RECEBE_PINGO = ['sementeira', 'aquario', 'tanque', 'caixad', 'tambor'];

/** Peça embaixo da bandeja que recebe a água pelo fundo furado; só vale quando nenhum cano sai da bandeja. */
export function pingaEm(ctx: Contexto, o: Peca): Peca | undefined {
  if (o.type !== 'sementeira' || !o.apoio || ctx.objs.some(x => x.type === 'cano' && x.de === o.id && x.para)) return undefined;
  return ctx.objs.find(x => x.id === o.apoio && RECEBE_PINGO.includes(x.type));
}

/** A bandeja recebe água de um cano ou de outra bandeja em cima? */
export const recebeAgua = (ctx: Contexto, o: Peca): boolean =>
  ctx.objs.some(x => (x.type === 'cano' && !!x.de && x.para === o.id) || (x !== o && x.type === 'sementeira' && pingaEm(ctx, x) === o));

/** A água tem por onde sair da bandeja: um cano ou a peça de baixo. */
export const temSaida = (ctx: Contexto, o: Peca): boolean =>
  !!pingaEm(ctx, o) || ctx.objs.some(x => x.type === 'cano' && x.de === o.id && !!x.para);
