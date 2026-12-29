import { FURO, FUNC, RODS, WOOD } from './constantes';
import { aguasDe, box, medidasNaAgua, andaresDoCanteiro, arcoNoCanteiro, flat, furInfo, height, medidasDoVaso, porId, RIPA, rodH, shelvesY, temRipas } from './geometria';
import { cobreTudo, ficaNaAgua } from './aquario';
import { partesDaLajota } from './tijolos';
import { desenharChurrasqueira } from './churrasqueira';
import { partesDaBase, partesDaMesa } from './bases';
import { medidasDaSementeira, partesDaJardineira, temAguaLivre } from './sementeira';
import { centrosDoBloco, litrosUteis, medidasDoTanque, pesoDoTanqueVazio } from './tanque';
import { arranjoDosPes, paresDePes, perfilDosPes, PES, temPes } from './pes';
import { desenharBacia } from './bacia';
import type { Contexto, Parte, Peca, Ponto } from './tipos';

/** Duas ripas deitadas na borda do tanque. Até 70 cm, vão ao longo da jardineira, uma de cada lado; em tanque mais comprido, atravessam embaixo dela. */
function partesDasRipas(ctx: Contexto, o: Peca, P: (p: Parte) => void): void {
  const t = porId(ctx, o.apoio), A = box(ctx, o), T = t ? box(ctx, t) : A, girada = +o.rot === 90 || +o.rot === 270, { l, h } = RIPA;
  const ao = girada ? T.d : T.w, lado = girada ? T.w : T.d, dx = girada ? -(T.cz - A.cz) : T.cx - A.cx, dz = girada ? T.cx - A.cx : T.cz - A.cz, afasta = Math.max(l / 2, +o.W * 0.31 - l / 2);
  for (const s of [-1, 1]) P(ao <= 70
    ? { k: 'caibro', name: 'Ripa de apoio', len: ao, wid: l, sec: [l, h], size: [ao, h, l], pos: [dx, h / 2, s * afasta] }
    : { k: 'caibro', name: 'Ripa de apoio', len: lado, wid: l, sec: [l, h], size: [l, h, lado], pos: [s * +o.L * 0.3, h / 2, dz] });
}

