import { box, nivelDoChuveiro, porId, rodH } from './geometria';
import type { Caixa3D, Contexto, Peca, Ponto, Rota } from './tipos';

/** Eixo dominante de um vetor normal, como vetor unitário. */
export const AX = (n: number[]): number[] => {
  const a = n.map(Math.abs), i = a.indexOf(Math.max(...a)), r = [0, 0, 0];
  r[i] = Math.sign(n[i]) || 1;
  return r;
};

export function endPt(B: Caixa3D, ep: any): { p: Ponto; n: number[] } | null {
  if (!ep) return null;
  const [dx, dy, dz, nx, ny, nz] = ep, c = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
  return { p: [c(B.cx + dx, B.x0, B.x0 + B.w), c(B.y0 + dy, B.y0, B.y1), c(B.cz + dz, B.z0, B.z0 + B.d)], n: [nx, ny, nz] };
}

/** Caminho do cano `p`, ou null quando falta a saída ou a chegada. */
export function route(ctx: Contexto, p: Peca): Rota | null {
  const a = porId(ctx, p.de), b = porId(ctx, p.para);
  if (!a || !b || a === b) return null;
  const A = box(ctx, a), B = box(ctx, b);
  A.y0 += rodH(a); B.y0 += rodH(b);
  const pump = ctx.objs.find(x => x.type === 'bomba' && x.em === a.id);
  let needPump = false;
  const cl = (v: number, c: number, len: number) => Math.min(Math.max(v, c - Math.max(0, len / 2 - 3)), c + Math.max(0, len / 2 - 3));
  const num = (v: any) => v !== '' && v !== undefined && v !== null && isFinite(+v);
  const WL = A.y1 - 5, EA = endPt(A, p.ap), EB = endPt(B, p.bp), ST = 6;
  const ax = EA ? EA.p[0] : cl(A.cx + (+p.ax || 0), A.cx, A.w), az = EA ? EA.p[2] : cl(A.cz + (+p.az || 0), A.cz, A.d);
  const bx = EB ? EB.p[0] : cl(B.cx + (+p.bx || 0), B.cx, B.w), bz = EB ? EB.p[2] : cl(B.cz + (+p.bz || 0), B.cz, B.d);
  const sh = ctx.objs.find(x => x.type === 'chuveiro' && x.cano === p.id);
  // Canteiro com andares (Hortiva): o chuveiro molha a terra ou um andar e fica abaixo do tampo de cima, sem encostar no quadro.
  const nv = sh ? nivelDoChuveiro(ctx, sh, b) : null, sobAndar = !!nv && nv.k < nv.an.n;
  const by = nv
    ? Math.min(B.y0 + (nv.k === 0 ? nv.an.borda : nv.an.tampos[nv.k - 1]) + Math.max(5, +sh!.alt || 0), sobAndar ? B.y0 + nv.an.tampos[nv.k] - ctx.cfg.tt - ctx.cfg.cs - ST - 2 : Infinity)
    : sh ? B.y1 + Math.max(5, +sh.alt || 0) : EB ? EB.p[1] : B.y1;
  const oy = EA ? EA.p[1] : p.saida === 'topo' ? WL : A.y0;
  let y0: number, ry: number;
  if (EA) { y0 = oy; needPump = oy > WL + 0.5 || by > WL - 1; ry = needPump ? Math.max(A.y1, by) + 10 : Math.min(oy, by + 5); }
  else if (oy >= by + 1) { y0 = oy; ry = p.saida === 'topo' ? oy : Math.min(A.y0, by + 5); }
  else { needPump = true; y0 = A.y0 + 8; ry = Math.max(A.y1, by) + 10; }
  // Embaixo de um andar, o cano entra pelo lado na altura do chuveiro, em vez de descer atravessando o tampo.
  if (sobAndar && ry > by + ST) ry = by + ST;
  const auto = ry;
  if (num(p.ry)) ry = Math.max(0, +p.ry);
  if (!needPump && ry > Math.max(oy, WL) + 0.5) needPump = true;
  const na = EA ? AX(EA.n) : [0, 0, 0], nb = EB && !sh ? AX(EB.n) : [0, 1, 0];
  const P0: Ponto = [ax, y0, az];
  const P1: Ponto = EA ? [ax + na[0] * ST, y0 + na[1] * ST, az + na[2] * ST] : P0;
  const Q0: Ponto = [bx, by, bz];
  const Q1: Ponto = EB || sh ? [bx + nb[0] * ST, by + nb[1] * ST, bz + nb[2] * ST] : Q0;
  const wx = num(p.wx) ? +p.wx : Q1[0], wz = num(p.wz) ? +p.wz : P1[2];
  let pts: Ponto[] = [];
  if (EA && needPump && pump && na[1] > 0) pts.push([ax, A.y0 + 8, az]);
  pts.push(P0, P1);
  if (na[1] > 0 && ry < P1[1] - 0.5) pts.push([wx, P1[1], P1[2]], [wx, ry, P1[2]]);
  else if (na[1] < 0 && ry > P1[1] + 0.5) pts.push([wx, P1[1], P1[2]], [wx, ry, P1[2]]);
  else pts.push([P1[0], ry, P1[2]], [wx, ry, P1[2]]);
  pts.push([wx, ry, wz], [Q1[0], ry, wz]);
  if (nb[1] > 0 && ry < Q1[1] - 0.5) pts.push([Q1[0], Q1[1], wz]);
  else if (nb[1] < 0 && ry > Q1[1] + 0.5) pts.push([Q1[0], Q1[1], wz]);
  else pts.push([Q1[0], ry, Q1[2]]);
  pts.push([Q1[0], Q1[1], Q1[2]], Q0);
  pts = pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1], q[2] - pts[i - 1][2]) > 0.5);
  pts = pts.filter((q, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const u = pts[i - 1], v = pts[i + 1], d1 = [q[0] - u[0], q[1] - u[1], q[2] - u[2]], d2 = [v[0] - q[0], v[1] - q[1], v[2] - q[2]];
    const cr = [d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]];
    return Math.hypot(...cr) > 1e-6 || d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2] < 0;
  });
  const segs: Ponto[][] = [];
  for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]);
  return {
    pts, segs, needPump, pump, auto, ry, sh, ends: { a: P0, b: Q0, w: [wx, ry, wz] },
    lift: (Math.max(...pts.map(q => q[1])) - A.y0) / 100,
    len: segs.reduce((s, [u, v]) => s + Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]), 0),
    elbows: Math.max(0, segs.length - 1),
  };
}
