/**
 * Descrições puras das malhas (sem three.js): convertem as partes do domínio (`resultado().all`) e as
 * rotas dos canos em listas de formas, cores e posições. O construtor (`construtor.ts`) transforma as
 * descrições em objetos do three.js. Mantê-las separadas permite testar sem WebGL.
 * A fonte da verdade do visual é o bloco de render de `docs/referencia/simulador.html` (função build3d).
 */
import { descreverBacia } from './descricao-bacia';
import { andaresDoCanteiro, box, ficaNaAgua, FUNC, levels, porId, QUATRO_LADOS, route, vaosDoBloco } from '../../../../dominio';
import { malhasNaAgua, PARTES_NA_AGUA, type Folha } from './descricao-aquario';
import { malhasDaHorta, type Bola } from './descricao-horta';
import { corEmNumero, SELECAO_PADRAO } from './estados';
import type { Caixa3D, Contexto, Parte, Peca, Resultado, Rota } from '../../../../dominio';

export type Vet = [number, number, number];

/** Tons das tábuas (a mesma paleta do plano de corte do protótipo). */
export const TONES = ['#e8c27a', '#d9a35b', '#f0d396', '#c98f4a', '#e3b46e', '#f5dfae', '#cf9c58', '#ebc887', '#d4a865', '#f2d7a0'];

export type GeoDesc =
  | { t: 'caixa'; s: Vet }
  | { t: 'cilindro'; rs: number; ri: number; h: number; seg: number; aberto?: boolean }
  | { t: 'esfera'; r: number; ws: number; hs: number }
  | { t: 'cone'; r: number; h: number; seg: number; aberto?: boolean }
  | { t: 'plano'; w: number; h: number }
  | { t: 'folhas'; folhas: Folha[] }
  | { t: 'bolas'; bolas: Bola[] }
  | { t: 'tubo'; pts: number[][]; raio: number };

export interface MatDesc {
  cor: string | number;
  op?: number;
  em?: string | number;
  /** Força `depthWrite = false` (tambor com bomba por dentro). */
  semEscritaProf?: boolean;
  /** Força `depthTest = false` (bolinhas dos canos, sempre visíveis). */
  semTesteProf?: boolean;
  /** Desenha também o lado de dentro (casca aberta, como a bacia). */
  doisLados?: boolean;
}

export interface MalhaDesc {
  /** Id da peça: o raycast usa para saber quem foi tocado. */
  id?: string;
  geo: GeoDesc;
  mat: MatDesc;
  pos: Vet;
  rot?: Vet;
  esc?: Vet;
  bordas?: { cor: number; op: number };
  /** Como a animação mexe na malha: planta que balança, lemna que boia ou luz do termostato que pisca. */
  mov?: 'balanca' | 'boia' | 'pisca';
  /** Altura da planta inteira, quando ela é feita de várias malhas: todas balançam juntas. */
  altMov?: number;
  /** Fica de fora do contorno de seleção (pontas do tronco). */
  semContorno?: boolean;
  /** Fantasma: aparece, mas não recebe toque (cones de luz e de água). */
  fantasma?: boolean;
  /** Invisível, mas recebe toque (área de toque do chuveiro). */
  invisivel?: boolean;
  /** Bolinha arrastável do cano: a saída, a curva ou a chegada. */
  /** Alça do cano: saída, curva, chegada e 'y', a altura da curva (Hortiva). */
  alca?: 'a' | 'w' | 'b' | 'y';
  ordem?: number;
}

export interface LinhaDesc {
  pts: number[][];
  cor: number;
  op: number;
  /** Tamanho do traço, quando a linha é pontilhada. */
  traco?: number;
}

export interface SpriteDesc {
  texto: string;
  H: number;
  fg: string;
  bg: string;
  pos: Vet;
}

export interface RotuloDesc {
  texto: string;
  dim: boolean;
  maxW: number;
  maxH: number;
  pos: Vet;
  /** Giro em torno do eixo vertical: a etiqueta da peça redonda ou quadrada acompanha o lado dela. */
  rotY: number;
}

export interface DescCena {
  malhas: MalhaDesc[];
  linhas: LinhaDesc[];
  sprites: SpriteDesc[];
  rotulos: RotuloDesc[];
}

