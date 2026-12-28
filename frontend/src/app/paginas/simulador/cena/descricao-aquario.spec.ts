import { Group, type Mesh } from 'three';
import { aguasDe, box, calcular, ESPECIES, TOCAS, type Projeto } from '../../../../dominio';
import { peca, projetoCom } from '../../../../dominio/auxiliar';
import { AnimacaoDaAgua } from './animacao';
import { iniciarArrastePeca, moverPeca, patchDoArraste, type Raio } from './arraste';
import { adicionarDescricao } from './construtor';
import { agruparPartes, descreverPeca, transformacaoDoGrupo } from './descricao';
import { balanco, bolhas, cardumes, correntesDoSifao, deriva, posicaoDaBolha } from './descricao-animacao';
import { folhasDaLemna, folhasDaPlanta } from './descricao-aquario';
import { Materiais } from './materiais';

const tanque = { L: 50, W: 50, H: 50, esp: 3, x: 10, z: 10, peixes: 4 };
const montar = (...ps: any[]) => calcular(projetoCom(peca('q', 'tanque', tanque), ...ps));

describe('desenho das peças de dentro da água', () => {
  it.each(Object.keys(ESPECIES).filter(e => e !== 'lemna'))('%s: folhas sempre iguais e dentro do espaço da planta', e => {
    const f = folhasDaPlanta(e, 20, 20, 25, 2);
    expect(f).toEqual(folhasDaPlanta(e, 20, 20, 25, 2));
    expect(f.length).toBeLessThanOrEqual(1500);
    const g = new Group(), r = montar(peca('a', 'plantagua', { em: 'q', especie: e, n: 2 })), o = r.projeto.objs[1];
    adicionarDescricao(g, descreverPeca(r.projeto, o, agruparPartes(r).get('a')!, { selId: null, soEmCotacao: false }), new Materiais());
    const m = g.children.find(x => x.userData['mov'] === 'balanca') as Mesh;
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!, B = box(r.projeto, o);
    // Folga da largura da folha, que não conta no alcance da fita.
    expect(Math.max(b.max.x, b.max.z, -b.min.x, -b.min.z)).toBeLessThanOrEqual(B.w / 2 + 2.6);
    expect(b.max.y).toBeLessThanOrEqual(B.y1 - B.y0 + 0.1);
  });

  it('a lemna cobre mais folhas quando a cobertura sobe, com teto', () => {
    expect(folhasDaLemna(44, 44, 0.5).length).toBeGreaterThan(folhasDaLemna(44, 44, 0.2).length);
    expect(folhasDaLemna(300, 200, 1).length).toBe(1500);
  });

  it.each([...Object.keys(TOCAS).map(tipo => ['toca', { tipo }]), ['tronco', {}], ['aquecedor', {}], ['esponja', {}], ['sifao', {}], ['areia', {}]] as any[])('%s %j tem malhas da própria peça', (t, x) => {
    const r = montar(peca('a', t, { em: 'q', ...x })), ms = descreverPeca(r.projeto, r.projeto.objs[1], agruparPartes(r).get('a')!, { selId: null, soEmCotacao: false }).malhas;
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every(m => m.id === 'a')).toBe(true);
    expect(ms.some(m => m.invisivel)).toBe(t !== 'areia');
  });

  it('o giro do tronco vira o grupo', () => {
    const r = montar(peca('a', 'tronco', { em: 'q', giro: 90 }));
    expect(transformacaoDoGrupo(r.projeto, r.projeto.objs[1])!.rotY).toBeCloseTo(Math.PI / 2);
  });
});

