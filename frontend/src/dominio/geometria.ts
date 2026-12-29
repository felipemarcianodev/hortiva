import { ALLOW, ANDARES_PADRAO, FURO, MAX_ANDARES, RODS, ROT, VASO_PET } from './constantes';
import { centrosDoBloco, medidasDoTanque } from './tanque';
import { alturaDaAreia, cobreTudo, comprimentoDoAquecedor, especieDe, ficaNaAgua, mudasDe, tocaDe, verificarAguaVista } from './aquario';
import { medirAbertura, medirBacia, PLASTICO, conterTerra } from './bacia';
import { CAIXOTE, EMPILHAVEIS } from './bases';
import { medidasDaLajota } from './tijolos';
import { medirChurrasqueira } from './churrasqueira';
import { alturaDosPes, temPes } from './pes';
import type { Caixa3D, Contexto, Nivel, Peca } from './tipos';

/** Busca uma peça pelo id (a primeira, como o `find` do protótipo). */
export const porId = (ctx: Contexto, id: any): Peca | undefined => ctx.objs.find(o => o.id === id);

export const flat = (o: Peca): boolean => o.parede === 'teto' || o.parede === 'chao';
/** Jardim vertical preso na parede (todo jardim que não é torre de PET). */
export const jw = (o: Peca): boolean => o.type === 'jardim' && o.tipo !== 'pet';
/** Ripas de madeira embaixo da jardineira, deitadas na borda do tanque: largura e espessura. */
export const RIPA = { l: 5, h: 2.5 };
export const temRipas = (o: Peca): boolean => o.type === 'sementeira' && !!o.ripas;
/** Altura que os rodízios, os pés ou as ripas acrescentam. */
export const rodH = (o: Peca): number => temPes(o) ? alturaDosPes(o) : (ROT.includes(o.type) && !jw(o) && RODS[o.rod] ? RODS[o.rod].h : temRipas(o) ? RIPA.h : 0);

export function furInfo(ctx: Contexto, o: Peca): { L: number; auto?: number; ax: string; dm: number } {
  const pp = porId(ctx, o.cano), bb = pp && porId(ctx, pp.para);
  if (!bb) return { L: 60, ax: 'x', dm: pp ? +pp.dm : 25 };
  const B = box(ctx, bb), ax = B.w >= B.d ? 'x' : 'z', auto = Math.max(20, (ax === 'x' ? B.w : B.d) - 10), v = o.comp;
  return { L: v !== '' && v !== undefined && isFinite(+v) && +v > 0 ? +v : auto, auto, ax, dm: +pp!.dm || 25 };
}

/** Andares de bancada de um canteiro (Hortiva): medidas lidas da peça, com os padrões quando faltam. */
export interface Andares {
  n: number; vao: number; esa: number; esb: number; meio: boolean; mea: number; meb: number;
  /** Base da caixa (topo dos caibros de baixo) e borda do canteiro. */
  yb: number; borda: number;
  /** Altura da superfície de cada tampo (andar 1 primeiro). */
  tampos: number[];
  /** Furo de drenagem com pingadeiras em cada andar e a posição dele no comprimento (ao lado da travessa do meio, quando há reforço). */
  furo: boolean; xFuro: number;
  /** Travamento em X no fundo: ligado por padrão a partir de 2 andares. */
  trava: boolean;
}

const medida = (v: unknown, padrao: number, minimo: number): number => { const n = +(v as number); return isFinite(n) && n > 0 ? Math.max(minimo, n) : padrao; };

