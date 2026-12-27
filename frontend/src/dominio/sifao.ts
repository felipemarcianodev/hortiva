/** Sifão de limpeza do fundo (Hortiva): a mangueira sai do tubo, passa por cima da parede e desce até o balde no chão. */
import { aguaDaPeca, box, fp, porId } from './geometria';
import type { Contexto, Peca, Ponto } from './tipos';

export const BALDE = { d: 28, h: 28 };
/** Queda mínima, da superfície da água até a ponta da mangueira, para a água correr com força. */
export const QUEDA_DO_SIFAO = 15;
export type LadoDoBalde = 'frente' | 'dir' | 'esq' | 'fundo';
const LADOS: Record<LadoDoBalde, [number, number]> = { frente: [0, 1], dir: [1, 0], esq: [-1, 0], fundo: [0, -1] };

export interface Sifao { pts: Ponto[]; balde: { x: number; z: number }; lado: LadoDoBalde; cabe: boolean; queda: number; mangueira: number }

const limitar = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Recipiente e tudo o que o segura, vistos de cima: o balde não entra embaixo deles. */
function pilhaDe(ctx: Contexto, h: Peca) {
  const pilha: Peca[] = [h];
  for (let s = porId(ctx, h.apoio); s && pilha.length < 8 && !pilha.includes(s); s = porId(ctx, s.apoio)) pilha.push(s);
  const bs = pilha.map(p => box(ctx, p));
  return { pilha, x0: Math.min(...bs.map(b => b.x0)), x1: Math.max(...bs.map(b => b.x0 + b.w)), z0: Math.min(...bs.map(b => b.z0)), z1: Math.max(...bs.map(b => b.z0 + b.d)) };
}

/** Lugar do chão mais perto de (x, z) em que o balde fica dentro do cômodo e fora da base do aquário. */
function noChao(ctx: Contexto, h: Peca, x: number, z: number): { x: number; z: number } {
  const r = BALDE.d / 2, P = pilhaDe(ctx, h), cx = limitar(x, r, ctx.cfg.rw - r), cz = limitar(z, r, ctx.cfg.rd - r);
  const a = P.x0 - r - 1, b = P.x1 + r + 1, c = P.z0 - r - 1, d = P.z1 + r + 1;
  if (cx <= a || cx >= b || cz <= c || cz >= d) return { x: cx, z: cz };
  const saidas = [{ x: a, z: cz }, { x: b, z: cz }, { x: cx, z: c }, { x: cx, z: d }]
    .filter(p => p.x >= r && p.x <= ctx.cfg.rw - r && p.z >= r && p.z <= ctx.cfg.rd - r);
  return saidas.length ? saidas.reduce((m, p) => Math.hypot(p.x - cx, p.z - cz) < Math.hypot(m.x - cx, m.z - cz) ? p : m) : { x: cx, z: cz };
}

/** O ponto tocado no sifão fica fora do aquário, ou seja, é o balde ou a mangueira que desce até ele. */
export function tocouNoBalde(ctx: Contexto, o: Peca, ponto: readonly number[]): boolean {
  const h = o.type === 'sifao' ? porId(ctx, o.em) : undefined;
  if (!h) return false;
  const H = box(ctx, h);
  return ponto[0] < H.x0 || ponto[0] > H.x0 + H.w || ponto[2] < H.z0 || ponto[2] > H.z0 + H.d || ponto[1] < H.y0;
}

/** Põe o balde no ponto do chão pedido. Fica guardado em relação ao aquário, para ir junto quando ele muda de lugar. */
export function porBalde(ctx: Contexto, o: Peca, x: number, z: number): boolean {
  const h = porId(ctx, o.em);
  if (!h) return false;
  const p = noChao(ctx, h, x, z), H = box(ctx, h), mm = (v: number): number => Math.round(v * 10) / 10;
  o.lado = 'livre'; o.baldex = mm(p.x - H.cx); o.baldez = mm(p.z - H.cz);
  return true;
}

