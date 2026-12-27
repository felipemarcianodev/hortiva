/** Descrição pura (sem three.js) das plantas do canteiro: folhas, pétalas, frutos e o tronco, reunidos por cor. */
import { hortaDe } from '../../../../dominio';
import type { Contexto, Peca, Pe } from '../../../../dominio';
import type { MalhaDesc, Vet } from './descricao';
import { semente, type Folha } from './descricao-aquario';

export interface Bola { c: Vet; r: number }
const VERDE = '#4f9a3c', ESCURO = '#2f7038', HASTE = '#5f8f3a', MIOLO = '#e8b021';

/** Junta folhas e bolas por cor, para cada cor virar uma malha só. */
class Desenho {
  readonly folhas = new Map<string, Folha[]>();
  readonly bolas = new Map<string, Bola[]>();
  folha(cor: string, f: Folha): void { const l = this.folhas.get(cor); if (l) l.push(f); else this.folhas.set(cor, [f]); }
  bola(cor: string, c: Vet, r: number): void { const l = this.bolas.get(cor); if (l) l.push({ c, r }); else this.bolas.set(cor, [{ c, r }]); }
}

function desenharPe(d: Desenho, p: Pe, chave: number): void {
  const s = (k: number): number => semente(chave * 31.7 + k), volta = Math.PI * 2, R = p.larg / 2, { x, z, h } = p;
  /** Roda de `n` folhas em volta de um ponto. */
  const roda = (cor: string, em: Vet, n: number, comp: number, larg: number, inc: number, curva: number, gira = 0): void => {
    for (let i = 0; i < n; i++) d.folha(cor, { base: em, comp: comp * (0.85 + 0.15 * s(i + gira)), larg, giro: gira + volta * i / n, inc, curva });
  };
  /** Haste do chão até a ponta, afastada `r` do meio; devolve a ponta. */
  const haste = (i: number, r: number, alt: number, cor = HASTE, larg = 0.7): Vet => {
    const a = s(i) * volta, hx = x + Math.cos(a) * r, hz = z - Math.sin(a) * r;
    d.folha(cor, { base: [hx, 0, hz], comp: alt, larg, giro: a, inc: 0, curva: 0 });
    return [hx, alt, hz];
  };
  const flor = (em: Vet, petala: string, miolo: string, raio: number, n: number, i: number): void => {
    roda(petala, em, n, raio, raio * 1.1, 1.05, 0.5, i);
    d.bola(miolo, [em[0], em[1] + raio * 0.12, em[2]], raio * 0.34);
  };
  switch (p.especie) {
    case 'alface': case 'roxa': {
      const [fora, dentro] = p.especie === 'alface' ? ['#4c9434', '#7cb84a'] : ['#6a2540', '#8f3d58'];
      roda(fora, [x, 0.3, z], 7, R, R * 0.95, 0.95, 0.45, s(1) * volta);
      roda(dentro, [x, 0.6, z], 6, Math.min(h, R * 0.95), R * 0.8, 0.45, 0.4, s(2) * volta);
      roda(dentro, [x, 0.8, z], 4, Math.min(h * 0.8, R * 0.7), R * 0.6, 0.1, 0.2, s(3) * volta);
      break;
    }
    case 'cebolinha':
      for (let i = 0; i < 16; i++) d.folha('#3f8f45', { base: [x + (s(i) - 0.5) * R * 0.7, 0, z + (s(i + 40) - 0.5) * R * 0.7], comp: h * (0.7 + 0.3 * s(i + 20)), larg: 0.9, giro: s(i + 60) * volta, inc: 0.05 + 0.18 * s(i + 80), curva: 0.2 });
      break;
    case 'couve':
      d.folha('#8fae7c', { base: [x, 0, z], comp: h * 0.55, larg: 1.6, giro: 0, inc: 0, curva: 0 });
      [0.18, 0.35, 0.52].forEach((u, i) => roda(i === 2 ? '#5c9a78' : '#3f7f63', [x, h * u, z], 5, Math.min(R * 1.05, h * 0.45), R * 0.75, 0.9 - 0.28 * i, 0.35, i * 0.7 + s(9) * volta));
      break;
    case 'tagete': case 'margarida': case 'zinia': {
      const [petala, miolo, raio, n] = p.especie === 'tagete' ? ['#f08a1d', '#c65a10', 3, 9] as const : p.especie === 'margarida' ? ['#ffffff', MIOLO, 3.2, 10] as const : [['#e0457b', '#d6336c', '#f06fa0'][Math.floor(s(5) * 3)], MIOLO, 3.4, 9] as const;
      roda(VERDE, [x, 0.3, z], 8, Math.min(R, h * 0.5), 3.2, 0.7, 0.4, s(1) * volta);
      for (let i = 0; i < 5; i++) {
        const t = haste(i + 10, R * 0.55 * Math.sqrt(s(i + 15)), (h - raio * 0.6) * (0.68 + 0.32 * s(i + 25)));
        roda(VERDE, [t[0], t[1] * 0.5, t[2]], 2, 5, 1.8, 0.8, 0.4, i);
        flor(t, petala, miolo, raio, n, i);
      }
      break;
    }
    case 'lavanda':
      roda('#7d9b78', [x, 0.2, z], 12, h * 0.45, 0.9, 0.45, 0.3, s(1) * volta);
      for (let i = 0; i < 9; i++) {
        const t = haste(i + 10, R * 0.6 * Math.sqrt(s(i + 30)), h * (0.75 + 0.25 * s(i + 50)), '#7d9b78', 0.5);
        for (let k = 0; k < 4; k++) d.bola(k % 2 ? '#8d6cc9' : '#7351b5', [t[0], t[1] - 1 - k * 1.7, t[2]], 1.15 - 0.1 * Math.abs(1.5 - k));
      }
      break;
    case 'morango':
      roda(ESCURO, [x, 0.4, z], 9, Math.min(R, h), 6, 0.6, 0.6, s(1) * volta);
      for (let i = 0; i < 6; i++) { const a = volta * i / 6 + s(2), r = R * 0.72; d.bola('#d8202f', [x + Math.cos(a) * r, 2.2 + s(i) * 2, z + Math.sin(a) * r], 1.7); }
      for (let i = 0; i < 2; i++) flor(haste(i + 70, R * 0.4, h * 0.85), '#ffffff', MIOLO, 1.8, 5, i);
      break;
    case 'pimenta': case 'tomate': {
      const alto = p.especie === 'tomate', andares = alto ? Math.max(3, Math.round(h / 12)) : 4, raio = alto ? 1.6 : 1;
      // O tomateiro sobe amarrado numa estaca.
      d.folha(alto ? '#a9763f' : HASTE, { base: [x, 0, z], comp: h * 0.97, larg: alto ? 2.2 : 1.4, giro: s(3) * volta, inc: 0, curva: 0 });
      for (let k = 0; k < andares; k++) {
        const y = h * (0.15 + 0.75 * k / andares), abre = R * (1 - 0.35 * k / andares);
        roda(k % 2 ? VERDE : ESCURO, [x, y, z], 5, Math.min(abre, h * 0.35), abre * 0.55, 0.95, 0.5, k * 0.9 + s(4) * volta);
        for (let i = 0; i < 3; i++) {
          const a = volta * i / 3 + k * 1.3, r = abre * 0.55, cor = (i + k) % 4 === 3 ? '#e8a32a' : '#d92b2b';
          d.bola(cor, [x + Math.cos(a) * r, y + raio, z + Math.sin(a) * r], raio);
        }
      }
      break;
    }
    case 'limao': {
      // Copa em bola: folhas saindo de pontos espalhados na casca, com os limões por fora.
      const rc = Math.min(R, h * 0.32), cy = h - rc;
      for (let i = 0; i < 170; i++) {
        const u = 2 * (i + 0.5) / 170 - 1, a = i * 2.39996, q = Math.sqrt(1 - u * u) * rc * 0.72;
        d.folha(i % 3 ? ESCURO : VERDE, { base: [x + Math.cos(a) * q, cy + u * rc * 0.72, z - Math.sin(a) * q], comp: rc * 0.32, larg: rc * 0.26, giro: a, inc: Math.min(1.45, Math.acos(u) * 0.8), curva: 0.4 });
      }
      for (let i = 0; i < 14; i++) {
        const u = 1.5 * (i + 0.5) / 14 - 0.9, a = i * 2.39996 + 0.6, q = Math.sqrt(Math.max(0, 1 - u * u)) * rc * 0.9;
        d.bola(i % 4 ? '#f2d21b' : '#a9c93a', [x + Math.cos(a) * q, cy + u * rc * 0.9, z - Math.sin(a) * q], 2.4);
      }
      break;
    }
  }
}