/** Peças físicas (tábuas, caibros, visuais) que compõem uma peça do projeto. */
export function parts(ctx: Contexto, o: Peca): Parte[] {
  const c = ctx.cfg, T = c.tt, Wb = c.tw, cs = c.cs, P: Parte[] = [];
  const tab = (name: string, len: number, wid: number, size: number[], pos: Ponto) => P.push({ k: 'tabua', name, len, wid, size, pos });
  const cai = (name: string, len: number, size: number[], pos: Ponto) => P.push({ k: 'caibro', name, len, wid: cs, size, pos });
  /** Madeira de seção própria (estacas): cortada de barras do comprimento do caibro, separada por seção. */
  const est = (name: string, len: number, a: number, b: number, pos: Ponto) =>
    P.push(a === cs && b === cs ? { k: 'caibro', name, len, wid: cs, size: [a, len, b], pos } : { k: 'caibro', name, len, wid: a, sec: [a, b], size: [a, len, b], pos });
  const vis = (k: string, size: number[], pos: Ponto, extra?: Record<string, unknown>) => P.push({ k, size, pos, ...extra });
  const boards = (name: string, L: number, W: number, y: number) => {
    const n = Math.ceil(W / Wb - 1e-9);
    for (let i = 0; i < n; i++) { const w = Math.min(Wb, W - i * Wb); tab(name, L, w, [L, T, w], [0, y, -W / 2 + i * Wb + w / 2]); }
  };
  if (o.type === 'caixa') {
    const L = o.L, W = o.W, H = o.H, np = Math.max(0, Math.round(o.pes)), yb = np > 0 ? cs : 0;
    for (let i = 0; i < np; i++) { const x = np === 1 ? 0 : -L / 2 + cs / 2 + i * (L - cs) / (np - 1); cai('Caibro por baixo', W, [cs, cs, W], [x, cs / 2, 0]); }
    if (o.fundo) boards('Fundo', L, W, yb + T / 2);
    const b0 = yb + (o.fundo ? T : 0), hw = Math.max(0, H - (o.fundo ? T : 0)), rows = Math.ceil(hw / Wb - 1e-9);
    for (let r = 0; r < rows; r++) {
      const w = Math.min(Wb, hw - r * Wb), y = b0 + r * Wb + w / 2;
      for (const s of [-1, 1]) tab('Lateral comprida', L, w, [L, w, T], [0, y, s * (W / 2 - T / 2)]);
      for (const s of [-1, 1]) tab('Lateral curta', W - 2 * T, w, [T, w, W - 2 * T], [s * (L / 2 - T / 2), y, 0]);
    }
    const an = andaresDoCanteiro(ctx, o);
    if (o.cantos && hw > 0 && !an.n) for (const sx of [-1, 1]) for (const sz of [-1, 1]) tab('Sarrafo de canto', hw, 5, [T, hw, 5], [sx * (L / 2 - 1.5 * T), b0 + hw / 2, sz * (W / 2 - T - 2.5)]);
    if (hw > 0) vis('terra', [L - 2 * T, hw * 0.85, W - 2 * T], [0, b0 + hw * 0.425, 0]);
    if (an.n) {
      // Andares de bancada (Hortiva): estacas nos cantos, por dentro das laterais, em pé sobre os caibros de baixo.
      const topo = an.tampos[an.n - 1] - T, len = topo - yb, xe = L / 2 - T - an.esa / 2, ze = W / 2 - T - an.esb / 2;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) est('Estaca', len, an.esa, an.esb, [sx * xe, yb + len / 2, sz * ze]);
      const zm = W / 2 - T - an.meb / 2;
      if (an.meio) for (const sz of [-1, 1]) est('Estaca do meio', len, an.mea, an.meb, [0, yb + len / 2, sz * zm]);
      an.tampos.forEach((y, k) => {
        const yt = y - T - cs / 2, lx = Math.max(0, L - 2 * T - 2 * an.esa), lz = Math.max(0, W - 2 * T - 2 * an.esb);
        for (const s of [-1, 1]) cai(`Travessa do andar ${k + 1}`, lx, [lx, cs, cs], [0, yt, s * ze]);
        for (const s of [-1, 1]) cai(`Travessa do andar ${k + 1}`, lz, [cs, cs, lz], [s * xe, yt, 0]);
        if (an.meio) { const lm = Math.max(0, W - 2 * T - 2 * an.meb); cai(`Travessa do meio do andar ${k + 1}`, lm, [cs, cs, lm], [0, yt, 0]); }
        boards(`Tampo do andar ${k + 1}`, L, W, y - T / 2);
        if (an.furo) {
          // Furo de drenagem e duas pingadeiras embaixo do tampo, para a água pingar antes de correr até a luz.
          vis('furo', [FURO.d, T + 0.2, FURO.d], [an.xFuro, y - T / 2, 0]);
          const lp = FURO.d + 2 * FURO.sobra;
          for (const s of [-1, 1]) est(`Pingadeira do andar ${k + 1}`, lp, FURO.ping, FURO.ping, [an.xFuro + s * (FURO.d / 2 + 3), y - T - FURO.ping / 2, 0]);
        }
      });
      if (an.trava) {
        // Travamento em X no fundo, preso por trás das estacas, da borda do canteiro até o quadro do último andar.
        const dx = 2 * xe, dy = Math.max(0, topo - cs - an.borda), lt = Math.hypot(dx, dy), rz = Math.atan2(dy, dx), zt = -(W / 2 - T + cs / 2);
        for (const s of [-1, 1]) P.push({ k: 'caibro', name: 'Travamento em X', len: lt, wid: cs, size: [lt, cs, cs], pos: [0, an.borda + dy / 2, zt], rz: s * rz });
      }
      hinges(o, P, L, an.tampos[an.n - 1], W, T);
    } else {
      if (o.tampa) boards('Tampa', L, W, yb + H + T / 2);
      hinges(o, P, L, yb + H + (o.tampa ? T : 0), W, T);
    }
  }
  if (o.type === 'bancada') {
    const L = o.L, W = o.W, H = o.H, lh = H - T;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cai('Pé', lh, [cs, lh, cs], [sx * (L / 2 - cs / 2), lh / 2, sz * (W / 2 - cs / 2)]);
    const trav = (y: number) => {
      for (const s of [-1, 1]) cai('Travessa', L - 2 * cs, [L - 2 * cs, cs, cs], [0, y, s * (W / 2 - cs / 2)]);
      for (const s of [-1, 1]) cai('Travessa', W - 2 * cs, [cs, cs, W - 2 * cs], [s * (L / 2 - cs / 2), y, 0]);
    };
    trav(lh - cs / 2); boards('Tampo', L, W, H - T / 2);
    shelvesY(ctx, o).forEach((y, k) => { trav(y); boards('Prateleira ' + (k + 1), L - 2 * cs, W, y + cs / 2 + T / 2); });
    hinges(o, P, L, H, W, T);
  }
  if (o.type === 'estante') {
    const L = o.L, W = o.W, H = o.H, n = Math.max(1, Math.round(o.andares));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cai('Pé', H, [cs, H, cs], [sx * (L / 2 - cs / 2), H / 2, sz * (W / 2 - cs / 2)]);
    for (let k = 0; k < n; k++) {
      const y = n === 1 ? H - T / 2 : 15 + k * (H - 15 - T / 2) / (n - 1);
      for (const s of [-1, 1]) cai('Apoio do andar', W - 2 * cs, [cs, cs, W - 2 * cs], [s * (L / 2 - cs / 2), y - T / 2 - cs / 2, 0]);
      boards('Andar ' + (k + 1), L, W, y);
    }
    hinges(o, P, L, H, W, T);
  }
  if (o.type === 'arco') {
    const h = porId(ctx, o.host);
    if (h && WOOD.slice(0, 2).includes(h.type)) {
      const ac = arcoNoCanteiro(ctx, o, h), top = ac.base, along = o.dir === 'larg', a = ac.a;
      // Por fora (há andar acima): os postes ficam do lado de fora do canteiro.
      const span = (along ? h.W : h.L) + (ac.fora ? 2 * cs : 0);
      const pt = (u: number, y: number): Ponto => along ? [0, y, u] : [u, y, 0];
      if (o.mat === 'ferro') {
        const len = 2 * a * 0.7 + Math.PI * Math.sqrt(((span / 2) ** 2 + (a * 0.3) ** 2) / 2);
        P.push({ k: 'ferro', name: 'Arco de ferro', len, curve: [pt(-span / 2, top), pt(-span / 2, top + a * 0.7), pt(0, top + a), pt(span / 2, top + a * 0.7), pt(span / 2, top)] });
      } else {
        for (const s of [-1, 1]) cai('Poste do arco', a, [cs, a, cs], pt(s * (span / 2 - cs / 2), top + a / 2));
        cai('Travessa do arco', span, along ? [cs, cs, span] : [span, cs, cs], pt(0, top + a - cs / 2));
      }
      const nf = Math.max(1, Math.floor(span / 20));
      P.push({ k: 'fio', name: 'Barbante', len: nf * a, lines: Array.from({ length: nf }, (_, i) => { const u = -span / 2 + (i + 0.5) * span / nf; return [pt(u, top + (o.mat === 'ferro' ? a * 0.6 : a - cs)), pt(u, top)]; }) });
    }
  }
  if (o.type === 'tambor') vis('tambor', [o.D, o.A, o.D], [0, o.A / 2, 0], { col: (FUNC[o.func] || FUNC['agua'])[1] });
  if (o.type === 'caixad') vis('caixad', [o.D, o.A, o.D], [0, o.A / 2, 0]);
  if (o.type === 'vaso') {
    const [D, A] = medidasDoVaso(o);
    vis('vaso', [D, A, D], [0, A / 2, 0], { formato: o.formato, mat: o.mat });
    vis('terra', [D * 0.86, 1, D * 0.86], [0, A * 0.85, 0], { formato: o.formato });
  }
  if (o.type === 'aquario') { vis('vidro', [o.L, o.H, o.W], [0, o.H / 2, 0]); vis('agua', [o.L - 1, o.H * 0.85, o.W - 1], [0, o.H * 0.425 + 0.5, 0]); }
  if (o.type === 'tanque') {
    const m = medidasDoTanque(o), massa = { massa: o.massa }, { tanques, faixas } = centrosDoBloco(m), y = m.ef + m.hi / 2;
    vis('concreto', [m.L, m.ef, m.W], [0, m.ef / 2, 0], massa);
    // Frente e fundo: inteiros quando os tanques dividem a parede, ou um par por tanque quando há faixa.
    for (const [x, len] of m.faixa ? tanques.map(t => [t, m.lt]) : [[0, m.L]])
      for (const s of [-1, 1]) vis('concreto', [len, m.hi, m.e], [x, y, s * (m.W / 2 - m.e / 2)], massa);
    // Pontas e divisórias; sem faixa, a parede do meio é uma só.
    tanques.forEach((t, i) => {
      for (const s of m.faixa || i === 0 ? [-1, 1] : [1]) vis('concreto', [m.e, m.hi, m.wi], [t + s * (m.li / 2 + m.e / 2), y, 0], massa);
    });
    if (m.mureta > 0) for (const x of faixas) for (const s of [-1, 1]) vis('concreto', [m.faixa, m.mureta, m.e], [x, m.ef + m.mureta / 2, s * (m.W / 2 - m.e / 2)], massa);
    if (m.agua > 0 && m.li > 0 && m.wi > 0) for (const t of tanques) vis('agua', [m.li, m.agua, m.wi], [t, m.ef + m.agua / 2, 0]);
  }
  if (o.type === 'sementeira' && o.forma === 'jardineira') partesDaJardineira(o, vis);
  else if (o.type === 'sementeira') {
    const m = medidasDaSementeira(o), e = 0.6, li = Math.max(0.1, m.L - 2 * e), wi = Math.max(0.1, m.W - 2 * e), h = Math.min(m.camada, m.H - e);
    vis('bandeja', [m.L, e, m.W], [0, e / 2, 0]);
    for (const s of [-1, 1]) vis('bandeja', [m.L, m.H - e, e], [0, e + (m.H - e) / 2, s * (m.W / 2 - e / 2)]);
    for (const s of [-1, 1]) vis('bandeja', [e, m.H - e, wi], [s * (m.L / 2 - e / 2), e + (m.H - e) / 2, 0]);
    if (h > 0) vis(temAguaLivre(o) ? 'agua' : 'recheio', [li - 0.2, h, wi - 0.2], [0, e + h / 2, 0], { recheio: o.recheio });
  }
  if (o.type === 'mesa') partesDaMesa(ctx, o, p => P.push(p));
  if (o.type === 'palete' || o.type === 'caixote' || o.type === 'tampo') partesDaBase(ctx, o, p => P.push(p));
  if (o.type === 'lajota') partesDaLajota(o, p => P.push(p));
  if (o.type === 'churrasqueira') desenharChurrasqueira(o, p => P.push(p));
  if (o.type === 'bacia') desenharBacia(o, vis);
  if (o.type === 'bomba') vis('bomba', [10, 10, 8], [0, 5, 0]);
  if (ficaNaAgua(o)) {
    const m = medidasNaAgua(ctx, o), k = cobreTudo(o) && o.type === 'plantagua' ? 'lemna' : o.type, B = box(ctx, o);
    // A areia e a lemna têm uma parte em cada tanque do bloco.
    if (cobreTudo(o)) for (const a of aguasDe(ctx, porId(ctx, o.em))) vis(k, [2 * a.mx - 0.2, m.h, 2 * a.mz - 0.2], [a.cx - B.cx, m.h / 2, a.cz - B.cz]);
    else vis(k, [m.L, m.h, m.W], [0, m.h / 2, 0]);
  }
  if (o.type === 'janela') {
    const L = Math.max(20, +o.L || 120), H = Math.max(20, +o.H || 100), f = 5, out = o.parede === 'dir' ? 1 : -1;
    vis('jmold', [L, f, 6], [0, f / 2, 0]); vis('jmold', [L, f, 6], [0, H - f / 2, 0]); vis('jmold', [f, H - 2 * f, 6], [-L / 2 + f / 2, H / 2, 0]); vis('jmold', [f, H - 2 * f, 6], [L / 2 - f / 2, H / 2, 0]);
    const gw = L - 2 * f, gh = H - 2 * f;
    if (o.tipo === 'correr') { vis('vidro', [gw / 2 + 2, gh, 0.6], [-gw / 4, H / 2, -1]); vis('vidro', [gw / 2 + 2, gh, 0.6], [gw / 4, H / 2, 1]); vis('jmold', [3, gh, 2], [-1.5, H / 2, -1]); vis('jmold', [3, gh, 2], [1.5, H / 2, 1]); }
    else if (o.tipo === 'basculante') { vis('vidro', [gw, gh, 0.6], [0, H / 2, 0]); for (let i = 1; i < 3; i++) vis('jmold', [gw, 2.5, 3], [0, f + gh * i / 3, 0]); }
    else if (o.tipo === 'maximar') { vis('vidro', [gw, gh, 0.6], [0, H / 2, 0]); vis('jmold', [gw, 3, 3], [0, f + gh * 0.62, 0]); }
    else vis('vidro', [gw, gh, 0.6], [0, H / 2, 0]);
    if (o.grade === 'sim') {
      const n = Math.max(2, Math.round(gw / 12));
      for (let i = 1; i < n; i++) vis('grade', [1.2, H, 1.2], [-gw / 2 + gw * i / n, H / 2, out * 5]);
      vis('grade', [L, 2.5, 1.2], [0, 8, out * 5]); vis('grade', [L, 2.5, 1.2], [0, H - 8, out * 5]);
    }
  }
  if (o.type === 'suspenso') { const D = +o.D || 25, H = height(ctx, o); vis('suspenso', [D, H, D], [0, H / 2, 0]); }
  if (o.type === 'chuveiro') {
    if (o.forma === 'furado') { const f = furInfo(ctx, o); vis('furado', [f.L, f.dm / 10, 0], [0, 2, 0], { ax: f.ax }); }
    else vis('chuveiro', [+o.diam || 15, 4, +o.diam || 15], [0, 2, 0]);
  }
  if (o.type === 'timer') vis('timer', [8, 12, 5], [0, 6, 2.5]);
  if (o.type === 'luz') vis('luz', [20, 5, 15], [0, 3, 0]);
  if (o.type === 'isopor') {
    const e = +o.e || 2, pw = c.ipw || 100, ph = c.iph || 50, fl = flat(o);
    for (let i = 0; i * pw < o.L - 1e-6; i++) for (let j = 0; j * ph < o.H - 1e-6; j++) {
      const w = Math.min(pw, o.L - i * pw), h = Math.min(ph, o.H - j * ph);
      P.push({ k: 'isopor', name: 'Placa de isopor', w, h, size: fl ? [w, e, h] : [w, h, e], pos: fl ? [-o.L / 2 + i * pw + w / 2, e / 2, -o.H / 2 + j * ph + h / 2] : [-o.L / 2 + i * pw + w / 2, j * ph + h / 2, 0] });
    }
  }
  if (o.type === 'jardim') {
    const n = Math.max(1, Math.round(o.n));
    if (o.tipo === 'pet') {
      cai('Sarrafo do jardim', o.H, [cs, o.H, cs], [0, o.H / 2, -8 + cs / 2]);
      for (let i = 0; i < n; i++) vis('pet', [10, 18, 10], [0, o.H - (i + 0.5) * o.H / n, 3]);
    } else if (o.tipo === 'pvc') {
      for (const sx of [-1, 1]) vis('ripa', [4, o.H, 3], [sx * (o.L / 2 - 6), o.H / 2, -10 + 1.5]);
      for (let i = 0; i < n; i++) {
        const y = o.H - (i + 0.5) * o.H / n; vis('pvcj', [o.L, 10, 10], [0, y, -10 + 3 + 5]);
        const k = Math.max(1, Math.floor(o.L / 15));
        for (let j = 0; j < k; j++) vis('planta', [9, 7, 9], [-o.L / 2 + (j + 0.5) * o.L / k, y + 6, -10 + 8]);
      }
    } else {
      const pitch = 3.9, ns = Math.max(1, Math.floor(o.H / pitch));
      for (const sx of [-1, 1]) vis('ripa', [3, o.H, 2], [sx * (o.L / 2 - 4), o.H / 2, -10 + 1]);
      for (let i = 0; i < ns; i++) vis('ripa', [o.L, 2.7, 1.5], [0, o.H - (i + 0.5) * o.H / ns, -10 + 2.75]);
      if (o.tipo === 'ripasc') {
        const col = Math.max(1, Math.round(o.col)), cw = Math.min(25, o.L / col - 3);
        for (let i = 0; i < n; i++) for (let j = 0; j < col; j++) {
          const x = -o.L / 2 + (j + 0.5) * o.L / col, y = o.H - (i + 0.5) * o.H / n - 5;
          vis('cachep', [cw, 10, 10], [x, y, -10 + 3.5 + 5]); vis('terra', [cw - 2, 1, 8], [x, y + 4.6, -10 + 3.5 + 5]); vis('planta', [cw * 0.8, 9, 8], [x, y + 9, -10 + 8.5]);
        }
      }
    }
  }
  {
    const rh = rodH(o);
    if (rh) {
      P.forEach(p => {
        if (p.pos) p.pos = [p.pos[0], p.pos[1] + rh, p.pos[2]];
        if (p.curve) p.curve = p.curve.map(q => [q[0], q[1] + rh, q[2]]);
        if (p.lines) p.lines = p.lines.map(l => l.map(q => [q[0], q[1] + rh, q[2]]));
      });
      if (temPes(o)) { P.push(...partesDosPes(ctx, o, rh)); return P; }
      if (temRipas(o)) { partesDasRipas(ctx, o, p => P.push(p)); return P; }
      const r = RODS[o.rod];
      const [Lx, Wz] = o.type === 'tambor' || o.type === 'caixad' ? [o.D, o.D] : o.type === 'jardim' ? [o.L, 20] : [o.L, o.W];
      if (r.base) {
        vis('tartbase', [o.D + 8, 3, o.D + 8], [0, rh - 1.5, 0]);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          vis('rodap', [3, rh - 3 - r.d, 3], [a * o.D * 0.35, r.d + (rh - 3 - r.d) / 2, b * o.D * 0.35]);
          vis('roda', [r.d, r.d, 2.5], [a * o.D * 0.35, r.d / 2, b * o.D * 0.35], { col: r.col });
        }
      } else {
        const n = Math.max(4, +o.nrod || 4), cols = n / 2, inset = Math.min(5, Lx / 4);
        for (let i = 0; i < cols; i++) for (const sz of [-1, 1]) {
          const x = -Lx / 2 + inset + (Lx - 2 * inset) * (cols === 1 ? 0.5 : i / (cols - 1)), z = sz * (Wz / 2 - Math.min(5, Wz / 4));
          vis('rodap', [5, rh - r.d, 5], [x, r.d + (rh - r.d) / 2, z]); vis('roda', [r.d, r.d, 2.5], [x, r.d / 2, z], { col: r.col });
        }
      }
    }
  }
  return P;
}

