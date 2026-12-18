import { PLACE, TYPES } from './constantes';
import { fp, flat, height, jw } from './geometria';
import type { Peca, Projeto, TipoPeca } from './tipos';

/** Cria uma peça nova no projeto (= addObj); o id vem de `seq`, como `'o' + (++seq)`. */
export function adicionarPeca(S: Projeto, t: TipoPeca, extra?: Record<string, any>): Peca {
  const o: any = { id: 'o' + (++S.seq), type: t, st: 1, rot: 0, x: t === 'isopor' ? 0 : 10, z: t === 'isopor' ? 0 : 10, y: 0, ...JSON.parse(JSON.stringify(TYPES[t].d)), ...extra };
  if (!extra || !extra['name']) o.name = TYPES[t].d['name'] + ' ' + (S.objs.filter(x => x.type === t).length + 1);
  if (PLACE.includes(t) && (!extra || extra['x'] === undefined)) {
    const c = S.cfg, [w, d] = fp(S, o);
    o.x = Math.max(0, Math.round(c.rw / 2 - w / 2));
    o.z = Math.max(0, Math.round(c.rd / 2 - d / 2));
  }
  S.objs.push(o);
  return o;
}

type Retangulo = number[];

/** Retângulos [a0, a1, y0, y1] que as peças ocupam na parede. */
export function wallObs(S: Projeto, par: string): Retangulo[] {
  const c = S.cfg, R: Retangulo[] = [];
  S.objs.forEach(o => {
    if (o.type === 'janela' && o.parede === par) R.push([+o.pos || 0, (+o.pos || 0) + (+o.L || 120), +o.y || 0, (+o.y || 0) + (+o.H || 100)]);
    else if (o.type === 'suspenso' && o.fix === 'parede' && o.parede === par) { const D = +o.D || 25; R.push([+o.pos || 0, (+o.pos || 0) + D, +o.y || 0, (+o.y || 0) + height(S, o)]); }
    else if (o.type === 'luz' && o.fix === 'parede' && o.parede === par) R.push([+o.pos || 0, (+o.pos || 0) + 20, (+o.y || 0), (+o.y || 0) + 6]);
    else if (jw(o)) { if (o.parede === par) R.push([+o.pos || 0, (+o.pos || 0) + o.L, o.y, o.y + o.H]); }
    else if (o.type === 'jardim') {
      const x0 = o.x, z0 = o.z, [w, d] = fp(S, o), y0 = o.y, y1 = o.y + height(S, o);
      if (par === 'fundo' && +o.rot !== 90 && z0 <= 2) R.push([x0, x0 + w, y0, y1]);
      else if (par === 'esq' && +o.rot === 90 && x0 <= 2) R.push([z0, z0 + d, y0, y1]);
      else if (par === 'dir' && +o.rot === 90 && x0 + w >= c.rw - 2) R.push([z0, z0 + d, y0, y1]);
    }
  });
  return R;
}

/** Subtrai o retângulo `o` de cada retângulo de `rs`, descartando sobras menores que 2 cm. */
export function rectSub(rs: Retangulo[], o: Retangulo): Retangulo[] {
  const out: Retangulo[] = [];
  for (const r of rs) {
    const [a0, a1, y0, y1] = r;
    if (o[0] >= a1 || o[1] <= a0 || o[2] >= y1 || o[3] <= y0) { out.push(r); continue; }
    if (o[0] > a0) out.push([a0, o[0], y0, y1]);
    if (o[1] < a1) out.push([o[1], a1, y0, y1]);
    const m0 = Math.max(a0, o[0]), m1 = Math.min(a1, o[1]);
    if (o[2] > y0) out.push([m0, m1, y0, o[2]]);
    if (o[3] < y1) out.push([m0, m1, o[3], y1]);
  }
  return out.filter(r => r[1] - r[0] >= 2 && r[3] - r[2] >= 2);
}