export function andaresDoCanteiro(ctx: Contexto, o: Peca): Andares {
  const c = ctx.cfg, n = o.type === 'caixa' ? Math.min(MAX_ANDARES, Math.max(0, Math.round(+o.nband || 0))) : 0;
  const yb = o.pes > 0 ? c.cs : 0, borda = yb + o.H;
  const vao = medida(o.vao, ANDARES_PADRAO.vao, c.tt + c.cs + 5);
  return {
    n, vao, yb, borda,
    esa: medida(o.esa, ANDARES_PADRAO.esa, 1), esb: medida(o.esb, ANDARES_PADRAO.esb, 1),
    meio: !!o.meio, mea: medida(o.mea, ANDARES_PADRAO.mea, 1), meb: medida(o.meb, ANDARES_PADRAO.meb, 1),
    tampos: Array.from({ length: n }, (_, k) => borda + (k + 1) * vao),
    furo: !!o.furo, xFuro: o.meio ? c.cs / 2 + FURO.d / 2 + 6 : 0,
    trava: o.trava === undefined || o.trava === '' ? n >= 2 : !!o.trava,
  };
}

/** Medidas do vaso [diâmetro ou lado, altura]: a garrafa PET tem medidas fixas. */
export const medidasDoVaso = (o: Peca): [number, number] =>
  o.formato === 'pet' ? [VASO_PET.D, VASO_PET.A] : [Math.max(5, +o.D || 30), Math.max(5, +o.A || 25)];

/** Pegada no piso [largura, profundidade], já considerando a rotação. */
export function fp(ctx: Contexto, o: Peca): [number, number] {
  let w: any, d: any;
  if (o.type === 'tambor' || o.type === 'caixad') w = d = o.D;
  else if (o.type === 'isopor') [w, d] = flat(o) ? [o.L, o.H] : [o.L, +o.e || 2];
  else if (o.type === 'jardim') [w, d] = o.tipo === 'pet' ? [14, 16] : [o.L, 20];
  else if (ficaNaAgua(o)) { const m = medidasNaAgua(ctx, o); return [m.w, m.d]; }
  else if (o.type === 'bomba') w = d = 10;
  else if (o.type === 'vaso') w = d = medidasDoVaso(o)[0];
  else if (o.type === 'churrasqueira') { const m = medirChurrasqueira(o); [w, d] = [m.L, m.W]; }
  else if (o.type === 'suspenso') w = d = +o.D || 25;
  else if (o.type === 'chuveiro') {
    if (o.forma === 'furado') { const f = furInfo(ctx, o), t = f.dm / 10 + 1; [w, d] = f.ax === 'x' ? [f.L, t] : [t, f.L]; }
    else w = d = +o.diam || 15;
  }
  else if (o.type === 'timer') { w = 8; d = 5; }
  else if (o.type === 'luz') { w = 20; d = 15; }
  else [w, d] = [o.L, o.W];
  return +o.rot === 90 || +o.rot === 270 ? [d, w] : [w, d];
}

export function height(ctx: Contexto, o: Peca): number { return height0(ctx, o) + rodH(o); }

export function height0(ctx: Contexto, o: Peca): number {
  const c = ctx.cfg;
  if (o.type === 'caixa') {
    const a = andaresDoCanteiro(ctx, o);
    return a.n ? a.tampos[a.n - 1] : (o.pes > 0 ? c.cs : 0) + o.H + (o.tampa ? c.tt : 0);
  }
  if (o.type === 'tambor' || o.type === 'caixad') return o.A;
  if (o.type === 'isopor' && flat(o)) return +o.e || 2;
  if (o.type === 'bomba') return 10;
  if (o.type === 'lajota') return medidasDaLajota(o).H;
  if (o.type === 'churrasqueira') return medirChurrasqueira(o).H;
  if (ficaNaAgua(o)) return medidasNaAgua(ctx, o).h;
  if (o.type === 'vaso') return medidasDoVaso(o)[1];
  if (o.type === 'luz') return 6;
  if (o.type === 'suspenso') return Math.round((+o.D || 25) * 0.8);
  if (o.type === 'chuveiro') return 4;
  if (o.type === 'timer') return 12;
  if (o.type === 'caixote' && o.ref) return (+o.H || 0) + c.tt;
  return o.H || 0;
}

export function box(ctx: Contexto, o: Peca): Caixa3D {
  const [w, d] = fp(ctx, o);
  return { x0: o.x, z0: o.z, w, d, cx: o.x + w / 2, cz: o.z + d / 2, y0: o.y, y1: o.y + height(ctx, o) };
}

