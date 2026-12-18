import { carregarProjeto } from './carga';
import { example } from './constantes';

describe('carregarProjeto', () => {
  it('completa o cômodo e cria a cotação com as três lojas', () => {
    const p = carregarProjeto({ objs: [] });
    expect(p.cfg.rw).toBe(300);
    expect(p.quotes.stores).toEqual(['Loja 1', 'Loja 2', 'Loja 3']);
    expect(p.quotes.prices['tabua|300x30x2.5']).toEqual([35, '', '']);
    expect(p.quotes.prices['isopor|2|100x50']).toEqual([15, '', '']);
  });
  it('migra bancada com prat, isopor no piso e jardim painel', () => {
    const p = carregarProjeto({ objs: [
      { id: 'a', type: 'bancada', prat: true },
      { id: 'b', type: 'isopor', parede: 'piso' },
      { id: 'c', type: 'isopor', parede: 'frente' },
      { id: 'd', type: 'jardim', tipo: 'painel', rot: 90, x: 0, z: 40 },
    ] });
    expect(p.objs.map(o => o.id)).toEqual(['a', 'b', 'd']);
    expect(p.objs[0].nprat).toBe(1);
    expect('prat' in p.objs[0]).toBe(false);
    expect(p.objs[1].parede).toBe('chao');
    expect(p.objs[2]).toMatchObject({ tipo: 'ripasc', parede: 'esq', pos: 40, apoio: '' });
  });
  it('preenche os padrões do tipo e preserva campos desconhecidos', () => {
    const p = carregarProjeto({ objs: [{ id: 'a', type: 'tambor', segredo: 7 }], extra: 1 });
    expect(p.objs[0]).toMatchObject({ vol: '', D: 58, A: 93, func: 'agua', st: 1, segredo: 7 });
    expect(p['extra']).toBe(1);
  });
  it('não muta a entrada e rejeita JSON sem objs', () => {
    const dado = { objs: [{ id: 'a', type: 'caixa' }] };
    carregarProjeto(dado);
    expect(dado).toEqual({ objs: [{ id: 'a', type: 'caixa' }] });
    expect(() => carregarProjeto({})).toThrow();
  });
  it('o projeto de exemplo carrega sem perder peças', () => {
    expect(carregarProjeto(example()).objs).toHaveLength(8);
  });
});
