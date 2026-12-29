/**
 * Bacia de plástico redonda ou oval, mais estreita embaixo (Hortiva, sem equivalente no protótipo). Guarda água com peixes,
 * água com plantas ou terra. Só medidas e contas da própria peça.
 */
import type { Peca } from './tipos';

export const CONTEUDOS: Record<string, string> = { peixes: 'Água com peixes', plantas: 'Água com plantas', terra: 'Terra' };
/** Aba da borda de cada lado e espessura do plástico, em cm; fundo em relação à boca, quando não foi medido. */
export const PLASTICO = { aba: 1.9, e: 0.3, fundo: 0.75, kg: 2.5, terra: 1.3 };

export const conterTerra = (o: Peca): boolean => o.type === 'bacia' && o.conteudo === 'terra';

/** Medidas por dentro: `L` e `W` na boca, `afina` a fração delas no fundo, `cheio` a altura de água ou de terra. */
export interface MedidasDaBacia { L: number; W: number; H: number; afina: number; cheio: number }

export function medirBacia(o: Peca): MedidasDaBacia {
  const L = Math.max(5, (+o.L || 75) - 2 * PLASTICO.aba), W = Math.max(5, (+o.W || 71) - 2 * PLASTICO.aba), H = Math.max(3, +o.H || 27.6);
  const afina = +o.fd > 0 ? Math.min(1, Math.max(0.3, +o.fd / L)) : PLASTICO.fundo, folga = o.folga === undefined || o.folga === '' ? 5 : Math.max(0, +o.folga || 0);
  return { L, W, H, afina, cheio: Math.max(0, H - PLASTICO.e - folga) };
}

/** Fração da boca na altura `h` a partir do fundo. */
export const medirAbertura = (m: MedidasDaBacia, h: number): number => m.afina + (1 - m.afina) * Math.min(1, Math.max(0, h / m.H));

/** Parte do comprimento e da largura da peça que encosta embaixo. Só a bacia afina; as outras apoiam inteiras. */
export function medirFundo(o: Peca): [number, number] {
  if (o.type !== 'bacia') return [1, 1];
  const m = medirBacia(o), l = Math.min(1, m.afina * m.L / (+o.L || m.L)), w = Math.min(1, m.afina * m.W / (+o.W || m.W));
  return +o.rot === 90 || +o.rot === 270 ? [w, l] : [l, w];
}

/** Litros até a altura `h`. */
export function calcularLitrosBacia(m: MedidasDaBacia, h: number): number {
  const a = m.afina, b = medirAbertura(m, h);
  return Math.PI / 4 * m.L * m.W * Math.max(0, h) * (a * a + a * b + b * b) / 3000;
}

/** Peso da bacia com a água ou a terra. */
export function calcularPesoBacia(o: Peca): number {
  const m = medirBacia(o);
  return PLASTICO.kg + calcularLitrosBacia(m, m.cheio) * (conterTerra(o) ? PLASTICO.terra : 1);
}

/** O casco e o que há dentro, para o desenho. */
export function desenharBacia(o: Peca, vis: (k: string, size: number[], pos: number[], extra?: Record<string, unknown>) => void): void {
  const m = medirBacia(o), topo = medirAbertura(m, m.cheio), e = PLASTICO.e;
  vis('bacia', [m.L, m.H, m.W], [0, m.H / 2, 0], { afina: m.afina });
  if (m.cheio > 0) vis(conterTerra(o) ? 'terra' : 'agua', [m.L * topo - 0.6, m.cheio, m.W * topo - 0.6], [0, e + m.cheio / 2, 0], { afina: m.afina / topo });
}
