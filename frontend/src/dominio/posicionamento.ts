import { cobreTudo, ficaNaAgua } from './aquario';
import { aguaDaPeca, aguasDe, areiaDe, afastamentoDaLuz, andaresDoCanteiro, box, fp, height, jw, localParaMundo, porId, rodH, vaosDoBloco } from './geometria';
import { route } from './canos';
import { medidasDoTanque } from './tanque';
import type { Contexto, Peca } from './tipos';

/** Resolve a posição das peças presas a parede, teto, cano, recipiente ou outra peça (muta `o`). */
export function place(ctx: Contexto, o: Peca): void {
  const c = ctx.cfg;
  if (o.type === 'isopor') {
    const e = +o.e || 2;
    if (!o.parede) { o.parede = +o.rot === 90 ? 'esq' : 'fundo'; o.pos = o.parede === 'esq' ? o.z : o.x; o.pos2 = 0; }
    o.pos = Math.max(0, +o.pos || 0); o.pos2 = Math.max(0, +o.pos2 || 0);
    const p = o.parede;
    if (p === 'fundo') { o.rot = 0; o.x = o.pos; o.z = 0; }
    else if (p === 'esq' || p === 'dir') { o.rot = 90; o.z = o.pos; o.x = p === 'esq' ? 0 : c.rw - e; }
    else { o.rot = 0; o.x = o.pos; o.z = o.pos2; o.y = p === 'teto' ? c.rh - e : 0; }
  }
  if (o.type === 'chuveiro' || o.type === 'timer') {
    o.rot = 0;
    const pp = porId(ctx, o.cano), rt = pp && route(ctx, pp);
    if (rt) {
      if (o.type === 'chuveiro') { const [w, d] = fp(ctx, o), [x, y, z] = rt.ends.b; o.x = x - w / 2; o.z = z - d / 2; o.y = y - 4; }
      else { const a = porId(ctx, pp!.de), A = box(ctx, a!); o.x = Math.min(Math.max(0, A.cx - 4), c.rw - 8); o.z = 0; o.y = Math.min(130, c.rh - 20); }
    }
  }
  if (jw(o)) {
    if (!o.parede) { o.parede = 'fundo'; o.pos = o.x; }
    o.apoio = '';
    const wl = o.parede === 'fundo' ? c.rw : c.rd, p = Math.min(Math.max(0, +o.pos || 0), Math.max(0, wl - o.L));
    o.pos = p; o.y = Math.min(Math.max(0, +o.y || 0), Math.max(0, c.rh - o.H));
    if (o.parede === 'esq') { o.rot = 90; o.x = 0; o.z = p; }
    else if (o.parede === 'dir') { o.rot = 270; o.x = c.rw - 20; o.z = p; }
    else { o.rot = 0; o.x = p; o.z = 0; }
  }
  if (o.type === 'janela') {
    const L = Math.max(20, +o.L || 120), H = Math.max(20, +o.H || 100), wl = o.parede === 'fundo' ? c.rw : c.rd, p = Math.min(Math.max(0, +o.pos || 0), Math.max(0, wl - L));
    o.W = 6; o.y = Math.min(Math.max(0, +o.y || 0), Math.max(0, c.rh - H));
    if (o.parede === 'esq') { o.rot = 90; o.x = 0; o.z = p; }
    else if (o.parede === 'dir') { o.rot = 90; o.x = c.rw - 6; o.z = p; }
    else { o.rot = 0; o.x = p; o.z = 0; }
  }
  if (o.type === 'suspenso') {
    o.rot = 0;
    const D = +o.D || 25, H = height(ctx, o);
    if (o.fix === 'parede') {
      const p = Math.max(0, +o.pos || 0);
      if (o.parede === 'esq') { o.x = 3; o.z = p; } else if (o.parede === 'dir') { o.x = c.rw - D - 3; o.z = p; } else { o.x = p; o.z = 3; }
      o.y = Math.max(0, +o.y || 0);
    } else o.y = c.rh - Math.max(5, +o.corda || 0) - H;
  }
  if (o.type === 'bomba') {
    const h = porId(ctx, o.em);
    o.rot = 0;
    if (h) { const B = box(ctx, h); o.x = B.cx - 5; o.z = B.cz - 5; o.y = h.y + 1 + rodH(h);
      // Bloco com vários tanques (Hortiva): a bomba fica no primeiro deles, e não na divisória ou na faixa.
      if (h.type === 'tanque' && medidasDoTanque(h).n > 1) { const v = vaosDoBloco(ctx, h).tanques[0]; o.x = v.cx - 5; o.z = v.cz - 5; } }
  }
  if (ficaNaAgua(o)) {
    const v = aguaDaPeca(ctx, o), [w, d] = fp(ctx, o);
    o.rot = 0;
    if (!v) return;
    if (cobreTudo(o)) {
      const as = aguasDe(ctx, porId(ctx, o.em));
      o.x = Math.min(...as.map(a => a.cx - a.mx)); o.z = Math.min(...as.map(a => a.cz - a.mz));
      o.y = o.type === 'areia' ? v.fundo : v.fundo + v.agua - 0.3;
      return;
    }
    const em = (c: number, m: number, t: number, p: any): number => t >= 2 * m ? c - t / 2 : c - m + (2 * m - t) * Math.min(100, Math.max(0, +p || 0)) / 100;
    o.x = em(v.cx, v.mx, w, o.px); o.z = em(v.cz, v.mz, d, o.pz);
    o.y = v.fundo + areiaDe(ctx, o.em) + (o.type === 'aquecedor' || o.type === 'sifao' ? 1.5 : 0);
    return;
  }
  if (o.type === 'luz') {
    o.rot = 0;
    const h = porId(ctx, o.sobre), an = h && andaresDoCanteiro(ctx, h);
    if (h && an && an.n && (o.fix === 'andar' || o.fix === 'estaca')) {
      // Luz presa no canteiro com andares (Hortiva): embaixo de um tampo, afastada do centro, ou numa estaca.
      const T = c.tt, base = h.y + rodH(h);
      if (o.fix === 'andar') {
        const k = Math.min(an.n, Math.max(1, Math.round(+o.nivel || 1)));
        o.nivel = k;
        const [x, z] = localParaMundo(ctx, h, afastamentoDaLuz(o, h), 0);
        o.x = x - 10; o.z = z - 7.5; o.y = base + an.tampos[k - 1] - T - c.cs - 6;
      } else {
        // Estacas 1 a 4 nos cantos; 5 (fundo) e 6 (frente) no meio, quando há reforço.
        const e = Math.min(an.meio ? 6 : 4, Math.max(1, Math.round(+o.estaca || 1))), meio = e > 4;
        o.estaca = e;
        const sx = meio ? 0 : e % 2 ? -1 : 1, sz = meio ? (e === 5 ? -1 : 1) : e <= 2 ? -1 : 1;
        const xe = h.L / 2 - T - an.esa - 10, ze = h.W / 2 - T - (meio ? an.meb : an.esb) - 7.5, [x, z] = localParaMundo(ctx, h, sx * Math.max(0, xe), sz * Math.max(0, ze));
        o.x = x - 10; o.z = z - 7.5;
        o.y = Math.min(Math.max(base + an.borda + 5, +o.y || 0), base + an.tampos[an.n - 1] - T - c.cs - 6);
      }
      return;
    }
    if (h && o.fix !== 'parede') {
      const B = box(ctx, h), top = Math.max(B.y1, ...ctx.objs.filter(x => x.apoio === h.id).map(x => box(ctx, x).y1));
      o.x = B.cx - 10; o.z = B.cz - 7.5; o.y = top + Math.max(0, +o.dist || 0);
    } else if (o.fix === 'parede') {
      const p = Math.max(0, +o.pos || 0);
      if (o.parede === 'fundo') { o.x = p; o.z = 0; } else if (o.parede === 'esq') { o.x = 0; o.z = p; } else { o.x = c.rw - 20; o.z = p; }
    }
    o.y = Math.min(Math.max(0, +o.y || 0), c.rh - 6);
  }
}