/** Caminho da mangueira em cm do cômodo. No automático, o balde vai para o primeiro lado com lugar no chão. */
export function sifaoDe(ctx: Contexto, o: Peca): Sifao | null {
  const h = porId(ctx, o.em), v = aguaDaPeca(ctx, o);
  if (!h || !v) return null;
  const T = box(ctx, o), H = box(ctx, h), r = BALDE.d / 2, { pilha, x0, x1, z0, z1 } = pilhaDe(ctx, h);
  const cabe = (x: number, z: number): boolean => x - r >= 0 && z - r >= 0 && x + r <= ctx.cfg.rw && z + r <= ctx.cfg.rd && ctx.objs.every(p => {
    if (p === o || p.y >= BALDE.h || ['cano', 'isopor', 'arco'].includes(p.type) || porId(ctx, p.em)) return true;
    if (pilha.includes(p)) return x + r <= x0 || x - r >= x1 || z + r <= z0 || z - r >= z1;
    const [w, d] = fp(ctx, p);
    return p.x >= x + r || p.x + w <= x - r || p.z >= z + r || p.z + d <= z - r;
  });
  const lugar = (l: LadoDoBalde) => {
    // Ao longo da parede, o balde desliza para não atravessar a parede do cômodo.
    const [dx, dz] = LADOS[l], x = dx > 0 ? x1 + r + 3 : dx < 0 ? x0 - r - 3 : limitar(T.cx, r, ctx.cfg.rw - r), z = dz > 0 ? z1 + r + 3 : dz < 0 ? z0 - r - 3 : limitar(T.cz, r, ctx.cfg.rd - r);
    return { l, x, z, cabe: cabe(x, z) };
  };
  const livre = () => {
    const p = noChao(ctx, h, H.cx + (+o.baldex || 0), H.cz + (+o.baldez || 0)), px = Math.abs(p.x - H.cx) - H.w / 2, pz = Math.abs(p.z - H.cz) - H.d / 2;
    // A mangueira sai pela parede que está mais virada para o balde.
    const l: LadoDoBalde = px > pz ? (p.x > H.cx ? 'dir' : 'esq') : p.z > H.cz ? 'frente' : 'fundo';
    return { l, ...p, cabe: cabe(p.x, p.z) };
  };
  const pedido = o.lado === 'livre' && Number.isFinite(o.baldex) && Number.isFinite(o.baldez) ? [livre()] : LADOS[o.lado as LadoDoBalde] ? [lugar(o.lado)] : (Object.keys(LADOS) as LadoDoBalde[]).map(lugar);
  const b = pedido.find(p => p.cabe) ?? pedido[0], [dx, dz] = LADOS[b.l], topo = H.y1 + 5, fim = BALDE.h * 0.6;
  // Duas curvas suaves: do tubo até em cima da parede e dela até dentro do balde.
  const naParede = (p: number, a: number, t: number): number => limitar(p, a + 3, a + t - 3);
  const borda: Ponto = dx ? [dx > 0 ? H.x0 + H.w : H.x0, topo, naParede((T.cz + b.z) / 2, H.z0, H.d)] : [naParede((T.cx + b.x) / 2, H.x0, H.w), topo, dz > 0 ? H.z0 + H.d : H.z0];
  const curva = (a: Ponto, c1: Ponto, c2: Ponto, d: Ponto): Ponto[] => Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, u = 1 - t;
    return [0, 1, 2].map(k => u ** 3 * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t ** 3 * d[k]);
  });
  const a: Ponto = [T.cx, T.y1, T.cz], d: Ponto = [b.x, fim, b.z];
  const pts = [...curva(a, [a[0], topo, a[2]], [borda[0] - dx * 8, topo, borda[2] - dz * 8], borda), ...curva(borda, [borda[0] + dx * 10, topo, borda[2] + dz * 10], [d[0], topo * 0.75, d[2]], d).slice(1)];
  const mangueira = pts.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((c, k) => c - pts[i][k])), 0);
  return { pts, mangueira, balde: { x: b.x, z: b.z }, lado: b.l, cabe: b.cabe, queda: v.fundo + v.agua - fim };
}