export const descVazia = (): DescCena => ({ malhas: [], linhas: [], sprites: [], rotulos: [] });

export interface OpcoesDescricao {
  selId: string | null;
  soEmCotacao: boolean;
  /** Canos e tanque translúcidos, para a água e os peixes da animação aparecerem. */
  verAgua?: boolean;
  /** Cor da seleção (#rrggbb); sem ela, a do padrão. */
  corSelecao?: string;
}

/** Estado visual do arraste: a peça flutuando e o marcador de onde ela cai. */
export interface VisualArraste {
  id: string;
  lift: number;
  landY: number;
  /** Id da peça de apoio ('' quando cai no chão). */
  target: string;
  w: number;
  d: number;
  cx: number;
  cz: number;
}

const vet = (a: number[]): Vet => [a[0], a[1], a[2]];

/** Posição e giro do grupo de uma peça (null quando é um arco sem a peça hospedeira). */
export function transformacaoDoGrupo(ctx: Contexto, o: Peca): { pos: Vet; rotY: number } | null {
  let host: Peca | undefined = o;
  if (o.type === 'arco') host = porId(ctx, o.host);
  if (!host) return null;
  const B = box(ctx, host);
  const rot = +host.rot;
  if (o.type === 'tronco' || o.type === 'toca') return { pos: [B.cx, o.y, B.cz], rotY: (+o.giro || 0) * Math.PI / 180 };
  return { pos: [B.cx, host.y, B.cz], rotY: rot === 90 ? Math.PI / 2 : rot === 270 ? -Math.PI / 2 : rot === 180 && QUATRO_LADOS.includes(host.type) ? Math.PI : 0 };
}

/** A peça aparece esmaecida (opção "Só em cotação")? Arcos nunca esmaecem, como no protótipo. */
export function peçaEsmaecida(ctx: Contexto, o: Peca, soEmCotacao: boolean): boolean {
  if (!soEmCotacao || o.type === 'arco') return false;
  return +o.st !== 1;
}

/** Troca tudo por casca cinza translúcida e sem toque (o `traverse` do protótipo). */
export function esmaecer(d: DescCena): DescCena {
  return {
    ...d,
    malhas: d.malhas.map(m => ({ ...m, mat: { cor: '#9aa3a8', op: 0.12 }, fantasma: true, bordas: undefined })),
    linhas: [],
  };
}

