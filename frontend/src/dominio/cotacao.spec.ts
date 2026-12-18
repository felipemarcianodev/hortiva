import { peca, projetoCom } from './auxiliar';
import { best, pecasDaCotacao, precosParaExportar, priceOf, quotesParaImportar, resumoDaCotacao, subconjuntoDaCotacao } from './cotacao';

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

describe('resumo da cotação', () => {
  it('soma por loja, acha o melhor total e a loja mais barata entre as completas', () => {
    const p = projetoCom(peca('o1', 'caixa', { st: 1 }));
    const r0 = resumoDaCotacao(p, {});
    expect(r0.lojaMaisBarata).toBeNull();
    expect(r0.totais).toEqual([0, 0, 0]);
    expect(r0.titulo).toBe('Cotações: todas as peças');
    const precos = Object.fromEntries(r0.linhas.map((l, i) => [l.item.key, [10, i % 2 ? 5 : null, 20]]));
    const r = resumoDaCotacao(p, precos, ['A', 'B', 'C']);
    expect(r.totalDeItens).toBe(r0.linhas.length);
    expect(r.cotados[0]).toBe(r.totalDeItens);
    expect(r.cotados[1]).toBeLessThan(r.totalDeItens);
    expect(r.lojaMaisBarata).toBe(0);
    expect(r.melhorTotal).toBeLessThanOrEqual(r.totais[0]);
    expect(r.porStatus[0]).toBe(1);
  });
  it('título do modo escolhidas usa o singular e o plural', () => {
    const p = base(); p.quotes.mode = 'custom'; p.quotes.ids = ['o1'];
    expect(resumoDaCotacao(p, {}).titulo).toBe('Cotações: 1 peça escolhida');
    p.quotes.ids = ['o1', 'o2'];
    expect(resumoDaCotacao(p, {}).titulo).toBe('Cotações: 2 peças escolhidas');
    p.quotes.mode = 'st1';
    expect(resumoDaCotacao(p, {}).titulo).toBe('Cotações: peças em cotação');
  });
  it('preço inválido não conta como cotado', () => {
    const p = projetoCom(peca('o1', 'caixa'));
    const chave = resumoDaCotacao(p, {}).linhas[0].item.key;
    const r = resumoDaCotacao(p, { [chave]: ['abc', 0, '7,5'] });
    expect(r.cotados).toEqual([0, 0, 0]);
  });
});

describe('precosParaExportar e quotesParaImportar', () => {
  it('exporta os nomes e os preços das chaves, com vazio onde não há preço', () => {
    const q = precosParaExportar(['a', 'b'], ['Casa', ' ', 'Atacado'], { a: [1.5, null, 3] });
    expect(q).toEqual({ stores: ['Casa', 'Loja 2', 'Atacado'], prices: { a: [1.5, '', 3], b: ['', '', ''] } });
  });
  it('completa as lojas que faltam com o nome padrão', () => {
    expect(precosParaExportar([], [], {}).stores).toEqual(['Loja 1', 'Loja 2', 'Loja 3']);
  });
  it('lê o quotes do protótipo: normaliza textos, descarta chave sem preço e preço inválido', () => {
    const q = quotesParaImportar({ stores: ['A', '', 7], prices: { x: ['10', '', 0], y: ['', '', ''], z: [3.5, 'abc', null], w: 'ruim' }, mode: 'all' });
    expect(q).toEqual({ stores: ['A', 'Loja 2', 'Loja 3'], prices: { x: [10, '', ''], z: [3.5, '', ''] } });
  });
  it('sem quotes devolve null; quotes vazio devolve só os nomes', () => {
    expect(quotesParaImportar(undefined)).toBeNull();
    expect(quotesParaImportar('x')).toBeNull();
    expect(quotesParaImportar({})).toEqual({ stores: ['Loja 1', 'Loja 2', 'Loja 3'], prices: {} });
  });
  it('ida e volta: o que se exporta se importa igual', () => {
    const exp = precosParaExportar(['a'], ['A', 'B', 'C'], { a: [2, null, 4] });
    expect(quotesParaImportar(exp)).toEqual({ stores: ['A', 'B', 'C'], prices: { a: [2, '', 4] } });
  });
});
