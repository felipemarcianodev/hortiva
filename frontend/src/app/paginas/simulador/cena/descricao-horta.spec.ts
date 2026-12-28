import { Group, type Mesh } from 'three';
import { calcular, PLANTAS_DA_HORTA } from '../../../../dominio';
import { peca, projetoCom } from '../../../../dominio/auxiliar';
import { AnimacaoDaAgua } from './animacao';
import { adicionarMalha } from './construtor';
import { malhasDaHorta } from './descricao-horta';
import { Materiais } from './materiais';

const canteiro = (extra: Record<string, unknown> = {}) => { const p = calcular(projetoCom(peca('c', 'caixa', { L: 200, W: 60, H: 35, x: 10, z: 10, ...extra }))).projeto; return { p, o: p.objs[0] }; };
const montar = (extra?: Record<string, unknown>) => {
  const { p, o } = canteiro(extra), g = new Group(), mats = new Materiais();
  malhasDaHorta(p, o).forEach(m => adicionarMalha(g, m, mats));
  return { p, g };
};

describe('plantas do canteiro na cena', () => {
  it.each(['', 'morango', 'tomate', 'pimenta', 'limao'])('fruta "%s": pontos válidos, dentro da altura, e o toque passa pelas plantas', fruta => {
    const { g } = montar({ fruta });
    expect(g.children.length).toBeGreaterThan(5);
    const maior = Math.max(...Object.values(PLANTAS_DA_HORTA).map(x => x.alt));
    for (const m of g.children as Mesh[]) {
      const q = m.geometry.getAttribute('position').array;
      expect(m.userData['ghost']).toBe(1);
      for (let i = 0; i < q.length; i++) if (!Number.isFinite(q[i])) throw new Error('ponto inválido');
      for (let i = 1; i < q.length; i += 3) if (q[i] > maior + 1) throw new Error('planta alta demais');
    }
  });
  it('só terra: nenhuma malha', () => { expect(montar({ horta: 'nada' }).g.children).toHaveLength(0); });
  it('balançam juntas: pontos iguais em malhas diferentes andam o mesmo tanto', () => {
    const { p, g } = montar({ horta: 'flores' }), a = new AnimacaoDaAgua(), antes = g.children.map(m => Float32Array.from((m as Mesh).geometry.getAttribute('position').array));
    a.montar(p, g);
    expect(a.ativa).toBe(true);
    a.avancar(3);
    let mexeu = 0;
    g.children.forEach((m, k) => { const q = (m as Mesh).geometry.getAttribute('position').array; for (let i = 0; i < q.length; i++) mexeu = Math.max(mexeu, Math.abs(q[i] - antes[k][i])); });
    expect(mexeu).toBeGreaterThan(0.2);
    expect(mexeu).toBeLessThanOrEqual(1.6);
    expect(new Set(g.children.map(m => m.userData['altMov'])).size).toBe(1);
    a.destruir();
  });
});
