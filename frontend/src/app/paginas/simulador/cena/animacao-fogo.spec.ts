import { calcular, medirChurrasqueira, type Projeto } from '../../../../dominio';
import { peca, projetoCom } from '../../../../dominio/auxiliar';
import { AnimacaoDaAgua } from './animacao';
import { animarCarvao, animarChama, animarFaisca, animarFumaca, BAFORADAS, FAISCAS, listarFogos } from './descricao-fogo';

const cena = (x = {}): Projeto => calcular(projetoCom(peca('f', 'churrasqueira', { x: 60, z: 40, ...x }))).projeto;

describe('fogo da churrasqueira', () => {
  it.each([{}, { rot: 90 }, { rot: 180 }, { rot: 270 }, { L: 60, W: 40, fgre: 2 }, { L: 200, W: 120 }])('carvão e chama ficam dentro do braseiro e abaixo da grelha: %o', x => {
    const p = cena(x), o = p.objs[0], m = medirChurrasqueira(o), [f] = listarFogos(p), deitada = +o.rot % 180 === 90;
    const [w, d] = deitada ? [m.W, m.L] : [m.L, m.W];
    for (let t = 0; t < 20; t += 0.37) for (let i = 0; i < f.carvoes; i++) for (const q of [animarCarvao(f, i, t), ...(i < f.chamas ? [animarChama(f, i, t)] : [])]) {
      expect(Math.abs(q.pos[0] - (60 + w / 2)) + q.escala[0]).toBeLessThanOrEqual(w / 2 - 10 + 1e-6);
      expect(Math.abs(q.pos[2] - (40 + d / 2)) + q.escala[2]).toBeLessThanOrEqual(d / 2 - 10 + 1e-6);
      expect(q.pos[1]).toBeGreaterThan(m.piso);
      expect(q.pos[1] + q.escala[1]).toBeLessThan(m.grelha);
      expect(q.escala[1]).toBeGreaterThan(0);
    }
  });

  it('a fumaça sai da grelha, não passa do teto e nasce e some sem dar pulo', () => {
    const p = cena({ fbase: 15, fpar: 20, fgre: 20 }), [f] = listarFogos(p), [g] = listarFogos(cena());
    expect(f.topo).toBe(260);
    expect(g.topo).toBe(g.grelha + 70);
    for (let t = 0; t < 30; t += 0.23) for (let i = 0; i < BAFORADAS; i++) {
      const { pos, escala } = animarFumaca(g, i, t), v = (pos[1] - g.grelha) / 70;
      expect(v).toBeGreaterThanOrEqual(-1e-9);
      expect(v).toBeLessThanOrEqual(1);
      if (v < 0.01 || v > 0.99) expect(escala[0]).toBeLessThan(0.3);
    }
  });

  it('a faísca sobe da brasa e encolhe', () => {
    const [f] = listarFogos(cena());
    for (let i = 0; i < FAISCAS; i++) { const q = animarFaisca(f, i, 3); expect(q.pos[1]).toBeGreaterThanOrEqual(f.leito); expect(q.escala[0]).toBeGreaterThanOrEqual(0); }
  });

  it('só pede quadros quando há churrasqueira, e desligar apaga o fogo', () => {
    const a = new AnimacaoDaAgua();
    a.montar(projetoCom(peca('b', 'bancada')));
    expect(a.ativa).toBe(false);
    a.montar(cena());
    expect(a.ativa).toBe(true);
    a.avancar(1.5);
    a.limpar();
    expect(a.ativa).toBe(false);
    a.destruir();
  });
});
