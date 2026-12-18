import { peca, projetoCom } from './auxiliar';
import { best, pecasDaCotacao, priceOf, subconjuntoDaCotacao } from './cotacao';

const base = () => projetoCom(
  peca('o1', 'caixa', { st: 1 }), peca('o2', 'tambor', { st: 3 }), peca('o3', 'cano', { de: 'o2', para: 'o1' }),
  peca('o4', 'bomba', { em: 'o2', st: 1 }), peca('o5', 'luz', { sobre: 'o1' }), peca('o6', 'timer', { cano: 'o3' }),
);

describe('cotação', () => {
  it('sem modo, cota tudo menos os canos', () => {
    expect(pecasDaCotacao(base()).map(o => o.id)).toEqual(['o1', 'o2', 'o4', 'o5', 'o6']);
  });
  it('no modo st1 cota só as peças em cotação', () => {
    const p = base(); p.quotes.mode = 'st1';
    expect(pecasDaCotacao(p).map(o => o.id)).toEqual(['o1', 'o4', 'o5', 'o6']);
  });
  it('no modo custom usa os ids escolhidos e puxa os dependentes', () => {
    const p = base(); p.quotes.mode = 'custom'; p.quotes.ids = ['o2'];
    expect(pecasDaCotacao(p).map(o => o.id)).toEqual(['o2']);
    expect(subconjuntoDaCotacao(p).map(o => o.id)).toEqual(['o2', 'o3', 'o4', 'o6']);
  });
  it('sem modo, o subconjunto é o projeto inteiro', () => {
    expect(subconjuntoDaCotacao(base())).toHaveLength(6);
  });
  it('priceOf ignora vazio e não positivo; best pega o menor', () => {
    const p = base(); p.quotes.prices['x'] = ['10', 0, 7.5];
    expect(priceOf(p, 'x')).toEqual([10, null, 7.5]);
    expect(best(p, 'x')).toBe(7.5);
    expect(best(p, 'inexistente')).toBeNull();
  });
});
