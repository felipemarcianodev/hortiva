import { box, fp, height, jw, porId, rodH } from './geometria';
import { route } from './canos';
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
    if (h) { const B = box(ctx, h); o.x = B.cx - 5; o.z = B.cz - 5; o.y = h.y + 1 + rodH(h); }
  }
  if (o.type === 'luz') {
    o.rot = 0;
    const h = porId(ctx, o.sobre);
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

