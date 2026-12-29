/** Desenho da bacia (sem three.js): casco afunilado com aba, a água ou a terra e a areia redonda do fundo. */
import { AREIAS, medirAbertura, medirBacia, PLASTICO, porId, type Contexto, type Parte, type Peca } from '../../../../dominio';
import type { MalhaDesc, Vet } from './descricao';

const CASCO = '#4a6b7c';
type Forma = { L: number; W: number; h: number; y: number; afina: number; aberto?: boolean };

/** Cilindro que afina para baixo, esticado na largura quando a bacia é oval. */
const descreverTronco = (id: string, { L, W, h, y, afina, aberto }: Forma, mat: MalhaDesc['mat']): MalhaDesc =>
  ({ id, geo: { t: 'cilindro', rs: L / 2, ri: L / 2 * afina, h, seg: 40, aberto }, mat, pos: [0, y, 0], esc: [1, 1, W / L] });

export function descreverBacia(id: string, p: Parte, { ver, enfeite }: { ver: boolean; enfeite: boolean }): MalhaDesc[] {
  const [L, H, W] = p.size as Vet, y = (p.pos as Vet)[1], afina = +(p['afina'] as number);
  if (p.k !== 'bacia') return [{ ...descreverTronco(id, { L, W, h: H, y, afina }, p.k === 'terra' ? { cor: '#5b3a22' } : { cor: '#3aa0d8', op: enfeite ? 0.2 : 0.45 }), semContorno: true }];
  const mat = { cor: CASCO, op: ver ? 0.45 : 1, doisLados: true }, aba = 2 * PLASTICO.aba, fora = { L: L + aba, W: W + aba };
  return [
    // Sem contorno na parede: visto de cima, ele cobriria a água e os peixes da bacia selecionada.
    { ...descreverTronco(id, { L, W, h: H, y, afina, aberto: true }, mat), semContorno: true },
    descreverTronco(id, { L: L * afina, W: W * afina, h: PLASTICO.e, y: PLASTICO.e / 2, afina: 1 }, mat),
    // Aba: um anel quase deitado e a beirada que desce dele.
    descreverTronco(id, { L, W, h: 0.5, y: H - 0.25, afina: fora.L / L, aberto: true }, mat),
    descreverTronco(id, { ...fora, h: 1.8, y: H - 1.4, afina: 1, aberto: true }, mat),
  ];
}

/** Areia que acompanha o fundo redondo. */
export function descreverAreiaBacia(ctx: Contexto, o: Peca, p: Parte): MalhaDesc {
  const h = porId(ctx, o.em)!, m = medirBacia(h), alt = (p.size as Vet)[1], topo = medirAbertura(m, alt), girada = +h.rot === 90 || +h.rot === 270;
  const [L, W] = girada ? [m.W, m.L] : [m.L, m.W];
  return descreverTronco(o.id, { L: L * topo - 0.4, W: W * topo - 0.4, h: alt, y: (p.pos as Vet)[1], afina: m.afina / topo }, { cor: (AREIAS[o.cor] ?? AREIAS['clara'])[1] });
}