/** Malhas, linhas e extras (plantas, cabos, cones de luz) de uma peça, em coordenadas do grupo dela. */
export function descreverPeca(ctx: Contexto, o: Peca, partes: Parte[], opc: OpcoesDescricao): DescCena {
  const d = descVazia();
  const c = ctx.cfg;
  const id = o.id;
  const sel = opc.selId ? porId(ctx, opc.selId) : undefined;
  const temEnfeite = ctx.objs.some(x => ficaNaAgua(x) && x.em === o.id), selDentro = !!sel && ficaNaAgua(sel) && sel.em === o.id;
  const temBomba = ctx.objs.some(x => x.type === 'bomba' && x.em === o.id);

  if (o.type === 'caixa' || o.type === 'bacia') d.malhas.push(...malhasDaHorta(ctx, o));
  for (const p of partes) {
    if (PARTES_NA_AGUA.includes(p.k)) { d.malhas.push(...malhasNaAgua(ctx, o, p)); continue; }
    if (o.type === 'bacia') { d.malhas.push(...descreverBacia(id, p, { ver: !!opc.verAgua || selDentro, enfeite: temEnfeite })); continue; }
    if (p.k === 'ferro') {
      d.malhas.push({ id, geo: { t: 'tubo', pts: p.curve!, raio: 0.7 }, mat: { cor: '#5d6166' }, pos: [0, 0, 0] });
      continue;
    }
    if (p.k === 'fio') {
      (p.lines ?? []).forEach(([a, b]) => d.linhas.push({ pts: [a, b], cor: 0xe8dcc0, op: 0.9 }));
      continue;
    }
    const size = (p.size ?? [0, 0, 0]) as number[];
    const pos = vet(p.pos ?? [0, 0, 0]);
    let geo: GeoDesc;
    let mat: MatDesc;
    let rot: Vet | undefined;
    let esc: Vet | undefined;

    if (p.k === 'tambor' || p.k === 'caixad') {
      const rr = size[0] / 2;
      geo = { t: 'cilindro', rs: rr, ri: p.k === 'caixad' ? rr * 0.85 : rr, h: size[1], seg: 32 };
      const op = temBomba ? (sel?.type === 'bomba' && sel.em === o.id ? 0.28 : 0.5) : 1;
      mat = { cor: p.k === 'caixad' ? '#2f7fd0' : (p.col ?? '#2f7fd0'), op, semEscritaProf: temBomba };
    } else if (p.k === 'planta') {
      geo = { t: 'esfera', r: size[0] / 2, ws: 12, hs: 8 };
      mat = { cor: '#4f8f45' };
      esc = [1, size[1] / size[0], 1];
    } else if (p.k === 'pvcj') {
      geo = { t: 'cilindro', rs: 5, ri: 5, h: size[0], seg: 20 };
      mat = { cor: '#eef0f2' };
      rot = [0, 0, Math.PI / 2];
    } else if (p.k === 'roda') {
      geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2, h: size[2], seg: 16 };
      mat = { cor: p.col || '#26292c', op: p.col === '#cfd8dc' ? 0.85 : 1 };
      rot = [0, 0, Math.PI / 2];
    } else if (p.k === 'tartbase') {
      geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2, h: size[1], seg: 32 };
      mat = { cor: '#4a4f55' };
    } else if (p.k === 'furado') {
      const rr = size[1] / 2, L = size[0];
      geo = { t: 'cilindro', rs: rr, ri: rr, h: L, seg: 16 };
      mat = { cor: '#eef0f2' };
      rot = p.ax === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
      const n = Math.max(1, Math.floor(L / Math.max(2, +o.esp || 10)));
      const bb = porId(ctx, porId(ctx, o.cano)?.para);
      const queda = bb ? Math.max(4, o.y - box(ctx, bb).y1) : 20;
      for (let i = 0; i < n; i++) {
        const u = -L / 2 + (i + 0.5) * L / n;
        const hp: Vet = p.ax === 'x' ? [u, pos[1] - rr, 0] : [0, pos[1] - rr, u];
        d.malhas.push({ id, geo: { t: 'esfera', r: Math.max(0.35, (+o.furo || 3) / 10), ws: 8, hs: 6 }, mat: { cor: '#1b1d1f' }, pos: hp });
        d.malhas.push({
          id, geo: { t: 'cilindro', rs: 0.25, ri: 0.6, h: queda, seg: 6, aberto: true }, mat: { cor: '#7fc8f0', op: 0.35 },
          pos: [hp[0], hp[1] - queda / 2, hp[2]], fantasma: true,
        });
      }
      for (const sgn of [-1, 1]) {
        const tampa: MalhaDesc = { id, geo: { t: 'cilindro', rs: rr * 1.25, ri: rr * 1.25, h: 2, seg: 16 }, mat: { cor: '#dfe3e6' }, pos: [0, 0, 0] };
        if (p.ax === 'x') { tampa.rot = [0, 0, Math.PI / 2]; tampa.pos = [sgn * (L / 2 + 1), pos[1], 0]; }
        else { tampa.rot = [Math.PI / 2, 0, 0]; tampa.pos = [0, pos[1], sgn * (L / 2 + 1)]; }
        d.malhas.push(tampa);
      }
    } else if (p.k === 'suspenso') {
      geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2 * 0.7, h: size[1], seg: 24 };
      mat = { cor: '#c46a3c' };
    } else if (p.k === 'chuveiro') {
      geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2 * 0.6, h: size[1], seg: 24 };
      mat = { cor: '#c9ced3' };
    } else if (p.k === 'vaso') {
      const cor = p['mat'] === 'ceramica' ? '#c46a3c' : p['mat'] === 'cimento' ? '#9a9c98' : '#3d4a3f';
      if (p['formato'] === 'pet') { geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2, h: size[1], seg: 16 }; mat = { cor: '#a9dcec', op: 0.7 }; }
      else if (p['formato'] === 'quadrado') { geo = { t: 'caixa', s: vet(size) }; mat = { cor }; }
      else { geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2 * 0.78, h: size[1], seg: 24 }; mat = { cor }; }
    } else if (p.k === 'terra' && o.type === 'vaso' && p['formato'] !== 'quadrado') {
      geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2, h: size[1], seg: 20 };
      mat = { cor: '#5b3a22' };
    } else if (p.k === 'furo') {
      geo = { t: 'cilindro', rs: size[0] / 2, ri: size[0] / 2, h: size[1], seg: 16 };
      mat = { cor: '#1b1d1f' };
    } else if (p.k === 'pet') {
      geo = { t: 'cilindro', rs: 5, ri: 5, h: 18, seg: 16 };
      mat = { cor: '#a9dcec', op: 0.7 };
    } else {
      geo = { t: 'caixa', s: vet(size) };
      mat = materialDaCaixa(p, o);
      // O cimento fica translúcido na animação e quando a peça selecionada está dentro dele.
      if ((opc.verAgua || selDentro) && p.k === 'concreto') mat = { ...mat, op: 0.4 };
      // Com areia e plantas, a água clareia para as cores delas aparecerem.
      if (temEnfeite && p.k === 'agua') mat = { ...mat, op: 0.2 };
      if (typeof p['rz'] === 'number') rot = [0, 0, p['rz']];
    }
    const bordas = ['tabua', 'caibro', 'isopor', 'vidro', 'concreto', 'bandeja', 'metalon', 'pronta', 'tijolo'].includes(p.k) ? { cor: p.k === 'vidro' || p.k === 'bandeja' ? 0x8fc3d6 : p.k === 'concreto' ? 0x5d5f5b : 0x5a3d12, op: 0.6 } : undefined;
    d.malhas.push({ id, geo, mat, pos, rot, esc, bordas });

    if (p.k === 'suspenso') {
      const D = size[0], H = size[1];
      d.malhas.push({ id, geo: { t: 'esfera', r: D * 0.42, ws: 16, hs: 10 }, mat: { cor: '#4f8f45' }, pos: [0, H + D * 0.18, 0], esc: [1, 0.7, 1] });
      if (o.fix === 'parede') {
        const br: MalhaDesc = { id, geo: { t: 'caixa', s: [3, 3, D / 2 + 6] }, mat: { cor: '#5d6166' }, pos: [0, H * 0.6, 0] };
        if (o.parede === 'esq') { br.rot = [0, Math.PI / 2, 0]; br.pos = [-D / 4 - 3, H * 0.6, 0]; }
        else if (o.parede === 'dir') { br.rot = [0, Math.PI / 2, 0]; br.pos = [D / 4 + 3, H * 0.6, 0]; }
        else br.pos = [0, H * 0.6, -D / 4 - 3];
        d.malhas.push(br);
      } else {
        const topo = c.rh - o.y;
        d.linhas.push({ pts: [[0, topo, 0], [0, H, 0]], cor: 0x3a3a3a, op: 0.9 });
      }
    }
    if (p.k === 'vaso') {
      const D = size[0], H = size[1];
      d.malhas.push({ id, geo: { t: 'esfera', r: D * 0.42, ws: 16, hs: 10 }, mat: { cor: '#4f8f45' }, pos: [0, H + D * 0.15, 0], esc: [1, 0.7, 1] });
    }
    if (p.k === 'chuveiro' || p.k === 'furado') {
      const s = p.k === 'furado'
        ? (p.ax === 'x' ? [size[0] + 8, 14, 14] : [14, 14, size[0] + 8])
        : [size[0] + 10, 14, size[0] + 10];
      d.malhas.push({ id, geo: { t: 'caixa', s: vet(s) }, mat: { cor: '#fff' }, pos: [0, pos[1], 0], invisivel: true });
    }
    if (p.k === 'chuveiro' && o.forma !== 'furado') {
      const bb = porId(ctx, porId(ctx, o.cano)?.para);
      const len = bb ? Math.max(5, o.y - box(ctx, bb).y1) : 20, rr = size[0] / 2;
      d.malhas.push({
        id, geo: { t: 'cilindro', rs: rr, ri: rr * 1.9, h: len, seg: 24, aberto: true }, mat: { cor: '#7fc8f0', op: 0.22 },
        pos: [0, -len / 2, 0], fantasma: true,
      });
    }
    if (p.k === 'timer') {
      d.malhas.push({ id, geo: { t: 'cilindro', rs: 2.6, ri: 2.6, h: 0.6, seg: 20 }, mat: { cor: '#2b2f33' }, pos: [0, 7, 5.2], rot: [Math.PI / 2, 0, 0] });
    }
    // O corpo já vem erguido pelos rodízios: o topo sai da posição dele.
    const topo = pos[1] + size[1] / 2;
    if (p.k === 'tambor') {
      // As duas bocas da tampa: sem elas, o tambor é igual por todos os lados e o giro não aparece visto de cima.
      for (const [r, lado] of [[size[0] * 0.07, 1], [size[0] * 0.035, -1]]) d.malhas.push({
        id, geo: { t: 'cilindro', rs: r, ri: r, h: 2, seg: 16 }, mat: { cor: '#22262a', op: temBomba ? 0.5 : 1 }, pos: [0, topo + 1, lado * size[0] * 0.34],
      });
    }
    if (p.k === 'caixad') {
      // Trava da tampa, na frente: mostra para que lado a caixa está virada.
      d.malhas.push({ id, geo: { t: 'caixa', s: [size[0] * 0.14, 2, size[0] * 0.07] }, mat: { cor: '#1d4f85', op: temBomba ? 0.5 : 1 }, pos: [0, topo + 4, size[0] * 0.42] });
      d.malhas.push({
        id, geo: { t: 'cilindro', rs: size[0] / 2 + 1, ri: size[0] / 2 + 1, h: 3, seg: 32 }, mat: { cor: '#2a6fb8', op: temBomba ? 0.5 : 1 },
        pos: [0, topo + 1.5, 0],
      });
    }
    if (p.k === 'luz') {
      d.malhas.push({ geo: { t: 'plano', w: 18, h: 13 }, mat: { cor: '#fff3c4', em: 0xffd86b }, pos: [0, 0.4, 0], rot: [Math.PI / 2, 0, 0] });
      const sobre = porId(ctx, o.sobre), noCanteiro = !!sobre && (o.fix === 'andar' || o.fix === 'estaca') && andaresDoCanteiro(ctx, sobre).n > 0;
      // Embaixo de um andar ou numa estaca, o cone vai até a superfície logo abaixo da luz (terra ou tampo de baixo).
      const chao = noCanteiro ? Math.max(0, ...levels(ctx, sobre!).map(l => sobre!.y + l.y).filter(y => y < o.y)) : sobre && o.fix !== 'parede' ? box(ctx, sobre).y1 : 0;
      const len = Math.max(15, Math.min(o.y - chao, 140));
      d.malhas.push({ id, geo: { t: 'cone', r: len * 0.55, h: len, seg: 24, aberto: true }, mat: { cor: '#ffe9a8', op: 0.13 }, pos: [0, -len / 2, 0], fantasma: true });
      if (o.fix !== 'parede' && !noCanteiro) {
        const cl = c.rh - o.y - 6;
        if (cl > 0) d.malhas.push({ geo: { t: 'cilindro', rs: 0.35, ri: 0.35, h: cl, seg: 6 }, mat: { cor: '#1b1d1f' }, pos: [0, 6 + cl / 2, 0] });
      }
    }
  }
  return d;
}

