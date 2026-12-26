/** Pés de madeira ou de ferro embaixo do tanque de cimento e do aquário (Hortiva, não existe no protótipo). */
import type { Peca, TipoPeca } from './tipos';

export const COM_PES: TipoPeca[] = ['tanque', 'aquario'];
/** Seções prontas: lado do perfil quadrado em cm; no metalon, `t` é a espessura da chapa. */
export const PES_MADEIRA: Record<string, { rotulo: string; a: number }> = {
  '5': { rotulo: 'Caibro de 5 × 5 cm', a: 5 }, '7.5': { rotulo: 'Perna de 3 (7,5 × 7,5 cm)', a: 7.5 }, '10': { rotulo: 'Pilar de 10 × 10 cm', a: 10 },
};
export const PES_FERRO: Record<string, { rotulo: string; a: number; t: number }> = {
  '30': { rotulo: 'Metalon de 30 × 30 mm, chapa de 1,5 mm', a: 3, t: 0.15 },
  '40': { rotulo: 'Metalon de 40 × 40 mm, chapa de 2 mm', a: 4, t: 0.2 },
  '50': { rotulo: 'Metalon de 50 × 50 mm, chapa de 2 mm', a: 5, t: 0.2 },
};
/** Distância máxima entre as travessas que recebem o fundo, altura do travamento de baixo e maior número de pares de pés. */
export const PES = { altura: 60, travessas: 40, trava: 15, maxPares: 6, barra: 600 };
/**
 * Maior balanço de cada lado, em fração do comprimento. Numa viga com carga por igual e dois apoios, 0,207 iguala o esforço
 * no meio e em cima do apoio; sobra um apoio de pelo menos 58,6% do comprimento (5 m pedem uns 2,93 m).
 */
export const BALANCO = 0.207;

export const temPes = (o: Peca): boolean => COM_PES.includes(o.type) && (o.pe === 'madeira' || o.pe === 'ferro');
/** Do chão até embaixo da peça, em cm. */
export const alturaDosPes = (o: Peca): number => temPes(o) ? Math.max(10, +o.peh || PES.altura) : 0;

export interface PerfilDosPes { material: 'madeira' | 'ferro'; rotulo: string; a: number; /** Vazado: lado interno (0 = maciço). */ b: number }
export function perfilDosPes(o: Peca): PerfilDosPes {
  if (o.pe === 'ferro') { const p = PES_FERRO[String(o.pesf)] ?? PES_FERRO['40']; return { material: 'ferro', rotulo: p.rotulo, a: p.a, b: p.a - 2 * p.t }; }
  const p = PES_MADEIRA[String(o.pesm)] ?? PES_MADEIRA['7.5'];
  return { material: 'madeira', rotulo: p.rotulo, a: p.a, b: 0 };
}

/** Recuo que equilibra o esforço no balanço e entre os pés, para `pares` pares ao longo do comprimento. */
export const recuoIdeal = (L: number, pares: number): number => L / (2 * Math.SQRT2 * (pares - 1) + 2);

export interface ArranjoDosPes { pares: number; recuo: number; vao: number; xs: number[]; travessas: number[]; trava: boolean }
/** Posições, a partir do meio da peça: `recuo` vai da ponta da peça até o centro do pé. */
export function arranjoDosPes(o: Peca, pares: number): ArranjoDosPes {
  const L = Math.max(1, +o.L || 1), { a } = perfilDosPes(o), digitado = o.perec !== undefined && o.perec !== '' && o.perec !== null;
  const recuo = Math.min(L / 2 - a, Math.max(a / 2, digitado ? +o.perec || 0 : recuoIdeal(L, pares)));
  const vao = Math.max(1, (L - 2 * recuo) / (pares - 1)), n = Math.max(1, Math.ceil((L - a) / PES.travessas));
  return {
    pares, recuo, vao, trava: alturaDosPes(o) >= 40,
    xs: Array.from({ length: pares }, (_, i) => -L / 2 + recuo + i * vao),
    travessas: Array.from({ length: n + 1 }, (_, i) => -L / 2 + a / 2 + i * (L - a) / n),
  };
}

/** Tensão (kgf/cm²), módulo (kgf/cm²) e compressão no encontro da viga com o pé, já com margem de segurança. */
const MATERIAL = { madeira: { tensao: 80, modulo: 100000, apoio: 20 }, ferro: { tensao: 1200, modulo: 2.05e6, apoio: 1200 } };

/**
 * Carga que a base aguenta, em kg, com a carga espalhada: o menor valor entre as duas vigas compridas (flexão e flecha de
 * vão/500, porque o cimento e o vidro trincam se a base cede), as travessas e os pés (esmagamento e flambagem).
 */
export function capacidadeDosPes(o: Peca, pares: number): number {
  const { a, b, material } = perfilDosPes(o), m = MATERIAL[material], { recuo: r, vao: s, travessas } = arranjoDosPes(o, pares);
  const L = Math.max(1, +o.L || 1), W = Math.max(1, +o.W || 1), I = (a ** 4 - b ** 4) / 12, S = I / (a / 2), area = a * a - b * b;
  const momento = Math.max(r * r / 2, s * s / 8 - (pares === 2 ? r * r / 2 : 0), 1), EI = m.modulo * I;
  const viga = Math.min(m.tensao * S / momento, EI * 384 / (5 * 500 * s ** 3), EI * 8 / (250 * r ** 3)) * 2 * L;
  const trecho = Math.max(1, L / Math.max(1, travessas.length - 1));
  const travessa = Math.min(8 * m.tensao * S / W, 384 * EI / (5 * 500 * W ** 2)) * L / trecho;
  // Um pé recebe até 1,5 vez a média; flambagem de Euler com margem de 4.
  const pe = Math.min(m.apoio * area, Math.PI ** 2 * EI / (4 * alturaDosPes(o) ** 2)) * 2 * pares / 1.5;
  return Math.min(viga, travessa, pe);
}

/** Pares de pés: o número escolhido ou, no automático, o menor que aguenta `kg`. */
export function paresDePes(o: Peca, kg: number): number {
  const n = Math.round(+o.pen / 2);
  if (n >= 2) return Math.min(PES.maxPares, n);
  for (let p = 2; p < PES.maxPares; p++) if (capacidadeDosPes(o, p) >= kg) return p;
  return PES.maxPares;
}