export function shelvesY(ctx: Contexto, t: Peca): number[] {
  const n = Math.min(3, Math.max(0, Math.round(+t.nprat || 0))), lh = t.H - ctx.cfg.tt;
  return Array.from({ length: n }, (_, k) => 15 + k * (lh - 15) / n);
}

export function levels(ctx: Contexto, t: Peca): Nivel[] {
  const h = rodH(t);
  return levels0(ctx, t).map(l => ({ ...l, y: l.y + h }));
}

export function levels0(ctx: Contexto, t: Peca): Nivel[] {
  const c = ctx.cfg, T = c.tt, cs = c.cs;
  if (t.type === 'bancada') {
    const L: Nivel[] = shelvesY(ctx, t).map((y, k, a) => ({
      lab: a.length > 1 ? `prateleira ${k + 1}` : 'prateleira de baixo',
      em: a.length > 1 ? `na prateleira ${k + 1}` : 'na prateleira de baixo',
      y: y + cs / 2 + T,
    }));
    L.push({ lab: 'tampo', em: 'no tampo', y: t.H });
    return L;
  }
  if (t.type === 'estante') {
    const n = Math.max(1, Math.round(t.andares)), H = t.H;
    return Array.from({ length: n }, (_, k) => ({
      lab: 'andar ' + (k + 1), em: 'no andar ' + (k + 1),
      y: (n === 1 ? H - T / 2 : 15 + k * (H - 15 - T / 2) / (n - 1)) + T / 2,
    }));
  }
  if (t.type === 'caixa') {
    const a = andaresDoCanteiro(ctx, t);
    if (a.n) return [
      { lab: 'terra do canteiro', em: 'na terra do canteiro', y: a.borda },
      ...a.tampos.map((y, k) => ({ lab: 'andar ' + (k + 1), em: 'no andar ' + (k + 1), y })),
    ];
  }
  const cima = { lab: 'em cima', em: 'em cima', y: height0(ctx, t) };
  if (t.type === 'caixote' && t.boca !== 'baixo') return [{ lab: 'dentro do caixote', em: 'dentro do caixote', y: CAIXOTE.ripa }, cima];
  if (t.type === 'tanque') {
    // A faixa vem depois da borda, para as peças já apoiadas no tanque não mudarem de nível.
    const m = medidasDoTanque(t);
    if (m.faixa) return [cima, { lab: 'faixa entre os tanques', em: 'na faixa entre os tanques', y: m.ef }];
  }
  return [cima];
}

export const lvIdx = (ctx: Contexto, o: Peca, s: Peca): number => {
  const n = levels(ctx, s).length;
  const i = o.apoioN === undefined || o.apoioN === '' ? n - 1 : +o.apoioN;
  return Math.min(Math.max(0, i), n - 1);
};

const area = (a: Caixa3D, b: { x0: number; z0: number; w: number; d: number }): number =>
  Math.max(0, Math.min(a.x0 + a.w, b.x0 + b.w) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z0 + a.d, b.z0 + b.d) - Math.max(a.z0, b.z0));

/**
 * Peças que seguram `o` (Hortiva): a de baixo e, se for palete ou caixote, os outros com o topo na mesma altura que também
 * ficam embaixo dela. O projeto continua guardando um apoio só; os demais saem da posição. `parte` é a fração do peso.
 */
export function apoiosDe(ctx: Contexto, o: Peca): Array<{ peca: Peca; parte: number }> {
  const s = o.apoio ? porId(ctx, o.apoio) : undefined;
  if (!s || s === o) return [];
  const topo = (x: Peca): number => { const L = levels(ctx, x); return x.y + L[L.length - 1].y; };
  if (!EMPILHAVEIS.includes(s.type) || lvIdx(ctx, o, s) < levels(ctx, s).length - 1) return [{ peca: s, parte: 1 }];
  const A = box(ctx, o), y = topo(s);
  const juntos = ctx.objs.filter(x => x === s || (x !== o && EMPILHAVEIS.includes(x.type) && Math.abs(topo(x) - y) < 0.5)).map(x => ({ peca: x, a: area(A, box(ctx, x)) })).filter(x => x.a > 0 || x.peca === s);
  const total = juntos.reduce((t, x) => t + x.a, 0);
  return total ? juntos.filter(x => x.a > 0).map(x => ({ peca: x.peca, parte: x.a / total })) : [{ peca: s, parte: 1 }];
}