/** Cor e material das peças em forma de caixa, por tipo de parte. */
export function materialDaCaixa(p: Parte, o: Peca): MatDesc {
  switch (p.k) {
    case 'tabua': return { cor: TONES[(p.b || 0) % TONES.length] };
    case 'caibro': return { cor: '#c48a4c' };
    case 'tijolo': return { cor: String(p['col']) };
    case 'argamassa': return { cor: '#a8a59c' };
    case 'brasa': return { cor: '#3a2620', em: 0xa8320f };
    case 'grelha': return { cor: '#8d9499' };
    case 'pronta': return { cor: String(p['col'] ?? '#d3ab74') };
    case 'metalon': return { cor: '#4d565c' };
    case 'metal': return { cor: '#9aa3a8' };
    case 'pote': return { cor: '#c46a3c' };
    case 'isopor': return o.parede === 'dir' || o.parede === 'teto'
      ? { cor: '#f3f5f7', op: 0.3, em: 0x8c9196 }
      : { cor: '#f3f5f7', op: 1, em: 0x8c9196 };
    case 'vidro': return { cor: '#cdeef8', op: 0.25 };
    case 'agua': return { cor: '#3aa0d8', op: 0.45 };
    case 'concreto': return { cor: p['massa'] === 'leve' ? '#b9bab3' : '#9a9c98' };
    case 'bandeja': return o.forma === 'jardineira' ? { cor: '#2b2f33', op: 0.5 } : { cor: '#dfe9ec', op: 0.35 };
    case 'divisoria': return { cor: '#eef3f5', op: 0.8 };
    case 'recheio': return { cor: p['recheio'] === 'argila' ? '#a8592f' : p['recheio'] === 'midia' ? '#d9c7a3' : p['recheio'] === 'pedras' ? '#7d8287' : '#f1f3ee' };
    case 'bomba': return { cor: '#26292c' };
    case 'luz': return { cor: '#2b2f33' };
    case 'timer': return { cor: '#e8e9ea' };
    case 'rodap': return { cor: '#9aa3a8' };
    case 'ripa': return { cor: '#c9783a' };
    case 'cachep': return { cor: '#d08a4c' };
    case 'terra': return { cor: '#5b3a22' };
    case 'jmold': return { cor: '#e9ecef' };
    case 'grade': return { cor: '#2b2f33' };
    default: return { cor: '#5b3a22' };
  }
}

