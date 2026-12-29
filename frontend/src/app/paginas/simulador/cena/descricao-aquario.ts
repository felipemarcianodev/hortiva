/**
 * Descrição pura (sem three.js) das peças de dentro da água: areia, plantas, tronco, toca, aquecedor e esponja.
 * As coordenadas são do grupo da peça: origem no centro dela, no ponto mais baixo.
 */
import { descreverAreiaBacia } from './descricao-bacia';
import { BALDE, box, cobertura, sifaoDe, especieDe, medidasNaAgua, mudasDe, porId, AREIAS } from '../../../../dominio';
import type { Contexto, Parte, Peca } from '../../../../dominio';
import type { MalhaDesc, Vet } from './descricao';

export const PARTES_NA_AGUA = ['areia', 'lemna', 'plantagua', 'tronco', 'toca', 'aquecedor', 'esponja', 'sifao'];
const MAX_FOLHAS = 1500;

/** Uma folha em fita: nasce em `base`, sobe inclinada (`inc`, em radianos da vertical) para o lado `giro` e curva `curva` até a ponta. */
export interface Folha { base: Vet; comp: number; larg: number; giro: number; inc: number; curva: number }

/** Número de 0 a 1 que é sempre o mesmo para a mesma chave: a planta não muda de forma a cada desenho. */
export const semente = (k: number): number => { const x = Math.sin(k * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Folhas de uma planta de `L` × `W` cm e `h` de altura, sem sair desse espaço. */
export function folhasDaPlanta(especie: string, L: number, W: number, h: number, mudas: number): Folha[] {
  const out: Folha[] = [], raio = Math.min(L, W) / 2;
  const nova = (i: number, r: number, comp: number, larg: number, inc: number, curva: number, y = 0): void => {
    const giro = semente(i) * Math.PI * 2, deita = Math.sin(Math.min(Math.PI / 2, inc + curva));
    const c = Math.min(comp, (raio - r) / Math.max(0.05, deita), Math.max(0.5, h - y));
    out.push({ base: [Math.cos(giro) * r * L / (2 * raio), y, -Math.sin(giro) * r * W / (2 * raio)], comp: c, larg, giro, inc, curva });
  };
  if (especie === 'musgo') {
    const n = Math.min(MAX_FOLHAS, 90 * mudas);
    for (let i = 0; i < n; i++) nova(i, raio * 0.75 * Math.sqrt(semente(i + 0.3)), h * (0.5 + 0.5 * semente(i + 0.6)), 0.7, 1.1 * semente(i + 0.9), 0.5);
  } else if (especie === 'rabo') {
    // Hastes com coroas de folhas finas a cada 2,5 cm.
    const hastes = Math.min(12, 3 * mudas), coroas = Math.min(Math.floor(MAX_FOLHAS / hastes / 6), Math.max(2, Math.floor(h / 2.5)));
    for (let s = 0; s < hastes; s++) {
      const a = semente(s + 0.2) * Math.PI * 2, r = raio * 0.65 * Math.sqrt(semente(s + 0.7)), alt = h * (0.7 + 0.3 * semente(s + 0.4));
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      out.push({ base: [x, 0, z], comp: alt, larg: 0.4, giro: a, inc: 0, curva: 0 });
      for (let k = 0; k < coroas; k++) for (let j = 0; j < 6; j++)
        out.push({ base: [x, alt * (k + 0.6) / (coroas + 0.8), z], comp: Math.min(2.4, raio * 0.35), larg: 0.4, giro: (j + k / 2) * Math.PI / 3, inc: 0.9, curva: 0.2 });
    }
  } else {
    const [n, larg, inc, curva] = especie === 'valisneria' ? [14, 1.1, 0.12, 0.25] : especie === 'samambaia' ? [12, 3, 0.35, 0.5] : [9, 5, 0.55, 0.5];
    for (let i = 0; i < n * mudas; i++) nova(i, raio * 0.45 * semente(i + 0.3) * (mudas > 1 ? 1.4 : 1), h * (0.65 + 0.35 * semente(i + 0.6)), larg, inc * (0.3 + 0.9 * semente(i + 0.9)), curva);
  }
  return out;
}

/** Folhinhas da lemna, deitadas na superfície e espalhadas em manchas. */
export function folhasDaLemna(L: number, W: number, parte: number): Folha[] {
  const area = L * W * parte, n = Math.min(MAX_FOLHAS, Math.ceil(area / 2)), lado = Math.sqrt(area / n) * 1.15;
  const c = Math.max(1, lado / 2), meia = (t: number): number => Math.max(0, t / 2 - lado);
  return Array.from({ length: n }, (_, i) => ({

    base: [meia(L) * (2 * semente(i + 0.1) - 1), 0.2, meia(W) * (2 * semente(i + 0.5) - 1)] as Vet,
    comp: 2 * c, larg: 1.7 * c, giro: semente(i + 0.8) * Math.PI * 2, inc: Math.PI / 2, curva: 0,
  }));
}

/** Malhas de uma parte de dentro da água. As folhas levam `mov`, que a animação usa para mexer nelas. */
export function malhasNaAgua(ctx: Contexto, o: Peca, p: Parte): MalhaDesc[] {
  const id = o.id, [L, H, W] = p.size as Vet, pos = p.pos as Vet, m: MalhaDesc[] = [];
  const cil = (rs: number, ri: number, h: number, em: Vet, cor: string, rot?: Vet, op = 1): void => { m.push({ id, geo: { t: 'cilindro', rs, ri, h, seg: 18 }, mat: { cor, op }, pos: em, rot }); };
  const bola = (r: number, em: Vet, esc: Vet, cor: string, rot?: Vet): void => { m.push({ id, geo: { t: 'esfera', r, ws: 14, hs: 10 }, mat: { cor }, pos: em, esc, rot }); };
  switch (p.k) {
    case 'areia': if (porId(ctx, o.em)?.type === 'bacia') return [descreverAreiaBacia(ctx, o, p)];
      m.push({ id, geo: { t: 'caixa', s: [L, H, W] }, mat: { cor: (AREIAS[o.cor] ?? AREIAS['clara'])[1] }, pos }); return m;
    case 'lemna': m.push({ id, geo: { t: 'folhas', folhas: folhasDaLemna(L, W, cobertura(o)) }, mat: { cor: especieDe(o).cor }, pos: [pos[0], 0.3, pos[2]], mov: 'boia' }); return m;
    case 'plantagua':
      m.push({ id, geo: { t: 'folhas', folhas: folhasDaPlanta(String(o.especie), L, W, H, mudasDe(o)) }, mat: { cor: especieDe(o).cor }, pos: [0, 0, 0], mov: 'balanca' });
      if (o.especie !== 'musgo') bola(1, [0, 0.3, 0], [Math.min(L, W) * 0.12, 0.7, Math.min(L, W) * 0.12], '#5a4a2c');
      break;
    case 'tronco': {
      const r = Math.max(1, L * 0.075), galho = (pts: number[][], raio: number): void => { 
        m.push({ id, geo: { t: 'tubo', pts, raio }, mat: { cor: '#6b4a2f' }, pos: [0, 0, 0] });
        // O tubo é aberto: uma ponta arredondada fecha cada lado.
        for (const q of [pts[0], pts[pts.length - 1]]) m.push({ id, geo: { t: 'esfera', r: raio, ws: 12, hs: 8 }, mat: { cor: '#7d5a3b' }, pos: q as Vet, semContorno: true });
      };
      const X = L / 2 - r, Z = W / 2 - r, Y = H - r;
      galho([[-X, r, Z * 0.4], [-X * 0.4, r * 1.3, -Z * 0.2], [X * 0.2, Y * 0.35, 0], [X, Y * 0.6, -Z * 0.5]], r);
      galho([[-X * 0.3, r * 1.4, -Z * 0.1], [-X * 0.1, Y * 0.6, Z * 0.4], [X * 0.15, Y, Z * 0.8]], r * 0.55);
      galho([[X * 0.2, Y * 0.35, 0], [X * 0.35, Y * 0.7, -Z * 0.6], [X * 0.2, Y * 0.95, -Z]], r * 0.45);
      galho([[-X * 0.4, r, 0], [-X * 0.6, r * 0.8, -Z * 0.6], [-X * 0.75, r * 0.6, -Z]], r * 0.6);
      break;
    }
    case 'toca':
      if (o.tipo === 'coco') {
        bola(1, [0, H / 2, 0], [L / 2, H / 2, W / 2], '#5b3c25');
        cil(H * 0.27, H * 0.27, 0.5, [0, H * 0.4, W * 0.46], '#1b1411', [Math.PI / 2, 0, 0]);
      } else if (o.tipo === 'vaso' || o.tipo === 'cano') {
        // Deitado, com a boca escura nas pontas abertas.
        const vaso = o.tipo === 'vaso', r = H / 2, cor = vaso ? '#b8623a' : '#e6e9eb', fundo = vaso ? 0.7 : 1;
        cil(r, r * fundo, L, [0, r, 0], cor, [0, 0, -Math.PI / 2]);
        cil(r * 0.85, r * 0.85, 0.3, [L / 2, r, 0], '#1b1411', [0, 0, Math.PI / 2]);
        if (!vaso) cil(r * 0.85, r * 0.85, 0.3, [-L / 2, r, 0], '#1b1411', [0, 0, Math.PI / 2]);
      } else {
        // Duas pedras de lado, uma atrás e a laje em cima, deixando a entrada livre na frente.
        bola(1, [-L * 0.33, H * 0.32, 0], [L * 0.17, H * 0.32, W * 0.42], '#7c8085');
        bola(1, [L * 0.33, H * 0.3, W * 0.03], [L * 0.17, H * 0.3, W * 0.4], '#8b8a83');
        bola(1, [0, H * 0.3, -W * 0.3], [L * 0.28, H * 0.3, W * 0.18], '#6b6f73');
        bola(1, [0, H * 0.78, 0], [L * 0.48, H * 0.22, W * 0.46], '#92959a', [0, 0.2, 0]);
        bola(1, [0, H * 0.25, -W * 0.05], [L * 0.2, H * 0.25, W * 0.2], '#26292b');
      }
      break;
    case 'aquecedor': {
      // Tubo de vidro com a resistência à vista e a tampa preta do termostato; deitado quando falta altura.
      const deitado = medidasNaAgua(ctx, o).deitado, c = deitado ? L : H, rot: Vet | undefined = deitado ? [0, 0, Math.PI / 2] : undefined;
      const em = (u: number): Vet => deitado ? [-(u - c / 2), 1.5, 0] : [0, u, 0];
      cil(0.7, 0.7, c * 0.6, em(c * 0.4), '#d9642f', rot);
      cil(1.3, 1.3, c * 0.8, em(c * 0.4), '#dff1f7', rot, 0.35);
      cil(1.5, 1.5, c * 0.2, em(c * 0.9), '#22262a', rot);
      m.push({ id, geo: { t: 'esfera', r: 0.5, ws: 10, hs: 8 }, mat: { cor: '#ff5a36', em: 0xc92a0c }, pos: deitado ? [em(c * 0.88)[0], 3, 0] : [0, c * 0.88, 1.5], mov: 'pisca' });
      break;
    }
    case 'sifao': {
      // Tubo largo e mangueira transparentes, para a água suja aparecer lá dentro, e o balde no chão.
      const s = sifaoDe(ctx, o), B = box(ctx, o);
      cil(2.4, 2.4, H, [0, H / 2, 0], '#bfe6f5', undefined, 0.35);
      cil(1.2, 2.5, 1.6, [0, H + 0.6, 0], '#2f7fd0');
      if (!s) break;
      const aqui = (q: number[]): Vet => [q[0] - B.cx, q[1] - o.y, q[2] - B.cz], y = -o.y;
      m.push({ id, geo: { t: 'tubo', pts: s.pts.map(aqui), raio: 0.9 }, mat: { cor: '#5fb7dc', op: 0.45 }, pos: [0, 0, 0] });
      const [bx, , bz] = aqui([s.balde.x, 0, s.balde.z]);
      m.push({ id, geo: { t: 'cilindro', rs: BALDE.d / 2, ri: BALDE.d * 0.4, h: BALDE.h, seg: 24, aberto: true }, mat: { cor: '#e0a13a', op: 0.6 }, pos: [bx, y + BALDE.h / 2, bz] });
      cil(BALDE.d * 0.43, BALDE.d * 0.4, BALDE.h * 0.4, [bx, y + BALDE.h * 0.2 + 0.3, bz], '#8d8a5a', undefined, 0.75);
      break;
    }
    case 'esponja':
      cil(4.6, 4.6, 1, [0, 0.5, 0], '#22262a');
      cil(4.2, 4.2, H * 0.5, [0, 1 + H * 0.25, 0], '#30414f');
      cil(1, 1, H * 0.5 - 1, [0, H * 0.75 + 0.5, 0], '#e6e9eb');
      break;
  }
  // Área de toque: folhas e galhos deixam muito vazio para o dedo acertar.
  m.push({ id, geo: { t: 'caixa', s: [L, H, W] }, mat: { cor: '#fff' }, pos: [0, H / 2, 0], invisivel: true });
  return m;
}