/** Retângulo do conjunto de paletes ou caixotes encostados em `s` (até 2 cm de vão), com o topo na mesma altura. */
export function conjuntoEncostado(ctx: Contexto, s: Peca, fora: ReadonlySet<string> = new Set()): { x0: number; z0: number; w: number; d: number } {
  const B = box(ctx, s);
  if (!EMPILHAVEIS.includes(s.type)) return B;
  const resto = ctx.objs.filter(x => x !== s && EMPILHAVEIS.includes(x.type) && !fora.has(x.id)).map(x => box(ctx, x)).filter(x => Math.abs(x.y1 - B.y1) < 0.5), dentro = [B];
  for (let i = 0; i < dentro.length; i++) for (let k = resto.length - 1; k >= 0; k--) {
    const r = resto[k];
    if (area(dentro[i], { x0: r.x0 - 2, z0: r.z0 - 2, w: r.w + 4, d: r.d + 4 }) > 0) { dentro.push(r); resto.splice(k, 1); }
  }
  const x0 = Math.min(...dentro.map(b => b.x0)), z0 = Math.min(...dentro.map(b => b.z0));
  return { x0, z0, w: Math.max(...dentro.map(b => b.x0 + b.w)) - x0, d: Math.max(...dentro.map(b => b.z0 + b.d)) - z0 };
}

/** Apoia a peça `o` no nível escolhido da peça de apoio (muta `o`). */
export function placeOn(ctx: Contexto, o: Peca): void {
  const s = porId(ctx, o.apoio);
  if (!s || s === o || s.apoio === o.id) { o.apoio = ''; return; }
  const L = levels(ctx, s), i = lvIdx(ctx, o, s);
  o.apoioN = i;
  o.y = s.y + L[i].y;
}


/** O que a peça recebe: as regras de encaixe, mais o que os andares de bancada do canteiro aguentam (Hortiva). */
export function oQueRecebe(ctx: Contexto, o: Peca): string[] {
  const base = ALLOW[o.type]?.recebe ?? [];
  if (o.type === 'tanque' && medidasDoTanque(o).faixa) return ['vaso', ...base];
  if (conterTerra(o)) return ['luz'];
  if (o.type !== 'caixa' || !andaresDoCanteiro(ctx, o).n) return base;
  return ['vaso', 'aquario', 'tambor', 'caixad', 'sementeira', 'luz', 'arco'];
}

/** Ao ganhar andares, o canteiro recebe os padrões das medidas que ainda não tem (muta `o`). */
export function completarAndares(o: Peca): void {
  if (o.type !== 'caixa' || !(+o.nband > 0)) return;
  o.nband = Math.min(MAX_ANDARES, Math.round(+o.nband));
  for (const [k, v] of Object.entries(ANDARES_PADRAO)) if (o[k] === undefined || o[k] === '') o[k] = v;
  if ((o.trava === undefined || o.trava === '') && o.nband >= 2) o.trava = true;
}

/** Ponto local (no giro da peça) para o mundo, como o grupo da cena gira: 90° leva (x, z) a (z, −x). */
export function localParaMundo(ctx: Contexto, h: Peca, lx: number, lz: number): [number, number] {
  const B = box(ctx, h), r = +h.rot;
  return r === 90 ? [B.cx + lz, B.cz - lx] : r === 270 ? [B.cx - lz, B.cz + lx] : [B.cx + lx, B.cz + lz];
}

