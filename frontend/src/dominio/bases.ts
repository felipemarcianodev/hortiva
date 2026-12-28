/** Mesa de cavalete, palete, caixote e tampo pronto (Hortiva, não existem no protótipo): medidas, partes e carga. */
import { MADEIRA_TAMPO } from './constantes';
import { PES_MADEIRA } from './pes';
import { CORES_DO_CAIXOTE, CORES_DO_TAMPO } from './cores';
import { calcularCargaDesmontavel, desenharDesmontavel, verificarDesmontavel } from './mesa-desmontavel';
import type { Contexto, Parte, Peca, Ponto, TipoPeca } from './tipos';

/** Peças que, encostadas ou lado a lado na mesma altura, seguram juntas o que está em cima. */
export const EMPILHAVEIS: TipoPeca[] = ['palete', 'caixote'];
/** Espessura das ripas do caixote, em cm, e carga aceita com a boca para cima (só as bordas), em kg. */
export const CAIXOTE = { ripa: 1.2, canto: 3, borda: 60 };

const n = (v: unknown, p: number): number => +(v as number) > 0 ? +(v as number) : p;

export interface MedidasDaMesa { L: number; W: number; H: number; a: number; xs: number[]; recuo: number; vao: number; juntos: boolean; montante: number }
/** `recuo` vai da ponta do tampo até o meio do cavalete; no automático, 20,7% do comprimento. */
export function medidasDaMesa(ctx: Contexto, o: Peca): MedidasDaMesa {
  const L = n(o.L, 150), W = n(o.W, 70), H = n(o.H, 75), a = (PES_MADEIRA[String(o.pesm)] ?? PES_MADEIRA['7.5']).a, cav = +o.cav === 3 ? 3 : 2;
  const digitado = o.perec !== undefined && o.perec !== '' && o.perec !== null, recuo = Math.min(L / 2 - a, Math.max(a / 2, digitado ? +o.perec || 0 : L * (cav === 3 ? 0.13 : 0.207)));
  const vao = Math.max(1, (L - 2 * recuo) / (cav - 1));
  return { L, W, H, a, recuo, vao, juntos: o.montantes !== 'separados', montante: Math.max(1, H - ctx.cfg.tt - 2 * ctx.cfg.cs), xs: Array.from({ length: cav }, (_, i) => -L / 2 + recuo + i * vao) };
}

/** Carga que a mesa aguenta, em kg, espalhada: o menor valor entre o tampo, a travessa de cima dos cavaletes e os montantes. */
export function capacidadeDaMesa(ctx: Contexto, o: Peca): number {
  if (verificarDesmontavel(o)) return calcularCargaDesmontavel(o);
  const m = medidasDaMesa(ctx, o), T = ctx.cfg.tt, cs = ctx.cfg.cs, { tensao, modulo, flecha } = MADEIRA_TAMPO, cav = m.xs.length;
  // A mão-francesa apoia o tampo a 25 cm do cavalete e encurta o vão.
  const vao = Math.max(10, m.vao - (o.maos ? 50 : 0)), S = m.W * T ** 2 / 6, I = m.W * T ** 3 / 12, ponta = Math.max(1, m.recuo - (o.maos ? 25 : 0));
  const tampo = Math.min(tensao * S / Math.max(ponta ** 2 / 2, vao ** 2 / 8), 384 * modulo * I / (5 * flecha * vao ** 3)) * m.L;
  const balanco = m.juntos ? Math.max(1, m.W / 2 - cs / 2 - m.a) : Math.max(1, (m.W - 2 * m.a) / 2);
  const travessa = 2 * tensao * (m.a * cs ** 2 / 6) * m.W / balanco ** 2 * cav * (m.juntos ? 1 : 2);
  const montantes = Math.min(20 * m.a ** 2, Math.PI ** 2 * modulo * (m.a ** 4 / 12) / (4 * m.montante ** 2)) * 2 * cav / 1.5;
  return Math.min(tampo, travessa, montantes);
}

/**
 * Carga em cima de um palete ou caixote, em kg (estimativa conservadora: o produto comprado pode ser mais fraco).
 * O caixote depende das ripas de cima; com reforço (tampo e um caibro em cada canto), do tampo.
 */
export function capacidadeDaBase(ctx: Contexto, o: Peca): number {
  const L = n(o.L, 50), W = n(o.W, 30), t = MADEIRA_TAMPO.tensao;
  if (o.type === 'palete') { const e = n(o.e, 1.5), s = Math.max(1, L / 2 - 8); return 8 * t * (W * 0.75 * e ** 2 / 6) / s * 2; }
  if (o.ref) return 8 * t * (W * ctx.cfg.tt ** 2 / 6) / L;
  if (o.boca === 'cima') return CAIXOTE.borda;
  return 8 * t * (W * 0.8 * CAIXOTE.ripa ** 2 / 6) / L;
}

type Junta = (p: Parte) => void;

