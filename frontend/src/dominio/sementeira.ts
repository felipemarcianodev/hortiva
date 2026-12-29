/** Sementeira usada como filtro (Hortiva, não existe no protótipo): água retida, peso, vazão e saída da água. */
import { RECHEIOS, SEMENTEIRA } from './constantes';
import type { Contexto, Peca } from './tipos';

const num = (v: unknown, padrao: number): number => { const n = +(v as number); return v === '' || v === null || v === undefined || !isFinite(n) ? padrao : n; };

export const recheioDe = (o: Peca) => RECHEIOS[o.recheio] || RECHEIOS['vazia'];

/** Só tem água livre (sem lã, argila nem pedras): serve de reservatório para a bomba. */
export const temAguaLivre = (o: Peca): boolean => recheioDe(o) === RECHEIOS['vazia'];

/** Medidas em cm; `camada` é a altura do recheio, ou a da água na bandeja vazia, nunca maior que a bandeja. */
export function medidasDaSementeira(o: Peca): { L: number; W: number; H: number; camada: number } {
  const pe = o.forma === 'jardineira' ? 2 : 0, H = Math.max(1 + pe, num(o.H, 18));
  return { L: Math.max(1, num(o.L, 60)), W: Math.max(1, num(o.W, 40)), H, camada: Math.min(H - pe, Math.max(0, num(o.camada, 9))) };
}

/**
 * Jardineira de plástico comum: fundo em relação à boca, no comprimento e na largura, e o pé que levanta o fundo, em cm.
 * Na de 47,5 × 17,5 × 15,5 cm, com 41,5 cm de base, dá os 8,5 L do anúncio.
 */
export const AFINA = { L: 0.87, W: 0.62, pe: 2 };
/** Altura do pé da jardineira; a bandeja não tem. */
export const peDaSementeira = (o: Peca): number => o.forma === 'jardineira' ? AFINA.pe : 0;
/** Fração do volume reto que cabe até a altura dada (0 a 1); 1 na bandeja de lados retos. */
export function fatorDoFormato(o: Peca, ate = 1): number {
  if (o.forma !== 'jardineira') return 1;
  const a = AFINA.L, b = AFINA.W, p = (1 - a) * ate, q = (1 - b) * ate;
  return a * b + (a * q + b * p) / 2 + p * q / 3;
}
const fatorDaCamada = (o: Peca): number => { const m = medidasDaSementeira(o); return fatorDoFormato(o, m.camada / (m.H - peDaSementeira(o))); };

const areaM2 = (o: Peca): number => { const m = medidasDaSementeira(o); return m.L * m.W * fatorDaCamada(o) / 1e4; };

/** Litros ocupados pelo recheio (ou pela água, na bandeja vazia). */
export function litrosDoRecheio(o: Peca): number { const m = medidasDaSementeira(o); return m.L * m.W * m.camada * fatorDaCamada(o) / 1000; }

/** Água retida entre os grãos ou na lã; na bandeja vazia, toda a água. */
export const aguaRetida = (o: Peca): number => litrosDoRecheio(o) * recheioDe(o).poros;

/** Peso molhado: bandeja de plástico, recheio seco e a água retida. */
export function pesoDaSementeira(o: Peca): number {
  const m = medidasDaSementeira(o);
  return m.L * m.W * m.H / 1000 * SEMENTEIRA.kgPorLitro + litrosDoRecheio(o) * recheioDe(o).kgPorLitro + aguaRetida(o);
}

/** Litros até a borda, sem recheio. */
export const litrosDaSementeira = (o: Peca): number => { const m = medidasDaSementeira(o); return m.L * m.W * (m.H - peDaSementeira(o)) * fatorDoFormato(o) / 1000; };

/** Vazão que o recheio deixa passar, em L/h (estimativa pela área); sem recheio, não há limite. */
export const capacidadeDeVazao = (o: Peca): number => { const v = recheioDe(o).vazao; return v ? v * areaM2(o) : Infinity; };

/** Peças que podem receber a água que pinga de uma bandeja. */
export const RECEBE_PINGO = ['sementeira', 'aquario', 'tanque', 'caixad', 'tambor', 'bacia'];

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

/** Jardineira com os lados inclinados, em 4 degraus, e o recheio que acompanha o formato. */
export function partesDaJardineira(o: Peca, vis: (k: string, size: number[], pos: number[], extra?: Record<string, unknown>) => void): void {
  const m = medidasDaSementeira(o), e = 0.6, n = 4, pe = AFINA.pe, h = (m.H - pe) / n, alto = m.H - pe;
  const boca = (i: number): [number, number] => [m.L * (AFINA.L + (1 - AFINA.L) * (i + 1) / n), m.W * (AFINA.W + (1 - AFINA.W) * (i + 1) / n)], [L0, W0] = boca(0);
  vis('bandeja', [L0, e, W0], [0, pe + e / 2, 0]);
  for (const x of [-1, 0, 1]) vis('bandeja', [5, pe, W0 * 0.9], [x * (L0 / 2 - 2.5), pe / 2, 0]);
  if (o.recheio === 'partes') {
    // A primeira divisória deixa a água passar por baixo; a segunda, por cima.
    vis('divisoria', [0.5, alto - 3.5, W0 * 1.15], [-L0 / 6, pe + 2 + (alto - 3.5) / 2, 0]);
    vis('divisoria', [0.5, alto - 4, W0 * 1.1], [L0 / 6, pe + (alto - 4) / 2, 0]);
  }
  for (let i = 0; i < n; i++) {
    const [L, W] = boca(i), y = pe + (i + 0.5) * h;
    for (const z of [-1, 1]) vis('bandeja', [L, h, e], [0, y, z * (W / 2 - e / 2)]);
    for (const x of [-1, 1]) vis('bandeja', [e, h, W - 2 * e], [x * (L / 2 - e / 2), y, 0]);
    const y0 = Math.max(e, i * h), a = Math.min(m.camada, (i + 1) * h) - y0;
    if (a <= 0.05) continue;
    const Li = L - 2 * e - 0.2, Wi = W - 2 * e - 0.2, y1 = pe + y0 + a / 2;
    if (o.recheio !== 'partes') { vis(temAguaLivre(o) ? 'agua' : 'recheio', [Li, a, Wi], [0, y1, 0], { recheio: o.recheio }); continue; }
    // Três partes: as das pontas acompanham a inclinação e a do meio é reta, entre as divisórias.
    const d = L0 / 6, ponta = Li / 2 - d - 0.3;
    vis('recheio', [ponta, a, Wi], [-d - 0.3 - ponta / 2, y1, 0], { recheio: 'la' });
    vis('recheio', [2 * d - 0.6, a, Wi], [0, y1, 0], { recheio: 'argila' });
    vis('recheio', [ponta, a, Wi], [d + 0.3 + ponta / 2, y1, 0], { recheio: 'midia' });
  }
}