/** Tanques e faixas de um bloco no mundo: centro e meia medida em x e z, já com o giro da peça. */
export function vaosDoBloco(ctx: Contexto, o: Peca): { tanques: VaoDoBloco[]; faixas: VaoDoBloco[] } {
  const m = medidasDoTanque(o), c = centrosDoBloco(m), girado = +o.rot === 90 || +o.rot === 270;
  const vao = (l: number, w: number) => (x: number): VaoDoBloco => {
    const [cx, cz] = localParaMundo(ctx, o, x, 0);
    return { cx, cz, mx: (girado ? w : l) / 2, mz: (girado ? l : w) / 2 };
  };
  return { tanques: c.tanques.map(vao(m.li, m.wi)), faixas: c.faixas.map(vao(m.faixa, m.W)) };
}

/** Água livre de um recipiente, em cm do cômodo: centro, meia-medida, o fundo e a altura da água. */
export interface Agua extends VaoDoBloco { fundo: number; agua: number }

/** Água da bacia: o retângulo que cabe na curva, um pouco acima do fundo. */
function listarAguaBacia(h: Peca, B: Caixa3D, base: number): Agua[] {
  const m = medirBacia(h), f = medirAbertura(m, m.cheio / 3) * Math.SQRT1_2 / 2, girada = +h.rot === 90 || +h.rot === 270;
  return m.cheio > 0 ? [{ cx: B.cx, cz: B.cz, mx: (girada ? m.W : m.L) * f, mz: (girada ? m.L : m.W) * f, fundo: base + PLASTICO.e, agua: m.cheio }] : [];
}

/** A água do aquário, ou de cada tanque do bloco de cimento. Quem não tem água à vista devolve lista vazia. */
export function aguasDe(ctx: Contexto, h: Peca | undefined): Agua[] {
  if (!h || !verificarAguaVista(h)) return [];
  const B = box(ctx, h), base = B.y0 + rodH(h);
  if (h.type === 'aquario') return [{ cx: B.cx, cz: B.cz, mx: B.w / 2 - 0.5, mz: B.d / 2 - 0.5, fundo: base + 0.5, agua: h.H * 0.85 }];
  if (h.type === 'bacia') return listarAguaBacia(h, B, base);
  const m = medidasDoTanque(h);
  return m.agua > 0 && m.li > 0 && m.wi > 0 ? vaosDoBloco(ctx, h).tanques.map(v => ({ ...v, fundo: base + m.ef, agua: m.agua })) : [];
}

/** Água em que a peça está (o tanque do bloco, quando há mais de um). */
export function aguaDaPeca(ctx: Contexto, o: Peca): Agua | undefined {
  const as = aguasDe(ctx, porId(ctx, o.em));
  return as[Math.min(as.length, Math.max(1, Math.round(+o.tq || 1))) - 1];
}

/** Altura da areia que há dentro de um recipiente. */
export const areiaDe = (ctx: Contexto, id: string): number =>
  ctx.objs.filter(x => x.type === 'areia' && x.em === id).reduce((s, x) => Math.max(s, alturaDaAreia(x)), 0);

export interface MedidasNaAgua { L: number; W: number; h: number; w: number; d: number; deitado: boolean }

