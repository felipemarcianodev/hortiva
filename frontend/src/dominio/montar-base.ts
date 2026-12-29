/** Arranjos de caixotes, paletes e mesa: repetir em fileiras e andares, pôr embaixo de uma peça e a ilha pronta (Hortiva). */
import { medirFundo } from './bacia';
import { EMPILHAVEIS } from './bases';
import { cargaDaBase, cargasDosNiveis, peso } from './calculos';
import { box, fp, levels, placeOn } from './geometria';
import { adicionarPeca } from './isopor';
import { MAX_ANDARES_DE_LAJOTA, TIJOLOS } from './tijolos';
import type { Peca, Projeto, TipoPeca } from './tipos';

export const LIMITE_REPETIR = { fileira: 8, andares: 5 };
/** Peças que os botões "Pôr sobre" aceitam. */
export const VAI_SOBRE_BASE: TipoPeca[] = ['tanque', 'aquario', 'caixa', 'tampo', 'sementeira', 'tambor', 'caixad', 'bacia'];

const limitar = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), Math.max(a, b));
const semApoio = (o: Peca): void => { o.apoio = ''; o.y = 0; };
const apoiar = (S: Projeto, o: Peca, s: Peca): void => { o.apoio = s.id; o.apoioN = levels(S, s).length - 1; placeOn(S, o); };

/** Repete um palete ou caixote ao lado e em cima (muta `S`). Devolve as peças por andar e coluna, ou o motivo de não caber. */
export function repetirNoProjeto(S: Projeto, o: Peca, colunas: number, andares: number): Peca[][] | string {
  if (!EMPILHAVEIS.includes(o.type)) return 'Só paletes e caixotes se repetem.';
  const nc = limitar(Math.round(colunas) || 1, 1, LIMITE_REPETIR.fileira), na = limitar(Math.round(andares) || 1, 1, LIMITE_REPETIR.andares), B = box(S, o), alt = B.y1 - B.y0;
  if (B.x0 + nc * B.w > S.cfg.rw + 0.1) return `Não cabe: ${nc} lado a lado passam da parede. Leve a peça mais para a esquerda ou repita menos.`;
  if (B.y0 + na * alt > S.cfg.rh + 0.1) return `Não cabe: ${na} andares passam do teto.`;
  const base = structuredClone(o), out: Peca[][] = [];
  for (let j = 0; j < na; j++) {
    out.push([]);
    for (let i = 0; i < nc; i++) {
      if (!i && !j) { out[0].push(o); continue; }
      const { id: _id, type: _t, name: _n, mont: _m, ...resto } = base;
      const x: Peca = adicionarPeca(S, o.type, { ...resto, name: `${base.name} ${j * nc + i + 1}`, x: B.x0 + i * B.w, z: B.z0 });
      if (j) apoiar(S, x, out[j - 1][i]);
      out[j].push(x);
    }
  }
  return out;
}

/** Quantas unidades de `u` cm cobrem pelo menos `min` sem sobrar à toa numa peça de `dim`. */
const quantos = (dim: number, min: number, u: number): number => Math.max(1, Math.ceil(min / u - 1e-9), Math.floor(dim / u + 1e-9));

