/** Tanque de cimento para peixes (Hortiva, não existe no protótipo): medidas, volumes, peso e materiais. */
import { MASSAS, TANQUE } from './constantes';
import type { Contexto, Peca } from './tipos';

export interface MedidasDoTanque {
  /** Medidas externas e espessura das paredes e do fundo, em cm. */
  L: number; W: number; H: number; e: number;
  /** Vão interno: comprimento, largura e altura. */
  li: number; wi: number; hi: number;
  /** Altura da água, já sem a folga do topo. */
  agua: number;
}

const num = (v: unknown, padrao: number): number => { const n = +(v as number); return v === '' || v === null || v === undefined || !isFinite(n) ? padrao : n; };

export function medidasDoTanque(o: Peca): MedidasDoTanque {
  const L = Math.max(1, num(o.L, 138)), W = Math.max(1, num(o.W, 48)), H = Math.max(1, num(o.H, 30));
  const e = Math.max(0.5, num(o.esp, TANQUE.esp)), folga = Math.max(0, num(o.folga, TANQUE.folga));
  const li = Math.max(0, L - 2 * e), wi = Math.max(0, W - 2 * e), hi = Math.max(0, H - e);
  return { L, W, H, e, li, wi, hi, agua: Math.max(0, hi - folga) };
}

/** Litros com o tanque cheio até a borda. */
export function litrosAteABorda(o: Peca): number { const m = medidasDoTanque(o); return m.li * m.wi * m.hi / 1000; }

/** Litros com a folga no topo: é o volume que vale para o peso e para a bomba. */
export function litrosUteis(o: Peca): number { const m = medidasDoTanque(o); return m.li * m.wi * m.agua / 1000; }

const massaDe = (o: Peca) => MASSAS[o.massa] || MASSAS['comum'];

/** Litros de massa das paredes e do fundo. */
export function litrosDeMassa(o: Peca): number { const m = medidasDoTanque(o); return m.L * m.W * m.H / 1000 - litrosAteABorda(o); }

export const pesoDoTanqueVazio = (o: Peca): number => litrosDeMassa(o) * massaDe(o).kgPorLitro;

/** Espessura mínima recomendada: a massa leve e o contramolde (sem tela dupla) pedem parede mais grossa. */
export const espessuraMinima = (o: Peca): number => o.metodo === 'contramolde' || o.massa === 'leve' ? 3 : 2.5;

/** Materiais de um tanque, já com a perda. Áreas em m², cimento e impermeabilizante em kg, areia e agregado em litros. */
export interface MateriaisDoTanque { cimento: number; areia: number; leve: number; tela: number; imper: number; lona: number }

export function materiaisDoTanque(o: Peca): MateriaisDoTanque {
  const m = medidasDoTanque(o), t = massaDe(o), l = litrosDeMassa(o) * TANQUE.perda;
  const area = (a: number, b: number, h: number): number => (a * b + 2 * (a + b) * h) / 1e4;
  return {
    cimento: l * t.cimento, areia: l * t.areia, leve: l * t.leve,
    tela: area(m.L, m.W, m.H) * (o.metodo === 'contramolde' ? 1 : 2) * TANQUE.perda,
    imper: area(m.li, m.wi, m.hi) * TANQUE.imper,
    lona: area(m.L, m.W, m.H) * TANQUE.perda,
  };
}

/** Canteiro que serve de molde, ou undefined quando o molde é de tábuas novas. */
export const canteiroDoMolde = (ctx: Contexto, o: Peca): Peca | undefined => o.molde ? ctx.objs.find(x => x.id === o.molde && x.type === 'caixa') : undefined;

/** Vão interno de um canteiro, que vira a medida externa do tanque moldado nele. */
export function vaoDoCanteiro(ctx: Contexto, h: Peca): { L: number; W: number; H: number } {
  const T = ctx.cfg.tt, r = (v: number): number => Math.max(1, Math.round(v * 10) / 10);
  return { L: r(h.L - 2 * T), W: r(h.W - 2 * T), H: r(h.H - (h.fundo ? T : 0)) };
}

/** Comprimentos das tábuas do molde (e do contramolde), em fiadas da largura da tábua; vazio quando o molde é um canteiro. */
export function tabuasDoMolde(ctx: Contexto, o: Peca): number[] {
  if (canteiroDoMolde(ctx, o)) return [];
  const m = medidasDoTanque(o), T = ctx.cfg.tt, out: number[] = [];
  const caixa = (a: number, b: number, h: number): void => {
    const fiadas = Math.ceil(h / ctx.cfg.tw - 1e-9);
    for (let i = 0; i < fiadas; i++) out.push(a, a, b, b);
  };
  caixa(m.L + 2 * T, m.W, m.H);
  if (o.metodo === 'contramolde') caixa(m.li, Math.max(0, m.wi - 2 * T), m.hi);
  return out.filter(x => x > 0);
}
