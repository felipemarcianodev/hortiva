import { calcular, circuitoDaAgua, kitDeFiltro, type Projeto } from '../../../../dominio';
import { peca, projetoCom } from '../../../../dominio/auxiliar';
import { AnimacaoDaAgua } from './animacao';
import { cardumes, correntes, MAX_PEIXES, numeroDePeixes, pontoNoCaminho, posicaoDaGota, posicaoDoPeixe, superficieDaPeca, type Corrente } from './descricao-animacao';
import { agruparPartes, descreverCano, descreverPeca } from './descricao';

const pronto = (p: Projeto): Projeto => calcular(p).projeto;
const fluxo = (p: Projeto): Corrente[] => correntes(p, circuitoDaAgua(p));

describe('peixes da animação', () => {
  it('um a cada 15 L (de 1 a 8), ou o número escolhido na peça', () => {
    const n = (t: 'aquario' | 'tanque' | 'tambor', x = {}) => numeroDePeixes(projetoCom(peca('a', t, x)).objs[0]);
    expect([n('aquario'), n('tanque'), n('aquario', { vol: 5 }), n('tambor')]).toEqual([3, 8, 1, 0]);
    expect([n('aquario', { peixes: 0 }), n('aquario', { peixes: 12 }), n('aquario', { peixes: 999 }), n('aquario', { peixes: '' })]).toEqual([0, 12, MAX_PEIXES, 3]);
  });

  it.each([0, 90])('nadam sempre dentro da água, com a peça girada em %i°', rot => {
    const p = pronto(projetoCom(peca('t', 'tanque', { x: 20, z: 20, rot, rod: 'ind50', peixes: 12 })));
    const [c] = cardumes(p), o = p.objs[0], [w, d] = rot ? [42, 132] : [132, 42], cx = o.x + (rot ? 24 : 69), cz = o.z + (rot ? 69 : 24);
    for (let i = 0; i < c.n; i++) for (let t = 0; t < 120; t += 1.7) {
      const { pos, giro } = posicaoDoPeixe(c, i, t);
      expect(Math.abs(pos[0] - cx)).toBeLessThanOrEqual(w / 2 - c.tamanho / 2);
      expect(Math.abs(pos[2] - cz)).toBeLessThanOrEqual(d / 2 - c.tamanho / 2);
      expect(pos[1]).toBeGreaterThan(7.5 + 3);
      expect(pos[1]).toBeLessThan(7.5 + 3 + 22);
      expect(isFinite(giro)).toBe(true);
    }
  });

  it('bloco com dois tanques: um cardume em cada um, sem peixe na faixa', () => {
    const p = pronto(projetoCom(peca('t', 'tanque', { L: 116, W: 40, H: 40, ntq: 2, faixa: 16, peixes: 5 }))), c = cardumes(p);
    expect(c.map(x => x.n)).toEqual([3, 2]);
    expect(c.map(x => x.centro[0] - p.objs[0].x)).toEqual([25, 91]);
  });

  it('sem espaço para nadar, o tanque fica sem peixes', () => {
    expect(cardumes(pronto(projetoCom(peca('t', 'tanque', { esp: 23 }))))).toEqual([]);
  });
});

describe('água da animação', () => {
  it('filtro em pilha: canos, queda no recipiente e seis pingos por bandeja', () => {
    const p = pronto(kitDeFiltro(projetoCom(), 'vertical')), cs = fluxo(p);
    expect(cs.filter(c => !c.cai)).toHaveLength(2);
    expect(cs.filter(c => c.cai)).toHaveLength(2 + 3 * 6);
    const volta = p.objs.find(o => o.name === 'Volta ao tanque')!, queda = cs.find(c => c.cai && c.pecaId === volta.id)!;
    expect(queda.pts[1][1]).toBe(superficieDaPeca(p, p.objs[0]));
    expect(cs.every(c => c.n >= 2 && c.n <= 120)).toBe(true);
  });

  it('água parada não tem gotas; no chuveiro, a queda para na altura da peça', () => {
    expect(fluxo(pronto(projetoCom(peca('t', 'tanque'), peca('c', 'caixa', { z: 100 }), peca('k', 'cano', { de: 't', para: 'c' }))))).toEqual([]);
    const p = pronto(projetoCom(peca('t', 'tanque'), peca('c', 'caixa', { z: 100 }), peca('k', 'cano', { de: 't', para: 'c' }), peca('q', 'bomba', { em: 't', vz: 2000 }), peca('s', 'chuveiro', { cano: 'k', alt: 30 })));
    const q = fluxo(p).find(c => c.cai)!;
    expect(q.pts[0][1] - q.pts[1][1]).toBe(30);
  });

  it('superfície: aquário, sementeira e o topo das demais peças', () => {
    const p = projetoCom(peca('a', 'aquario'), peca('s', 'sementeira'), peca('b', 'tambor'));
    expect(p.objs.map(o => superficieDaPeca(p, o))).toEqual([25.5, 9, 93]);
  });

  it('a gota anda no sentido da água, volta ao começo e acelera na queda', () => {
    const c: Corrente = { pecaId: 'k', pts: [[0, 0, 0], [10, 0, 0], [10, 10, 0]], comprimento: 20, n: 4, raio: 1, velocidade: 10, cai: false };
    expect(pontoNoCaminho(c, 0.75)).toEqual([10, 5, 0]);
    expect(pontoNoCaminho(c, 2)).toEqual([10, 10, 0]);
    expect(posicaoDaGota(c, 0, 0.5)).toEqual([5, 0, 0]);
    expect(posicaoDaGota(c, 1, 0)).toEqual([5, 0, 0]);
    expect(posicaoDaGota(c, 0, 2)).toEqual([0, 0, 0]);
    expect(posicaoDaGota({ ...c, cai: true }, 0, 1)).toEqual([5, 0, 0]);
  });

  it('com a animação ligada, o cano e o tanque ficam translúcidos', () => {
    const r = calcular(kitDeFiltro(projetoCom(), 'vertical')), { o, r: rt } = r.pipes[0], base = { selId: null, soEmCotacao: false };
    expect(descreverCano(r.projeto, o, rt, base).malhas[0].mat.op).toBe(1);
    expect(descreverCano(r.projeto, o, rt, { ...base, verAgua: true }).malhas[0].mat.op).toBe(0.35);
    const t = r.projeto.objs[0], paredes = (x: object) => descreverPeca(r.projeto, t, agruparPartes(r).get(t.id)!, { ...base, ...x }).malhas[0].mat.op;
    expect([paredes({}), paredes({ verAgua: true })]).toEqual([undefined, 0.4]);
  });
});

describe('malhas da animação', () => {
  it('uma malha para os peixes e outra para as gotas; limpar esvazia e deixa de estar ativa', () => {
    const a = new AnimacaoDaAgua();
    expect(a.ativa).toBe(false);
    a.montar(pronto(kitDeFiltro(projetoCom(), 'horizontal')));
    a.avancar(1.5);
    expect(a.ativa).toBe(true);
    expect(a.grupo.children).toHaveLength(2);
    a.montar(projetoCom(peca('b', 'bancada')));
    expect(a.ativa).toBe(false);
    a.avancar(2);
    a.destruir();
    expect(a.grupo.children).toHaveLength(0);
  });
});