/** Põe paletes, caixotes (dois andares, com a boca para fora) ou uma mesa embaixo de `o` (muta `S`). */
export function porSobreBase(S: Projeto, o: Peca, tipo: 'palete' | 'caixote' | 'mesa'): string | null {
  semApoio(o); o.pe = ''; o.rod = '';
  const A = box(S, o), [fw, fd] = o.type === 'aquario' ? [1, 1] : o.type === 'bacia' ? medirFundo(o) : [0.586, 0.586], n0 = S.objs.length;
  if (tipo === 'mesa') {
    const m = adicionarPeca(S, 'mesa', { name: `Mesa de ${o.name}`, L: Math.ceil(A.w), W: Math.ceil(A.d), x: A.x0, z: A.z0, ...(peso(S, o) > 100 ? { montantes: 'separados' } : {}) });
    apoiar(S, o, m);
    for (const extra of [{ maos: true }, { cav: 3 }]) { if (cargasDosNiveis(S, m)[0].ok) break; Object.assign(m, extra); }
    return null;
  }
  const u = tipo === 'palete' ? { L: 70, W: 70, H: 7 } : { L: 50, W: 30, H: 30 }, nx = quantos(A.w, A.w * fw, u.L), nz = quantos(A.d, A.d * fd, u.W), andares = tipo === 'palete' ? 1 : 2;
  if (nx * u.L > S.cfg.rw || nz * u.W > S.cfg.rd) return 'A base não cabe no cômodo.';
  const r1 = (v: number): number => Math.round(v * 10) / 10;
  const x0 = r1(limitar(A.cx - nx * u.L / 2, 0, S.cfg.rw - nx * u.L)), z0 = r1(limitar(A.cz - nz * u.W / 2, 0, S.cfg.rd - nz * u.W));
  o.x = Math.max(0, r1(x0 + (nx * u.L - A.w) / 2)); o.z = Math.max(0, r1(z0 + (nz * u.W - A.d) / 2));
  let topo: Peca | null = null, k = 0;
  for (let c = 0; c < nz; c++) for (let i = 0; i < nx; i++) {
    let baixo: Peca | null = null;
    for (let j = 0; j < andares; j++) {
      // As fileiras de fora abrem para fora, para guardar coisas dos dois lados.
      const boca = nz > 1 && c === 0 ? 'tras' : c === nz - 1 ? 'frente' : 'baixo';
      const x: Peca = adicionarPeca(S, tipo, { ...u, name: `${tipo === 'palete' ? 'Palete' : 'Caixote'} ${++k} de ${o.name}`, x: x0 + i * u.L, z: z0 + c * u.W, ...(tipo === 'caixote' ? { boca } : {}) });
      if (baixo) apoiar(S, x, baixo);
      baixo = x;
    }
    if (c === Math.floor(nz / 2) && i === Math.floor(nx / 2)) topo = baixo;
  }
  apoiar(S, o, topo!);
  const novas = S.objs.slice(n0);
  if (tipo === 'caixote' && novas.some(x => !cargaDaBase(S, x)!.ok)) {
    novas.forEach(x => { x.ref = true; });
    novas.forEach(x => placeOn(S, x));
    placeOn(S, o);
  }
  return null;
}

/** Põe a peça sobre lajotas, ou muda os andares das que já estão embaixo dela (muta `S`). */
export function porSobreLajotas(S: Projeto, o: Peca, andares: number): string | null {
  const n = limitar(Math.round(andares) || 1, 1, MAX_ANDARES_DE_LAJOTA), ja = S.objs.find(x => x.id === o.apoio && x.type === 'lajota');
  if (ja) { ja.andares = n; placeOn(S, o); return null; }
  semApoio(o); o.pe = ''; o.rod = '';
  // A base passa um pouco da peça, para o fundo inteiro ficar apoiado.
  const A = box(S, o), t = TIJOLOS['furado19'], L = Math.ceil(A.w / t.c - 0.05) * t.c, W = Math.ceil(A.d / t.l - 0.05) * t.l;
  if (L > S.cfg.rw || W > S.cfg.rd) return 'A base não cabe no cômodo.';
  const b = adicionarPeca(S, 'lajota', { name: `Lajotas de ${o.name}`, L, W, andares: n, x: Math.round(limitar(A.cx - L / 2, 0, S.cfg.rw - L)), z: Math.round(limitar(A.cz - W / 2, 0, S.cfg.rd - W)) });
  o.x = Math.max(0, b.x + (L - A.w) / 2); o.z = Math.max(0, b.z + (W - A.d) / 2);
  apoiar(S, o, b);
  return null;
}

/** Ilha pronta: 3 × 2 caixotes com a boca para a frente e um tampo envernizado em cima (muta `S`). */
export function ilhaDeCaixotes(S: Projeto): Peca | string {
  const c = S.cfg, x = Math.round((c.rw - 150) / 2), z = Math.round((c.rd - 30) / 2);
  if (x < 0 || z < 0) return 'A ilha tem 160 × 36 cm e não cabe neste cômodo.';
  const o = adicionarPeca(S, 'caixote', { name: 'Caixote da ilha', x, z }), g = repetirNoProjeto(S, o, 3, 2);
  if (typeof g === 'string') return g;
  const t = adicionarPeca(S, 'tampo', { name: 'Tampo da ilha', L: 160, W: 36, x: Math.max(0, x - 5), z: Math.max(0, z - 3) });
  apoiar(S, t, g[1][1]);
  return t;
}