/** Cor do cano: esmaecido, selecionado ou pelo diâmetro. */
export function corDoCano(o: Peca, selecionado: boolean, esmaecido: boolean, corSelecao = SELECAO_PADRAO.cor): string {
  if (esmaecido) return '#9aa3a8';
  if (selecionado) return corSelecao;
  return +o.dm <= 25 ? '#e9ecef' : '#b0734a';
}

/** Canos: segmentos, joelhos, válvula do timer e as bolinhas arrastáveis do cano selecionado. */
export function descreverCano(ctx: Contexto, o: Peca, rt: Rota | null, opc: OpcoesDescricao): DescCena {
  const d = descVazia();
  const id = o.id;
  if (!rt) {
    if (o.id === opc.selId) {
      const a = porId(ctx, o.de) ?? porId(ctx, o.para);
      if (a) {
        const B = box(ctx, a);
        d.malhas.push({
          id, geo: { t: 'esfera', r: 7, ws: 16, hs: 12 }, mat: { cor: '#e74c3c', op: 0.9, em: 0x7a1010, semTesteProf: true },
          pos: [B.cx, B.y1 + 14, B.cz], ordem: 7,
        });
        d.sprites.push({ texto: 'cano sem ' + (!porId(ctx, o.para) ? 'chegada' : 'saída'), H: 9, fg: '#fff', bg: '#c0392b', pos: [B.cx, B.y1 + 30, B.cz] });
      }
    }
    return d;
  }
  const rad = +o.dm / 20;
  const dim = opc.soEmCotacao && +o.st !== 1;
  const selP = o.id === opc.selId && !dim;
  const col = corDoCano(o, o.id === opc.selId, dim, opc.corSelecao);
  const vidro = opc.verAgua ? 0.35 : 1;
  const mat: MatDesc = selP ? { cor: col, op: vidro, em: corEmNumero(col) & 0x3f3f3f } : { cor: col, op: dim ? 0.12 : vidro };

  rt.segs.forEach(([u, v]) => {
    const L = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]);
    const r = selP ? rad * 1.35 : rad;
    let rot: Vet | undefined;
    if (Math.abs(v[0] - u[0]) > 0.1) rot = [0, 0, Math.PI / 2];
    else if (Math.abs(v[2] - u[2]) > 0.1) rot = [Math.PI / 2, 0, 0];
    d.malhas.push({ id, geo: { t: 'cilindro', rs: r, ri: r, h: L, seg: 12 }, mat, pos: [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2], rot });
  });
  rt.pts.slice(1, -1).forEach(q => {
    d.malhas.push({ id, geo: { t: 'esfera', r: rad * (selP ? 1.6 : 1.25), ws: 12, hs: 8 }, mat, pos: vet(q) });
  });

  const tm = ctx.objs.find(x => x.type === 'timer' && x.cano === o.id);
  if (tm) {
    let alvo: number[];
    if (rt.needPump && rt.pump) {
      const B = box(ctx, rt.pump);
      alvo = [B.cx, B.y1, B.cz];
    } else {
      const sg = rt.segs.find(([u, v]) => Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]) > 14) ?? rt.segs[0];
      const [u, v] = sg;
      const m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2];
      d.malhas.push({ id: tm.id, geo: { t: 'caixa', s: [rad * 2 + 5, rad * 2 + 5, rad * 2 + 5] }, mat: { cor: '#26292c' }, pos: vet(m) });
      alvo = m;
    }
    const T = box(ctx, tm), a0 = [T.cx, T.y0, T.z0 + 2.5];
    d.linhas.push({
      pts: [a0, [a0[0], a0[1], Math.max(a0[2], alvo[2])], [alvo[0], a0[1], Math.max(a0[2], alvo[2])], [alvo[0], a0[1], alvo[2]], alvo],
      cor: 0x1b1d1f, op: 0.95,
    });
  }

  if (selP) {
    const ra = Math.max(4, rad * 2.6);
    const posW = posicaoDaAlcaDaCurva(rt.ends, ra, !rt.sh);
    ([['a', '#2f7fd0'], ['w', '#f0c419'], ['b', '#3f8f4f']] as const)
      .filter(([h]) => !(h === 'b' && rt.sh))
      .forEach(([h, cor]) => {
        d.malhas.push({
          id, geo: { t: 'esfera', r: ra, ws: 16, hs: 12 }, mat: { cor, op: 0.9, em: cor, semTesteProf: true },
          pos: h === 'w' ? posW : vet(rt.ends[h]), ordem: 2, alca: h,
        });
      });
    // Alça de altura (Hortiva): seta branca logo acima da curva; arrastar para cima ou para baixo muda a altura do trecho deitado.
    d.malhas.push({
      id, geo: { t: 'cone', r: ra * 0.8, h: ra * 1.8, seg: 16 }, mat: { cor: '#ffffff', op: 0.95, em: '#ffffff', semTesteProf: true },
      pos: [posW[0], posW[1] + ra * 2.6, posW[2]], ordem: 2, alca: 'y',
    });
  }
  return d;
}

