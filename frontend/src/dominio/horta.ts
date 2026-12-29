/**
 * Plantas do canteiro (Hortiva; o protótipo não tem). É só desenho: diz o que nasce em cada ponto da terra e até que
 * altura cabe. Não entra no peso, na lista de compras nem no passo a passo.
 */
import { PLACE } from './constantes';
import { andaresDoCanteiro, box, localParaMundo } from './geometria';
import { HORTAS, PLANTAS_DA_HORTA } from './plantas-da-horta';
import { medirAbertura, medirBacia, PLASTICO, conterTerra } from './bacia';
import type { Contexto, Peca } from './tipos';

/** Uma planta no lugar dela: centro no giro do canteiro, medidas já limitadas ao que cabe. */
export interface Pe { especie: string; x: number; z: number; h: number; larg: number }

/** No máximo tantos pés por canteiro, para o celular dar conta de mexer todos. */
const MAX_PES = 40;

/** Altura da terra e plantas do canteiro. A terra fica livre embaixo de vasos e de outras peças, e sob a tampa ou o molde de cimento nada nasce. */
export function hortaDe(ctx: Contexto, o: Peca): { y: number; pes: Pe[] } {
  if (o.type === 'bacia') return plantarBacia(ctx, o);
  const T = +ctx.cfg.tt, an = andaresDoCanteiro(ctx, o), b0 = an.yb + (o.fundo ? T : 0), y = b0 + Math.max(0, o.H - (o.fundo ? T : 0)) * 0.85;
  const L = o.L - 2 * T, W = o.W - 2 * T, mistura = (HORTAS.find(h => h[0] === (o.horta ?? '')) ?? HORTAS[0])[2], fruta = PLANTAS_DA_HORTA[o.fruta] ? String(o.fruta) : '';
  const livre = an.n ? an.tampos[0] - T - +ctx.cfg.cs - 2 - y : Infinity;
  if (o.type !== 'caixa' || o.H <= 0 || (o.tampa && !an.n) || L < 10 || W < 10 || livre < 6 || ctx.objs.some(x => x.molde === o.id)) return { y, pes: [] };
  const base = box(ctx, o).y0, pecas = ctx.objs.filter(x => x !== o && x.id !== o.apoio && PLACE.includes(x.type)).map(x => box(ctx, x));
  const pes: Pe[] = [];
  const planta = (especie: string, x: number, z: number, cabe: number): void => {
    const p = PLANTAS_DA_HORTA[especie], h = Math.min(p.alt, livre), larg = Math.min(p.larg, cabe), r = larg / 2, [mx, mz] = localParaMundo(ctx, o, x, z);
    const coberta = pecas.some(b => b.x0 < mx + r && b.x0 + b.w > mx - r && b.z0 < mz + r && b.z0 + b.d > mz - r && b.y0 < base + y + h && b.y1 > base + y);
    if (!coberta) pes.push({ especie, x, z, h, larg });
  };
  // A árvore fica sozinha no meio; as frutas pequenas ocupam um em cada três lugares.
  const arvore = fruta === 'limao', copa = Math.min(PLANTAS_DA_HORTA['limao'].larg, Math.max(W * 1.3, 24));
  if (arvore) planta('limao', 0, 0, copa);
  const passo = Math.max(20, Math.sqrt(L * W / MAX_PES)), nx = Math.max(1, Math.floor(L / passo)), nz = Math.max(1, Math.floor(W / passo)), dx = L / nx, dz = W / nz;
  let k = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = -L / 2 + (i + 0.5) * dx, z = -W / 2 + (j + 0.5) * dz, vez = i * nz + j;
    if (arvore && Math.hypot(x, z) < 16) continue;
    const especie = fruta && !arvore && vez % 3 === 1 ? fruta : mistura.length ? mistura[k++ % mistura.length] : '';
    if (especie) planta(especie, x, z, Math.min(dx, dz) * 1.15);
  }
  return { y, pes };
}

/** Plantas da bacia: a horta, na terra; folhas que boiam, na água com plantas que ainda não tem outra planta aquática. */
function plantarBacia(ctx: Contexto, o: Peca): { y: number; pes: Pe[] } {
  const m = medirBacia(o), y = PLASTICO.e + m.cheio, terra = conterTerra(o), f = medirAbertura(m, m.cheio);
  if (m.cheio <= 0 || (!terra && (o.conteudo !== 'plantas' || ctx.objs.some(x => x.type === 'plantagua' && x.em === o.id)))) return { y, pes: [] };
  const A = m.L * f / 2, B = m.W * f / 2, base = box(ctx, o).y0 + y, cobrem = ctx.objs.filter(x => x.apoio === o.id).map(x => box(ctx, x)), pes: Pe[] = [];
  const plantar = (especie: string, x: number, z: number, h: number, larg: number): void => {
    const [mx, mz] = localParaMundo(ctx, o, x, z), r = larg / 2;
    if (!cobrem.some(b => b.x0 < mx + r && b.x0 + b.w > mx - r && b.z0 < mz + r && b.z0 + b.d > mz - r && b.y0 < base + h)) pes.push({ especie, x, z, h, larg });
  };
  const mistura = terra ? (HORTAS.find(h => h[0] === (o.horta ?? '')) ?? HORTAS[0])[2] : ['alface'], fruta = terra && PLANTAS_DA_HORTA[o.fruta] ? String(o.fruta) : '';
  const arvore = fruta === 'limao', aneis = Math.max(1, Math.floor(Math.min(A, B) / 14));
  if (arvore) plantar('limao', 0, 0, PLANTAS_DA_HORTA['limao'].alt, Math.min(60, 2.6 * Math.min(A, B)));
  // Um pé no meio e os outros em anéis, que acompanham a curva da bacia.
  let k = 0;
  for (let i = arvore ? 1 : 0; i < aneis; i++) for (let j = 0, n = i ? 6 * i : 1; j < n; j++) {
    const a = (j + i / 2) / n * 2 * Math.PI, raio = i / aneis, especie = fruta && !arvore && k % 3 === 0 ? fruta : mistura.length ? mistura[k % mistura.length] : '', p = PLANTAS_DA_HORTA[especie];
    k++;
    if (p) plantar(especie, Math.cos(a) * A * raio, Math.sin(a) * B * raio, terra ? p.alt : 7, Math.min(terra ? p.larg : 15, 2 * Math.min(A, B) / aneis));
  }
  return { y, pes };
}