export function partesDaMesa(ctx: Contexto, o: Peca, P: Junta): void {
  if (verificarDesmontavel(o)) { desenharDesmontavel(o, ctx.cfg.cs, P); return; }
  const m = medidasDaMesa(ctx, o), { tt: T, cs, tw } = ctx.cfg, { a, H, W, L } = m, sec = a === cs ? {} : { sec: [a, cs] };
  const grossa = (name: string, len: number, size: number[], pos: Ponto): void => P({ k: 'caibro', name, len, wid: a, ...sec, size, pos });
  const z = m.juntos ? cs / 2 + a / 2 : W / 2 - a;
  for (const x of m.xs) {
    grossa('Pé do cavalete', W, [a, cs, W], [x, cs / 2, 0]);
    for (const s of [-1, 1]) P({ k: 'caibro', name: 'Montante', len: m.montante, wid: a, ...(a === cs ? {} : { sec: [a, a] }), size: [a, m.montante, a], pos: [x, cs + m.montante / 2, s * z] });
    if (!m.juntos) P({ k: 'caibro', name: 'Travessa baixa', len: 2 * z - a, wid: cs, size: [cs, cs, 2 * z - a], pos: [x, cs + 12, 0] });
    grossa('Travessa de cima', W - 4, [a, cs, W - 4], [x, H - T - cs / 2, 0]);
  }
  const dx = m.xs[m.xs.length - 1] - m.xs[0], y = cs + (m.juntos ? 12 : 12 + cs), comp = dx + a + (m.juntos ? 6 : 0);
  P({ k: 'caibro', name: 'Travessa comprida', len: comp, wid: cs, size: [comp, cs, cs], pos: [0, y, 0] });
  if (o.maos) for (const x of m.xs) for (const s of [-1, 1]) {
    if (Math.abs(x + s * 25) > L / 2) continue;
    P({ k: 'caibro', name: 'Mão-francesa', len: 35, wid: cs, size: [35, cs, cs], pos: [x + s * 12.5, H - T - 12.5, 0], rz: s * Math.PI / 4 });
  }
  const tabuas = Math.ceil(W / tw - 1e-9);
  for (let i = 0; i < tabuas; i++) { const w = Math.min(tw, W - i * tw); P({ k: 'tabua', name: 'Tampo', len: L, wid: w, size: [L, T, w], pos: [0, H - T / 2, -W / 2 + i * tw + w / 2] }); }
}

/** Faixas de ripas ao longo de `total`, com vão entre elas: [centro, largura]. */
function ripas(total: number, larg: number, vao: number): Array<[number, number]> {
  const q = Math.max(2, Math.round((total + vao) / (larg + vao))), w = (total - (q - 1) * vao) / q;
  return Array.from({ length: q }, (_, i) => [-total / 2 + w / 2 + i * (w + vao), w]);
}

export function partesDaBase(ctx: Contexto, o: Peca, P: Junta): void {
  const L = n(o.L, 50), W = n(o.W, 30), H = n(o.H, 30);
  if (o.type === 'tampo') { P({ k: 'pronta', name: 'Tampo pronto', size: [L, H, W], pos: [0, H / 2, 0], col: (CORES_DO_TAMPO[o.cor] ?? CORES_DO_TAMPO['claro'])[1] }); return; }
  if (o.type === 'palete') {
    const col = '#d3ab74', e = Math.min(H / 3, n(o.e, 1.5)), v = (name: string, size: number[], pos: Ponto): void => P({ k: 'pronta', name, size, pos, col });
    for (const x of [-1, 0, 1]) {
      const cx = x * (L / 2 - 4);
      v('Ripa de baixo', [8, e, W], [cx, e / 2, 0]);
      for (const z of [-1, 0, 1]) v('Toco', [8, H - 2 * e, 8], [cx, H / 2, z * (W / 2 - 4)]);
    }
    for (const [z, w] of ripas(W, 9, 2)) v('Ripa de cima', [L, e, w], [0, H - e / 2, z]);
    return;
  }
  const e = CAIXOTE.ripa, c = CAIXOTE.canto, col = (CORES_DO_CAIXOTE[o.cor] ?? CORES_DO_CAIXOTE['natural'])[1], boca = o.boca || 'frente';
  const v = (size: number[], pos: Ponto, name = 'Ripa'): void => P({ k: 'pronta', name, size, pos, col });
  if (boca !== 'cima') for (const [z, w] of ripas(W, 7, 1.5)) v([L, e, w], [0, H - e / 2, z]);
  if (boca !== 'baixo') for (const [z, w] of ripas(W, 7, 1.5)) v([L, e, w], [0, e / 2, z]);
  const alto = H - 2 * e;
  for (const [y, h] of ripas(alto, 7, 1.5)) {
    for (const s of [-1, 1]) v([e, h, W - 2 * e], [s * (L / 2 - e / 2), H / 2 + y, 0]);
    if (boca !== 'frente') v([L, h, e], [0, H / 2 + y, W / 2 - e / 2]);
    if (boca !== 'tras') v([L, h, e], [0, H / 2 + y, -W / 2 + e / 2]);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pos: Ponto = [sx * (L / 2 - e - c / 2), H / 2, sz * (W / 2 - e - c / 2)];
    if (!o.ref) v([c, alto, c], pos, 'Canto');
    else { const cs = ctx.cfg.cs; P({ k: 'caibro', name: 'Reforço do canto', len: alto, wid: cs, size: [cs, alto, cs], pos: [sx * (L / 2 - e - cs / 2), H / 2, sz * (W / 2 - e - cs / 2)] }); }
  }
  if (o.ref) {
    const { tt: T, tw } = ctx.cfg, q = Math.ceil(W / tw - 1e-9);
    for (let i = 0; i < q; i++) { const w = Math.min(tw, W - i * tw); P({ k: 'tabua', name: 'Tampo do reforço', len: L, wid: w, size: [L, T, w], pos: [0, H + T / 2, -W / 2 + i * tw + w / 2] }); }
  }
}