/**
 * Posição em que a alça da curva é desenhada. Quando ela cai em cima da saída ou da chegada
 * olhando de cima (mesmo x e z), é afastada para o lado, para que as três alças possam ser pegas.
 * O arraste usa a diferença entre o ponto da curva e a alça desenhada, então o cano não pula.
 */
export function posicaoDaAlcaDaCurva(ends: { a: number[]; w: number[]; b: number[] }, raio: number, comChegada: boolean): Vet {
  const w = ends.w;
  const outras = comChegada ? [ends.a, ends.b] : [ends.a];
  const perto = outras.find(p => Math.hypot(p[0] - w[0], p[2] - w[2]) < raio * 2);
  if (!perto) return vet(w);
  let dx = w[0] - ends.a[0], dz = w[2] - ends.a[2];
  if (perto === ends.a || Math.hypot(dx, dz) < 1e-6) { dx = w[0] - ends.b[0]; dz = w[2] - ends.b[2]; }
  let n = Math.hypot(dx, dz);
  if (n < 1e-6) { dx = 1; dz = 0; n = 1; }
  const k = (raio * 2.5) / n;
  return [perto[0] + dx * k, w[1], perto[2] + dz * k];
}

/** Texto do rótulo de um recipiente: o nome (e a função, no tambor) quando não se repetem. */
export function textoDoRotulo(o: Peca): string {
  if (o.type !== 'tambor') return o.name;
  const fl = (FUNC[o.func] || FUNC['agua'])[0];
  const nn = (s: string) => s.toLowerCase().trim();
  return nn(fl).includes(nn(o.name)) ? fl : nn(o.name).includes(nn(fl)) ? o.name : `${o.name}\n${fl}`;
}