/** Peso da peça cheia, sem a base: é o que define quantos pés ela pede. */
export const cargaNosPes = (o: Peca): number => o.type === 'tanque' ? litrosUteis(o) + pesoDoTanqueVazio(o) : (+o.vol || o.L * o.W * o.H / 1000) * 1.3;

/** Base com pés: duas vigas no comprimento, travessas que recebem o fundo, os pés e o travamento de baixo. */
function partesDosPes(ctx: Contexto, o: Peca, h: number): Parte[] {
  const { a, material } = perfilDosPes(o), an = arranjoDosPes(o, paresDePes(o, cargaNosPes(o))), L = +o.L, W = +o.W, P: Parte[] = [];
  const barra = (name: string, len: number, size: number[], pos: Ponto): void => {
    if (len > 0) P.push(material === 'ferro' ? { k: 'metalon', name, len, sec: [a, a], size, pos } : { k: 'caibro', name, len, wid: a, ...(a === ctx.cfg.cs ? {} : { sec: [a, a] }), size, pos });
  };
  const zs = [-(W - a) / 2, (W - a) / 2], dentro = W - 2 * a;
  for (const z of zs) barra('Viga da base', L, [L, a, a], [0, h - a / 2, z]);
  for (const x of an.travessas) barra('Travessa da base', dentro, [a, a, dentro], [x, h - a / 2, 0]);
  for (const x of an.xs) for (const z of zs) barra('Pé da base', h - a, [a, h - a, a], [x, (h - a) / 2, z]);
  if (an.trava) {
    for (const x of an.xs) barra('Travamento da base', dentro, [a, a, dentro], [x, PES.trava, 0]);
    for (let i = 1; i < an.xs.length; i++) for (const z of zs) barra('Travamento da base', an.vao - a, [an.vao - a, a, a], [(an.xs[i - 1] + an.xs[i]) / 2, PES.trava, z]);
  }
  return P;
}

export function hinges(o: Peca, P: Parte[], L: number, top: number, W: number, T: number): void {
  if (!o.dob) return;
  const q = Math.max(0, Math.round(o.hq || 0));
  if (!q) return;
  const out = o.hl !== 'dentro';
  for (let i = 0; i < q; i++) {
    const f = (i + 1) / (q + 1);
    if (o.hb === 'tampa') P.push({ k: 'metal', name: 'Dobradiça', size: [7, 6, 0.5], pos: [-L / 2 + f * L, top - 3, out ? -W / 2 - 0.3 : -W / 2 + T + 0.3] });
    else { const s = o.hb === 'dir' ? 1 : -1; P.push({ k: 'metal', name: 'Dobradiça', size: [6, 7, 0.5], pos: [s * (L / 2 - 3), f * top, out ? W / 2 + 0.3 : W / 2 - T - 0.3] }); }
  }
}