describe('animação de dentro da água', () => {
  it('as bolhas sobem da esponja até a superfície', () => {
    const p = montar(peca('a', 'esponja', { em: 'q', px: 50, pz: 50 })).projeto, [b] = bolhas(p), [v] = aguasDe(p, p.objs[0]);
    for (let i = 0; i < b.n; i++) for (let t = 0; t < 20; t += 0.7) {
      const { pos } = posicaoDaBolha(b, i, t);
      expect(pos[1]).toBeGreaterThanOrEqual(b.base[1] - 0.01);
      expect(pos[1]).toBeLessThanOrEqual(v.fundo + v.agua + 0.01);
    }
  });

  it('no sifão, a água e a sujeira vão do fundo do tanque até o balde', () => {
    const p = montar(peca('a', 'sifao', { em: 'q' })).projeto, { agua, sujeira } = correntesDoSifao(p), [v] = aguasDe(p, p.objs[0]);
    expect([agua.length, sujeira.length]).toEqual([1, 6]);
    for (const c of [...agua, ...sujeira]) {
      expect(c.pts[0][1]).toBeGreaterThan(v.fundo);
      expect(c.pts[0][1]).toBeLessThan(v.fundo + 4);
      expect(c.pts.at(-1)![1]).toBeLessThan(28);
    }
    const an = new AnimacaoDaAgua(); an.montar(p); an.avancar(1);
    expect(an.ativa).toBe(true);
    an.destruir();
  });

  it('o pé da planta fica parado, a ponta balança pouco e a lemna deriva pouco', () => {
    expect(balanco(3, 0, 2, 20, 5, 1).every(d => Math.abs(d) === 0)).toBe(true);
    for (let t = 0; t < 30; t += 0.9) {
      expect(Math.hypot(...balanco(3, 20, 2, 20, t, 1))).toBeLessThanOrEqual(2);
      expect(Math.hypot(...deriva(4, 5, t))).toBeLessThanOrEqual(1.1);
    }
  });

  it('a areia sobe o fundo onde os peixes nadam', () => {
    const [sem] = cardumes(montar().projeto), [com] = cardumes(montar(peca('a', 'areia', { em: 'q', alt: 6 })).projeto);
    expect(com.centro[1]).toBeGreaterThan(sem.centro[1]);
    expect(com.meio[1]).toBeLessThan(sem.meio[1]);
  });

  it('mexe as folhas da cena, pisca a luz e para quando limpa', () => {
    const r = montar(peca('a', 'plantagua', { em: 'q' }), peca('l', 'plantagua', { em: 'q', especie: 'lemna' }), peca('w', 'aquecedor', { em: 'q' }), peca('e', 'esponja', { em: 'q' }));
    const raiz = new Group(), partes = agruparPartes(r), an = new AnimacaoDaAgua();
    r.projeto.objs.forEach(o => adicionarDescricao(raiz, descreverPeca(r.projeto, o, partes.get(o.id)!, { selId: null, soEmCotacao: false, verAgua: true }), new Materiais()));
    an.montar(r.projeto, raiz);
    expect(an.ativa).toBe(true);
    const mov = raiz.children.filter(x => x.userData['mov']) as Mesh[], foto = (): string => mov.map(m => [...m.geometry.getAttribute('position').array].join() + m.scale.x).join('|');
    expect(mov.map(m => m.userData['mov']).sort()).toEqual(['balanca', 'boia', 'pisca']);
    an.avancar(1); const a = foto();
    an.avancar(2); expect(foto()).not.toBe(a);
    an.avancar(1); expect(foto()).toBe(a);
    an.destruir();
    expect(an.ativa).toBe(false);
  });
});

describe('arraste dentro da água', () => {
  const raio = (x: number, z: number, id: string): Raio => ({ plano: () => [x, 0, z], acertos: () => [{ id, fantasma: false, ponto: [x, 0, z] }], faceDe: () => null, vertical: () => null, telaY: () => 0, clienteY: 0 });
  const arrastar = (p: Projeto, x: number, z: number, id: string) => {
    const o = p.objs.find(k => k.id === 'a')!, B = box(p, o), st = iniciarArrastePeca(p, o, [B.cx, B.y0, B.cz]);
    expect(moverPeca(p, o, st, raio(x, z, id)).moveu).toBe(true);
    return o;
  };

  it('segue o ponteiro e não passa da parede', () => {
    const p = montar(peca('a', 'toca', { em: 'q' })).projeto, o = arrastar(p, 35, 35, 'q');
    expect([o.px, o.pz]).toEqual([50, 50]);
    expect(arrastar(p, 500, -90, 'q')).toMatchObject({ em: 'q', px: 100, pz: 0 });
    expect(Object.keys(patchDoArraste(o, iniciarArrastePeca(p, o, [0, 0, 0])))).toEqual(['em', 'tq', 'px', 'pz']);
  });

  it('passa para outro aquário e para o segundo tanque do bloco', () => {
    const p = calcular(projetoCom(peca('q', 'aquario', { x: 0, z: 0 }), peca('b', 'tanque', { L: 116, W: 40, H: 40, ntq: 2, faixa: 16, x: 100, z: 100 }), peca('a', 'plantagua', { em: 'q' }))).projeto;
    expect(arrastar(p, 195, 120, 'b')).toMatchObject({ em: 'b', tq: 2 });
  });
});

it('o cimento fica translúcido quando a peça selecionada está dentro dele, e a água clareia', () => {
  const r = montar(peca('a', 'tronco', { em: 'q' })), ver = (selId: string | null, k: number | undefined) => descreverPeca(r.projeto, r.projeto.objs[0], agruparPartes(r).get('q')!, { selId, soEmCotacao: false }).malhas.some(m => m.mat.op === k);
  expect([ver('a', 0.4), ver('q', 0.4), ver(null, 0.2)]).toEqual([true, false, true]);
});
