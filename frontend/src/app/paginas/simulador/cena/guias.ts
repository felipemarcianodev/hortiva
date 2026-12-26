/**
 * Réguas pontilhadas do cômodo e cotas da peça selecionada (função `guides` do protótipo).
 * Tudo puro: devolve linhas tracejadas e textos; o construtor desenha.
 */
import { box, ficaNaAgua, flat, fmt, jw } from '../../../../dominio';
import type { Contexto, Peca } from '../../../../dominio';
import type { SpriteDesc, Vet } from './descricao';

export interface LinhaTracejada {
  a: Vet;
  b: Vet;
  cor: number;
  op: number;
  /** Tamanho do traço. */
  ds: number;
}

export interface Guias {
  linhas: LinhaTracejada[];
  sprites: SpriteDesc[];
}

const FUNDO_TXT = 'rgba(16,28,22,.7)';

/** Parede em que a peça está presa, ou null quando ela fica no piso, no teto ou sobre outra peça. */
export function paredeDaPeca(o: Peca): 'fundo' | 'esq' | 'dir' | null {
  if (jw(o)) return o.parede;
  const presa = ['janela', 'isopor', 'luz', 'suspenso'].includes(o.type)
    && !!o.parede
    && (o.type !== 'luz' || o.fix === 'parede')
    && (o.type !== 'suspenso' || o.fix === 'parede')
    && !(o.type === 'isopor' && flat(o));
  return presa && (o.parede === 'fundo' || o.parede === 'esq' || o.parede === 'dir') ? o.parede : null;
}

export function descreverGuias(ctx: Contexto, sel: Peca | undefined): Guias {
  const c = ctx.cfg;
  const g: Guias = { linhas: [], sprites: [] };
  const fs = Math.max(c.rw, c.rd, c.rh) / 40;
  const linha = (a: number[], b: number[], cor: number, op: number, ds: number) => g.linhas.push({ a: a as Vet, b: b as Vet, cor, op, ds });
  const txt = (texto: string, H: number, pos: Vet) => g.sprites.push({ texto, H, fg: '#d9efe2', bg: FUNDO_TXT, pos });

  for (let y = 25; y < c.rh; y += 25) {
    const maj = y % 50 === 0;
    linha([0, y, 0.4], [c.rw, y, 0.4], maj ? 0x5f8f77 : 0x6f9a82, maj ? 0.55 : 0.3, 3);
    linha([0.4, y, 0], [0.4, y, c.rd], maj ? 0x5f8f77 : 0x6f9a82, maj ? 0.45 : 0.25, 3);
    if (maj) txt(String(y), fs, [-fs * 1.2, y, 0.5]);
  }
  for (let x = 50; x < c.rw; x += 50) {
    linha([x, 0, 0.4], [x, c.rh, 0.4], 0x6f9a82, 0.3, 3);
    txt(String(x), fs * 0.85, [x, -fs * 0.9, 0.5]);
  }
  for (let z = 50; z < c.rd; z += 50) {
    linha([0.4, 0, z], [0.4, c.rh, z], 0x6f9a82, 0.25, 3);
    txt(String(z), fs * 0.85, [0.5, -fs * 0.9, z]);
  }
  g.sprites.push({ texto: `pé-direito ${fmt(c.rh, 0)} cm`, H: fs, fg: '#fff3c4', bg: 'rgba(16,28,22,.8)', pos: [-fs * 3, c.rh, 0.5] });

  if (!sel || ficaNaAgua(sel) || ['cano', 'arco', 'bomba', 'chuveiro', 'timer'].includes(sel.type)) return g;
  const B = box(ctx, sel), col = 0xf0c419;
  const lab = (t: string, p: number[]) => g.sprites.push({ texto: t, H: fs * 0.95, fg: '#1b1d1f', bg: '#f0c419', pos: p as Vet });
  const wall = paredeDaPeca(sel);
  if (wall) {
    const al = wall === 'fundo', zz = 0.8, xx = wall === 'dir' ? c.rw - 0.8 : 0.8;
    const P3 = (a: number, y: number): number[] => al ? [a, y, zz] : [xx, y, a];
    const a0 = al ? B.x0 : B.z0, a1 = al ? B.x0 + B.w : B.z0 + B.d, len = al ? c.rw : c.rd;
    const meio = B.y0 + (B.y1 - B.y0) / 2;
    if (B.y0 > 0.5) { linha(P3(a0, 0), P3(a0, B.y0), col, 1, 2); lab(`${fmt(B.y0, 0)} cm do chão`, P3(a0, B.y0 / 2)); }
    if (c.rh - B.y1 > 0.5) { linha(P3(a1, B.y1), P3(a1, c.rh), col, 1, 2); lab(`${fmt(c.rh - B.y1, 0)} cm até o teto`, P3(a1, (B.y1 + c.rh) / 2)); }
    if (a0 > 0.5) { linha(P3(0, meio), P3(a0, meio), col, 1, 2); lab(`${fmt(a0, 0)} cm do canto`, P3(a0 / 2, meio + fs)); }
    if (len - a1 > 0.5) { linha(P3(a1, meio), P3(len, meio), col, 1, 2); lab(`${fmt(len - a1, 0)} cm`, P3((a1 + len) / 2, meio + fs)); }
    lab(`${fmt(a1 - a0, 0)} × ${fmt(B.y1 - B.y0, 0)} cm`, P3((a0 + a1) / 2, B.y1 + fs));
  } else {
    const y = 0.6;
    if (B.x0 > 0.5) { linha([0, y, B.cz], [B.x0, y, B.cz], col, 1, 2); lab(`${fmt(B.x0, 0)} cm da parede esquerda`, [B.x0 / 2, y + fs, B.cz]); }
    if (B.z0 > 0.5) { linha([B.cx, y, 0], [B.cx, y, B.z0], col, 1, 2); lab(`${fmt(B.z0, 0)} cm da parede do fundo`, [B.cx, y + fs, B.z0 / 2]); }
    if (B.y0 > 0.5) { linha([B.x0, 0, B.z0 + B.d], [B.x0, B.y0, B.z0 + B.d], col, 1, 2); lab(`${fmt(B.y0, 0)} cm do chão`, [B.x0, B.y0 / 2, B.z0 + B.d]); }
    lab(`altura ${fmt(B.y1, 0)} cm do chão`, [B.cx, B.y1 + fs * 1.2, B.cz]);
  }
  return g;
}