/** Malhas das plantas de um canteiro. São fantasmas: o toque passa por elas e pega a peça de verdade. */
export function malhasDaHorta(ctx: Contexto, o: Peca): MalhaDesc[] {
  const { y, pes } = hortaDe(ctx, o), d = new Desenho(), alto = Math.max(0, ...pes.map(p => p.h));
  pes.forEach((p, i) => desenharPe(d, p, i + 1));
  const comum = { id: o.id, pos: [0, y, 0] as Vet, fantasma: true, semContorno: true, mov: 'balanca' as const, altMov: alto };
  const out: MalhaDesc[] = [...d.folhas].map(([cor, folhas]) => ({ ...comum, geo: { t: 'folhas', folhas }, mat: { cor } }));
  for (const [cor, bolas] of d.bolas) out.push({ ...comum, geo: { t: 'bolas', bolas }, mat: { cor } });
  for (const p of pes) if (p.especie === 'limao') {
    const topo = p.h - Math.min(p.larg / 2, p.h * 0.32) * 0.9;
    out.push({ ...comum, geo: { t: 'tubo', pts: [[p.x, 0, p.z], [p.x + 1, topo * 0.5, p.z], [p.x, topo, p.z]], raio: 1.8 }, mat: { cor: '#7a5533' } });
  }
  return out;
}
