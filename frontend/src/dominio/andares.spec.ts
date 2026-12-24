import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { pesoProprio } from './calculos';
import { itensDeCompra } from './compras';
import { ANDARES_PADRAO } from './constantes';
import { alterarCampo, colocarEm, executarAcaoDoMenuDaPeca, opcoesDoMenuDaPeca } from './edicao';
import { andaresDoCanteiro, completarAndares, height, levels, oQueRecebe } from './geometria';
import { parts } from './partes';
import { resumir } from './resumo';

/** Canteiro padrão (150 × 40 × 35, 3 caibros por baixo) com andares de bancada. */
const canteiro = (extra: Record<string, unknown> = {}) => peca('c1', 'caixa', { nband: 2, ...ANDARES_PADRAO, ...extra });

describe('andares do canteiro: medidas', () => {
  it('sem andares, nada muda: altura, níveis e partes do canteiro de sempre', () => {
    const p = projetoCom(peca('c1', 'caixa'));
    const o = p.objs[0];
    expect(andaresDoCanteiro(p, o).n).toBe(0);
    expect(height(p, o)).toBe(5 + 35);
    expect(levels(p, o)).toEqual([{ lab: 'em cima', em: 'em cima', y: 40 }]);
    expect(parts(p, o).filter(x => x.name === 'Sarrafo de canto')).toHaveLength(4);
    expect(oQueRecebe(p, o)).toEqual(['vaso', 'luz', 'arco']);
  });

  it('com 2 andares: tampos um vão acima da borda e do andar anterior, e a altura vai até o último tampo', () => {
    const p = projetoCom(canteiro());
    const o = p.objs[0], a = andaresDoCanteiro(p, o);
    expect(a).toMatchObject({ n: 2, yb: 5, borda: 40, tampos: [80, 120], esa: 7, esb: 7, meio: false });
    expect(height(p, o)).toBe(120);
    expect(levels(p, o).map(l => [l.em, l.y])).toEqual([['na terra do canteiro', 40], ['no andar 1', 80], ['no andar 2', 120]]);
    expect(oQueRecebe(p, o)).toEqual(['vaso', 'aquario', 'tambor', 'caixad', 'sementeira', 'luz', 'arco']);
  });

  it('limita a 4 andares e usa os padrões quando a medida falta ou é inválida', () => {
    const p = projetoCom(peca('c1', 'caixa', { nband: 9, vao: 'x', esa: -2 }));
    const a = andaresDoCanteiro(p, p.objs[0]);
    expect(a.n).toBe(4);
    expect(a.vao).toBe(40);
    expect(a.esa).toBe(7);
    // vão mínimo: tábua + caibro + 5 cm, para o quadro do andar caber
    expect(andaresDoCanteiro(p, { ...p.objs[0], vao: 3 } as never).vao).toBe(2.5 + 5 + 5);
  });

  it('peça que não é canteiro não tem andares', () => {
    const p = projetoCom(peca('b1', 'bancada', { nband: 2 }));
    expect(andaresDoCanteiro(p, p.objs[0]).n).toBe(0);
  });
});

describe('andares do canteiro: partes', () => {
  it('4 estacas de 7 × 7 do topo dos caibros até o tampo do último andar, sem sarrafos de canto nem tampa', () => {
    const p = projetoCom(canteiro({ tampa: true }));
    const ps = parts(p, p.objs[0]);
    const est = ps.filter(x => x.name === 'Estaca');
    expect(est).toHaveLength(4);
    expect(est[0]).toMatchObject({ k: 'caibro', len: 120 - 2.5 - 5, sec: [7, 7], size: [7, 112.5, 7] });
    expect(est.map(x => x.pos)).toContainEqual([-(75 - 2.5 - 3.5), 5 + 112.5 / 2, -(20 - 2.5 - 3.5)]);
    expect(ps.some(x => x.name === 'Sarrafo de canto' || x.name === 'Tampa')).toBe(false);
    expect(ps.filter(x => x.name === 'Tampo do andar 1')).toHaveLength(2);
    expect(ps.filter(x => x.name === 'Travessa do andar 2')).toHaveLength(4);
    const trav = ps.find(x => x.name === 'Travessa do andar 1' && x.size![0] > 5)!;
    expect(trav).toMatchObject({ len: 150 - 5 - 14, pos: [0, 80 - 2.5 - 2.5, -(20 - 2.5 - 3.5)] });
  });

  it('reforço no meio: 2 estacas mais finas nos lados compridos e uma travessa a mais por andar', () => {
    const p = projetoCom(canteiro({ meio: true }));
    const ps = parts(p, p.objs[0]);
    const meio = ps.filter(x => x.name === 'Estaca do meio');
    expect(meio).toHaveLength(2);
    expect(meio[0]).toMatchObject({ sec: [3.5, 7], size: [3.5, 112.5, 7] });
    expect(meio.map(x => x.pos![0])).toEqual([0, 0]);
    expect(ps.filter(x => x.name?.startsWith('Travessa do meio'))).toHaveLength(2);
  });

  it('estaca com a seção do caibro do cômodo vai para o plano dos caibros', () => {
    const p = projetoCom(canteiro({ esa: 5, esb: 5 }));
    const est = parts(p, p.objs[0]).filter(x => x.name === 'Estaca');
    expect(est[0].sec).toBeUndefined();
    const r = calcular(p);
    expect(r.cbs).toEqual([]);
    expect(r.cais.filter(x => x.name === 'Estaca')).toHaveLength(4);
  });
});