/** Etiqueta de nome na frente de tambores, aquários e caixas d'água. */
export function descreverRotulo(ctx: Contexto, o: Peca, opc: OpcoesDescricao, lift: number): RotuloDesc {
  const B = box(ctx, o), h = B.y1 - B.y0;
  // No bloco com faixa, a etiqueta fica no primeiro tanque para não tampar a faixa.
  const bloco = o.type === 'tanque' ? vaosDoBloco(ctx, o) : null, v = bloco?.faixas.length ? bloco.tanques[0] : null;
  const larg = v ? 2 * v.mx : B.w;
  const dim = opc.soEmCotacao && +o.st !== 1;
  const t = textoDoRotulo(o);
  const redondo = o.type !== 'aquario' && o.type !== 'tanque' && o.type !== 'sementeira', nl = t.split('\n').length;
  const maxW = Math.max(larg * (redondo ? 0.72 : 0.86), Math.min(34, larg * 0.95));
  const maxH = Math.max(5, Math.min(h * (redondo ? 0.42 : 0.34), larg * 0.24 * nl));
  // De lados iguais, só a etiqueta mostra para onde a peça está virada; nas outras, ela fica sempre na frente (protótipo).
  const rotY = !v && B.w === B.d ? transformacaoDoGrupo(ctx, o)?.rotY ?? 0 : 0, r = (o.type === 'bacia' ? B.d / 2 - 2 : B.d / 2) + 0.6;
  return {
    texto: t, dim, maxW, maxH, rotY,
    pos: [(v?.cx ?? B.cx) + Math.sin(rotY) * r, B.y0 + h * (o.type === 'aquario' ? 0.5 : 0.62) + lift, B.cz + Math.cos(rotY) * r],
  };
}