/** Medidas de uma peça de dentro da água: `L` e `W` sem giro, `w` e `d` no piso já girada, `h` a altura. */
export function medidasNaAgua(ctx: Contexto, o: Peca): MedidasNaAgua {
  const as = aguasDe(ctx, porId(ctx, o.em)), v = aguaDaPeca(ctx, o), livre = v ? Math.max(1, v.agua - areiaDe(ctx, o.em)) : 30;
  const m = (L: number, W: number, h: number, deitado = false): MedidasNaAgua => {
    const g = o.type === 'tronco' || o.type === 'toca' ? (+o.giro || 0) * Math.PI / 180 : 0, s = Math.abs(Math.sin(g)), c = Math.abs(Math.cos(g));
    return { L, W, h, w: L * c + W * s, d: L * s + W * c, deitado };
  };
  if (cobreTudo(o)) {
    const h = o.type === 'areia' ? alturaDaAreia(o) : 0.6;
    if (!as.length) return m(20, 20, h);
    const lim = (k: 'cx' | 'cz', r: 'mx' | 'mz'): number => Math.max(...as.map(a => a[k] + a[r])) - Math.min(...as.map(a => a[k] - a[r]));
    return m(lim('cx', 'mx'), lim('cz', 'mz'), h);
  }
  if (o.type === 'plantagua') {
    const e = especieDe(o), l = e.larg * Math.sqrt(mudasDe(o));
    return m(v ? Math.min(l, 2 * v.mx) : l, v ? Math.min(l, 2 * v.mz) : l, Math.min(livre, Math.max(2, +o.alt || e.alt)));
  }
  if (o.type === 'aquecedor') {
    // Sem altura para ficar em pé coberto de água, o aquecedor vai deitado.
    const c = comprimentoDoAquecedor(o), deitado = c + 3 > livre;
    return deitado ? m(c, 3, 3, true) : m(3, 3, c);
  }
  if (o.type === 'sifao') return m(5, 5, Math.max(8, Math.min(28, livre - 2)));
  if (o.type === 'esponja') return m(10, 10, Math.max(8, Math.min(24, livre - 1)));
  const L = Math.max(5, +o.L || (o.type === 'tronco' ? 25 : 15)), t = tocaDe(o);
  return o.type === 'tronco' ? m(L, Math.max(6, L * 0.4), L * 0.5) : m(L, L * t.w, L * t.h);
}

export interface VaoDoBloco { cx: number; cz: number; mx: number; mz: number }

/** O ponto (com a folga dada para os lados) cabe em algum dos vãos? */
export const dentroDeUmVao = (vaos: VaoDoBloco[], x: number, z: number, fx = 0, fz = 0): boolean =>
  vaos.some(v => Math.abs(x - v.cx) + fx <= v.mx + 0.1 && Math.abs(z - v.cz) + fz <= v.mz + 0.1);

/**
 * Arco preso num canteiro com andares (Hortiva): `base` é a altura de onde ele sai, no grupo da peça
 * hospedeira (já com os rodízios); `fora` diz se há andar acima e o arco passa por fora das estacas;
 * `a` é a altura do arco, que por fora sobe até 15 cm acima do último andar. Sem andares, o arco é o do protótipo.
 */
export function arcoNoCanteiro(ctx: Contexto, o: Peca, h: Peca): { base: number; a: number; fora: boolean; nivel: number } {
  const a0 = Math.max(20, +o.alt || 0), an = andaresDoCanteiro(ctx, h);
  if (!an.n) return { base: height(ctx, h), a: a0, fora: false, nivel: 0 };
  const v = o.nivel === undefined || o.nivel === '' ? an.n : Math.min(an.n, Math.max(0, Math.round(+o.nivel)));
  const base = (v === 0 ? an.borda : an.tampos[v - 1]) + rodH(h), topo = an.tampos[an.n - 1] + rodH(h), fora = v < an.n;
  return { base, a: fora ? Math.max(a0, topo - base + 15) : a0, fora, nivel: v };
}

/** Afastamento da luz embaixo do andar a partir do centro do canteiro, no comprimento: padrão 1/4 do comprimento, sempre dentro dele. */
export function afastamentoDaLuz(o: Peca, h: Peca): number {
  const lim = Math.max(0, h.L / 2 - 10), v = o.afast === undefined || o.afast === '' ? h.L / 4 : +o.afast || 0;
  return Math.min(Math.max(-lim, v), lim);
}

/**
 * Andar do canteiro que o chuveiro (ou o cano com furos) molha (Hortiva): 0 é a terra do canteiro, embaixo do andar 1.
 * Padrão: a terra. Devolve null quando o destino do cano não é um canteiro com andares (vale o topo da peça, como no protótipo).
 */
export function nivelDoChuveiro(ctx: Contexto, sh: Peca, destino: Peca | undefined): { k: number; an: Andares } | null {
  if (!destino || destino.type !== 'caixa') return null;
  const an = andaresDoCanteiro(ctx, destino);
  if (!an.n) return null;
  const v = sh.nivel === undefined || sh.nivel === '' ? 0 : Math.round(+sh.nivel || 0);
  return { k: Math.min(an.n, Math.max(0, v)), an };
}