describe('andares do canteiro: cálculo, compras e peso', () => {
  it('plano de corte por seção e uma linha de compra para cada seção', () => {
    const p = projetoCom(canteiro({ meio: true }), peca('c2', 'caixa', { x: 160, nband: 1, ...ANDARES_PADRAO, esa: 7, esb: 7 }));
    const r = calcular(p);
    expect(r.cbs.map(s => `${s.a}x${s.b}`)).toEqual(['7x7', '3.5x7']);
    const s77 = r.cbs[0];
    expect(s77.partes).toHaveLength(8);
    expect(s77.bins.flatMap(b => b.cuts).length).toBe(8);
    expect(r.cais.some(x => x.sec)).toBe(false);
    const it = itensDeCompra(r);
    expect(it.find(i => i.key === 'madeira|300|7x7')).toMatchObject({ name: 'Madeira 7 × 7 cm', unit: 'peça', qty: s77.bins.length, detail: '300 cm, para as estacas dos andares' });
    expect(it.find(i => i.key === 'madeira|300|3.5x7')?.name).toBe('Madeira 3,5 × 7 cm');
    expect(resumir(r).madeiras?.['7x7']).toHaveLength(s77.bins.length);
  });

  it('estaca maior que a barra é emendada, com aviso', () => {
    const r = calcular(projetoCom(canteiro({ nband: 4, vao: 80 })));
    expect(r.avisos.some(a => a.texto.includes('maior que o comprimento da madeira de 7 × 7 cm e precisa de emenda'))).toBe(true);
  });

  it('sem estacas de seção própria, o resumo não ganha a chave madeiras (gabaritos do protótipo)', () => {
    expect('madeiras' in resumir(calcular(projetoCom(peca('c1', 'caixa'))))).toBe(false);
  });

  it('a madeira dos andares soma no peso próprio do canteiro', () => {
    const sem = projetoCom(peca('c1', 'caixa')), com = projetoCom(canteiro());
    expect(pesoProprio(com, com.objs[0])).toBeGreaterThan(pesoProprio(sem, sem.objs[0]) + 5);
  });

  it('aquário no andar 1 fica no tampo e pesa no canteiro; peça alta demais para o vão gera aviso', () => {
    const baixo = calcular(projetoCom(canteiro(), peca('a1', 'aquario', { vol: 60, L: 60, W: 30, H: 35, apoio: 'c1', apoioN: 1 })));
    expect(baixo.projeto.objs[1].y).toBe(80);
    expect(baixo.avisos.some(a => a.texto.includes('não cabe'))).toBe(false);
    const alto = calcular(projetoCom(canteiro(), peca('a1', 'aquario', { vol: 60, L: 60, W: 30, H: 40, apoio: 'c1', apoioN: 1 })));
    expect(alto.avisos.map(a => a.texto)).toContain('Aquário não cabe no andar 1 de Canteiro: o vão é de 38 cm e a peça tem 40 cm.');
  });

  it('canteiro com andares acima do pé-direito gera o aviso de limites', () => {
    const r = calcular(projetoCom(canteiro({ nband: 4, vao: 60 })));
    expect(r.avisos.map(a => a.texto)).toContain('Canteiro passa dos limites do cômodo.');
  });
});

describe('andares do canteiro: edição', () => {
  it('ao ganhar andares pelo editor, o canteiro recebe os padrões que faltam; zero tira os andares', () => {
    const p = projetoCom(peca('c1', 'caixa'));
    const com = alterarCampo(p, 'c1', 'nband', '2.4', 'number');
    expect(com.objs[0]).toMatchObject({ nband: 2, ...ANDARES_PADRAO });
    const sem = alterarCampo(com, 'c1', 'nband', '-1', 'number');
    expect(sem.objs[0].nband).toBe(0);
    expect(alterarCampo(com, 'c1', 'vao', '0', 'number').objs[0].vao).toBe(1);
  });

  it('completarAndares não mexe em quem já tem as medidas nem em canteiro sem andares', () => {
    const o: any = { type: 'caixa', nband: 7, vao: 55 };
    completarAndares(o);
    expect(o).toMatchObject({ nband: 4, vao: 55, esa: 7 });
    const s: any = { type: 'caixa', nband: 0 };
    completarAndares(s);
    expect(s.vao).toBeUndefined();
  });

  it('menu do canteiro: andares de 0 a 4; com andares, vão e reforço no lugar de sarrafos e tampa', () => {
    const p = projetoCom(peca('c1', 'caixa'));
    const sub = opcoesDoMenuDaPeca(p, 'c1', 'nband')!;
    expect(sub.itens.filter(i => i.tipo === 'item' && !!i.acao?.startsWith('set:')).map(i => i.rotulo)).toEqual(['0', '1', '2', '3', '4']);
    const com = executarAcaoDoMenuDaPeca(p, 'c1', 'set:nband:2').projeto;
    expect(com.objs[0]).toMatchObject({ nband: 2, ...ANDARES_PADRAO });
    const rot = opcoesDoMenuDaPeca(com, 'c1')!.itens.map(i => i.rotulo);
    expect(rot).toEqual(expect.arrayContaining(['Andares de bancada', 'Vão entre os andares', 'Reforço no meio']));
    expect(rot).not.toContain('Tampa');
    const put = opcoesDoMenuDaPeca(com, 'c1', 'put')!.itens.map(i => i.rotulo);
    expect(put).toEqual(expect.arrayContaining(['Vaso em cima', 'Aquário em cima', 'Tambor em cima']));
  });

  it('"Aquário em cima" num canteiro com andares apoia no último andar', () => {
    const p = projetoCom(canteiro());
    const r = colocarEm(p, 'aquario', 'c1').projeto;
    expect(r.objs[1]).toMatchObject({ type: 'aquario', apoio: 'c1', apoioN: 2, y: 120 });
  });
});
