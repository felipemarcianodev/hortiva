/** Desenho em perspectiva isométrica das partes de uma peça, em SVG (sem three.js, para abrir rápido no celular). */
import type { Parte, Ponto } from '../../../../dominio';

export interface FaceIso { d: string; tom: 'topo' | 'frente' | 'lado' | 'linha'; nova: boolean; tipo: string; largura?: number }
export interface DesenhoIso { caixa: string; faces: FaceIso[] }

const C = Math.cos(Math.PI / 6), S = 0.5, CILINDROS = ['tambor', 'caixad', 'vaso', 'terra-vaso', 'pet', 'suspenso'];
const proj = ([x, y, z]: Ponto): [number, number] => [(x - z) * C, (x + z) * S - y];
const n1 = (v: number): string => v.toFixed(1);

interface Solido { min: Ponto; max: Ponto; p: Parte; nova: boolean; rz?: number }

/** De trás para a frente: `a` é desenhado antes de `b` quando está inteiro atrás dele em algum eixo. */
function ordenar(ss: Solido[]): Solido[] {
  const E = 0.05, atras = (a: Solido, b: Solido): boolean => [0, 1, 2].some(i => a.max[i] <= b.min[i] + E) && ![0, 1, 2].some(i => b.max[i] <= a.min[i] + E);
  const visto = new Set<Solido>(), out: Solido[] = [], fundo = (s: Solido): number => s.min[0] + s.min[1] + s.min[2];
  const base = [...ss].sort((a, b) => fundo(a) - fundo(b));
  const visitar = (s: Solido): void => {
    if (visto.has(s)) return;
    visto.add(s);
    for (const t of base) if (t !== s && !visto.has(t) && atras(t, s)) visitar(t);
    out.push(s);
  };
  base.forEach(visitar);
  return out;
}

export function desenharIso(antes: Parte[], novas: Parte[]): DesenhoIso {
  const solidos: Solido[] = [], linhas: FaceIso[] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const ver = (p: Ponto): string => { const [x, y] = proj(p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); return `${n1(x)} ${n1(y)}`; };
  const linha = (ps: Ponto[], p: Parte, nova: boolean, largura = 1.5): void => { if (ps.length > 1) linhas.push({ d: 'M' + ps.map(ver).join('L'), tom: 'linha', nova, tipo: p.k, largura }); };
  for (const [lista, nova] of [[antes, false], [novas, true]] as const) for (const p of lista) {
    if (p.curve) linha(p.curve, p, nova, 3);
    p.lines?.forEach(l => linha(l, p, nova, 1));
    const rz = p['rz' as keyof Parte] as unknown;
    if (p.pos && p.size && typeof rz === 'number') {
      // Peça inclinada: entra na ordem pela caixa que a envolve e é desenhada girada.
      const [l, a, e] = p.size.map(v => v / 2), cs = Math.abs(Math.cos(rz)), sn = Math.abs(Math.sin(rz)), dx = l * cs + a * sn, dy = l * sn + a * cs, [x, y, z] = p.pos;
      solidos.push({ min: [x - dx, y - dy, z - e], max: [x + dx, y + dy, z + e], p, nova, rz });
    } else if (p.pos && p.size) {
      const h = p.size.map(v => v / 2), a = p.pos;
      solidos.push({ min: [a[0] - h[0], a[1] - h[1], a[2] - h[2]], max: [a[0] + h[0], a[1] + h[1], a[2] + h[2]], p, nova });
    }
  }
  const faces: FaceIso[] = [];
  for (const { min: a, max: b, p, nova, rz } of ordenar(solidos)) {
    const f = (tom: FaceIso['tom'], d: string): void => { faces.push({ d, tom, nova, tipo: p.k }); };
    if (rz !== undefined) {
      const [l, h] = p.size!.map(v => v / 2), c = Math.cos(rz), s = Math.sin(rz), [x, y] = p.pos!;
      const cantos = [[-l, -h], [l, -h], [l, h], [-l, h]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
      cantos.forEach(([ax, ay], i) => {
        const [bx, by] = cantos[(i + 1) % 4], nx = by - ay, ny = ax - bx;
        // Só as faces viradas para quem olha.
        if (nx + ny > 0) f(ny > Math.abs(nx) ? 'topo' : 'lado', 'M' + ([[ax, ay, a[2]], [bx, by, a[2]], [bx, by, b[2]], [ax, ay, b[2]]] as Ponto[]).map(ver).join('L') + 'Z');
      });
      f('frente', 'M' + cantos.map(([u, v]) => ver([u, v, b[2]])).join('L') + 'Z');
    } else if (CILINDROS.includes(p.k)) {
      const cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2, r = (b[0] - a[0]) / 2;
      const anel = (y: number, de: number, ate: number): string[] => Array.from({ length: 25 }, (_, i) => { const t = de + (ate - de) * i / 24; return ver([cx + r * Math.cos(t), y, cz + r * Math.sin(t)]); });
      // Metade da frente: de -45° a 135°, vista de +x e +z.
      f('frente', 'M' + [...anel(b[1], -Math.PI / 4, 3 * Math.PI / 4), ...anel(a[1], 3 * Math.PI / 4, -Math.PI / 4)].join('L') + 'Z');
      f('topo', 'M' + anel(b[1], 0, 2 * Math.PI).join('L') + 'Z');
    } else {
      const q = (...ps: Ponto[]): string => 'M' + ps.map(ver).join('L') + 'Z';
      f('frente', q([a[0], a[1], b[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]], [a[0], b[1], b[2]]));
      f('lado', q([b[0], a[1], a[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]], [b[0], b[1], a[2]]));
      f('topo', q([a[0], b[1], a[2]], [b[0], b[1], a[2]], [b[0], b[1], b[2]], [a[0], b[1], b[2]]));
    }
  }
  if (x0 === Infinity) return { caixa: '0 0 1 1', faces: [] };
  const m = Math.max(x1 - x0, y1 - y0) * 0.05 + 2;
  return { caixa: [x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m].map(n1).join(' '), faces: [...faces, ...linhas] };
}