/** Marcador verde de onde a peça cai e a linha até ela flutuando. */
export function descreverMarcador(v: VisualArraste): DescCena {
  const d = descVazia();
  d.malhas.push({ geo: { t: 'plano', w: v.w, h: v.d }, mat: { cor: '#4fd477', op: 0.75 }, pos: [v.cx, v.landY + 0.6, v.cz], rot: [-Math.PI / 2, 0, 0] });
  d.linhas.push({ pts: [[v.cx, v.landY, v.cz], [v.cx, v.landY + v.lift, v.cz]], cor: 0x7ee08a, op: 0.9 });
  return d;
}

/** Peças de uma lista agrupadas pelo id da peça dona (a `o` de cada parte). */
export function agruparPartes(r: Resultado): Map<string, Parte[]> {
  const m = new Map<string, Parte[]>();
  for (const p of r.all) {
    const k = p.o!.id;
    const l = m.get(k);
    if (l) l.push(p); else m.set(k, [p]);
  }
  return m;
}

/** Tipos de peça que ganham etiqueta de nome. */
export const COM_ROTULO = ['tambor', 'aquario', 'caixad', 'tanque', 'sementeira', 'bacia'];

/**
 * Caixa que a vista "Peça" enquadra: a da peça; para o cano, a das pontas e curvas da rota; para o arco, a da peça
 * em que ele está preso (o protótipo não enquadrava cano nem arco).
 */
export function caixaParaVista(ctx: Contexto, o: Peca | undefined): Caixa3D | null {
  if (!o) return null;
  if (o.type === 'arco') { const h = porId(ctx, o.host); return h ? box(ctx, h) : null; }
  if (o.type !== 'cano') return box(ctx, o);
  const rt = route(ctx, o);
  if (!rt) return null;
  const xs = rt.pts.map(p => p[0]), ys = rt.pts.map(p => p[1]), zs = rt.pts.map(p => p[2]);
  const x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(1, Math.max(...xs) - x0), d = Math.max(1, Math.max(...zs) - z0);
  return { x0, z0, w, d, cx: x0 + w / 2, cz: z0 + d / 2, y0: Math.min(...ys), y1: Math.max(...ys) };
}
