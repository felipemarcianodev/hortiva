/** Base de lajotas (tijolos) soltas, empilhadas em andares, embaixo de um tanque ou aquário (Hortiva, não existe no protótipo). */
import type { Parte, Peca } from './tipos';

export interface Tijolo { nome: string; compra: string; c: number; l: number; h: number; kg: number; cor: string }
/** Medidas deitado: comprimento, largura e altura de cada andar, em cm, e o peso de um. */
export const TIJOLOS: Record<string, Tijolo> = {
  furado19: { nome: 'Lajota (tijolo furado) 9 × 19 × 19 cm', compra: 'Lajota (tijolo furado) de 9 × 19 × 19 cm', c: 19, l: 19, h: 9, kg: 2.3, cor: '#c0673f' },
  furado29: { nome: 'Lajota (tijolo furado) 9 × 19 × 29 cm', compra: 'Lajota (tijolo furado) de 9 × 19 × 29 cm', c: 29, l: 19, h: 9, kg: 3.4, cor: '#c0673f' },
  macico: { nome: 'Tijolo maciço 5 × 9 × 19 cm', compra: 'Tijolo maciço de 5 × 9 × 19 cm', c: 19, l: 9, h: 5, kg: 1.6, cor: '#a9502f' },
  bloco: { nome: 'Bloco de concreto 14 × 19 × 39 cm', compra: 'Bloco de concreto de 14 × 19 × 39 cm', c: 39, l: 14, h: 19, kg: 10.5, cor: '#a3a5a1' },
};
export const MAX_ANDARES_DE_LAJOTA = 6;
/** Acima desta altura, lajota solta pode escorregar com um esbarrão. */
export const LAJOTA_SOLTA_ATE = 40;
/** Carga aceita, em kg por cm² da base: bem abaixo do que a cerâmica aguenta, porque a lajota solta não apoia por igual. */
export const CARGA_DA_LAJOTA = 0.5;

export interface MedidasDaLajota { L: number; W: number; H: number; t: Tijolo; nx: number; nz: number; andares: number; total: number }
export function medidasDaLajota(o: Peca): MedidasDaLajota {
  const t = TIJOLOS[o.tijolo] ?? TIJOLOS['furado19'], L = Math.max(5, +o.L || 57), W = Math.max(5, +o.W || 57);
  const andares = Math.min(MAX_ANDARES_DE_LAJOTA, Math.max(1, Math.round(+o.andares || 1))), nx = Math.max(1, Math.round(L / t.c)), nz = Math.max(1, Math.round(W / t.l));
  return { L, W, H: andares * t.h, t, nx, nz, andares, total: nx * nz * andares };
}
export const pesoDasLajotas = (o: Peca): number => { const m = medidasDaLajota(o); return m.total * m.t.kg; };

/** Uma parte por lajota. Os andares pares desencontram as juntas em meia lajota, como numa parede. */
export function partesDaLajota(o: Peca, P: (p: Parte) => void): void {
  const { L, W, t, nx, nz, andares } = medidasDaLajota(o), lx = L / nx, lz = W / nz, junta = 0.4;
  for (let j = 0; j < andares; j++) {
    const cortes = j % 2 && nx > 1 ? [0, ...Array.from({ length: nx }, (_, i) => i + 0.5), nx] : Array.from({ length: nx + 1 }, (_, i) => i);
    for (let i = 1; i < cortes.length; i++) for (let k = 0; k < nz; k++) {
      const a = cortes[i - 1] * lx, b = cortes[i] * lx;
      P({ k: 'tijolo', name: `Lajota do andar ${j + 1}`, size: [b - a - junta, t.h - 0.2, lz - junta], pos: [(a + b) / 2 - L / 2, (j + 0.5) * t.h, (k + 0.5) * lz - W / 2], col: t.cor });
    }
  }
}