export function cutAround(S: Projeto, rect: Retangulo, par: string): Retangulo[] {
  let rs = [rect];
  for (const ob of wallObs(S, par)) rs = rectSub(rs, ob);
  return rs;
}

/** Corte do isopor em volta das peças da parede, sobre `S` (muta). Devolve a última peça criada, ou `o` se nada mudou. */
export function isoCut(S: Projeto, o: Peca): Peca {
  if (flat(o)) return o;
  const r = [+o.pos || 0, (+o.pos || 0) + o.L, +o.y || 0, (+o.y || 0) + o.H], rs = cutAround(S, r, o.parede);
  if (rs.length === 1 && rs[0].join() === r.join()) return o;
  const i = S.objs.indexOf(o);
  S.objs.splice(i, 1);
  let last: Peca | null = null;
  rs.forEach((q, k) => {
    last = adicionarPeca(S, 'isopor', { name: `${o.name}${rs.length > 1 ? ' ' + String.fromCharCode(97 + k) : ''}`, parede: o.parede, L: Math.round((q[1] - q[0]) * 10) / 10, H: Math.round((q[3] - q[2]) * 10) / 10, e: o.e, pos: q[0], pos2: 0, y: q[2], st: o.st });
  });
  return last as unknown as Peca;
}

/** Cobre a parede, o chão ou o teto com placas, recortando em volta das peças (muta `S`). */
export function isoTile(S: Projeto, par: 'fundo' | 'esq' | 'dir' | 'chao' | 'teto'): Peca | null {
  const c = S.cfg, pw = +c.ipw || 100, ph = +c.iph || 50, e = 2;
  const nm = { fundo: 'do fundo', esq: 'da esquerda', dir: 'da direita', chao: 'do chão', teto: 'do teto' }[par], fl = par === 'chao' || par === 'teto';
  S.objs = S.objs.filter(o => !(o.type === 'isopor' && o.parede === par));
  const LW = fl ? c.rw : (par === 'fundo' ? c.rw : c.rd), HW = fl ? c.rd : c.rh;
  const st = !fl && par !== 'fundo' && S.objs.some(o => o.type === 'isopor' && o.parede === 'fundo' && (+o.pos2 || 0) === 0) ? e : 0;
  let k = 0, last: Peca | null = null;
  for (let j = 0; j * ph < HW - 1e-6; j++) for (let i = 0; st + i * pw < LW - 1e-6; i++) {
    const w = Math.min(pw, LW - st - i * pw), h = Math.min(ph, HW - j * ph);
    k++;
    if (fl) { last = adicionarPeca(S, 'isopor', { name: `Isopor ${nm} ${k}`, parede: par, L: w, H: h, e, pos: i * pw, pos2: j * ph }); continue; }
    const rs = cutAround(S, [st + i * pw, st + i * pw + w, j * ph, j * ph + h], par);
    rs.forEach((q, m) => {
      last = adicionarPeca(S, 'isopor', { name: `Isopor ${nm} ${k}${rs.length > 1 ? String.fromCharCode(97 + m) : ''}`, parede: par, L: Math.round((q[1] - q[0]) * 10) / 10, H: Math.round((q[3] - q[2]) * 10) / 10, e, pos: q[0], pos2: 0, y: q[2] });
    });
  }
  return last;
}

/** API pública: devolve um projeto novo; a entrada não é mutada. */
export function cortarIsoporEmVolta(projeto: Projeto, isoporId: string): Projeto {
  const S = structuredClone(projeto);
  const o = S.objs.find(x => x.id === isoporId);
  if (o) { const r = isoCut(S, o); if (r) S.sel = r.id; }
  return S;
}

export function cobrirComIsopor(projeto: Projeto, parede: 'fundo' | 'esq' | 'dir' | 'chao' | 'teto'): Projeto {
  const S = structuredClone(projeto);
  const r = isoTile(S, parede);
  if (r) S.sel = r.id;
  return S;
}
