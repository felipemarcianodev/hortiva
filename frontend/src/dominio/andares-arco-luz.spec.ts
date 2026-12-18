import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { itensDeCompra } from './compras';
import { ANDARES_PADRAO } from './constantes';
import { opcoesDoMenuDaPeca } from './edicao';
import { arcoNoCanteiro, localParaMundo } from './geometria';
import { parts } from './partes';

// Canteiro 150 × 40 × 35 em x = 0, z = 0, 3 caibros de 5 cm por baixo: borda a 40 cm, andares a 80 e 120 cm.
const canteiro = (extra: Record<string, unknown> = {}) => peca('c1', 'caixa', { nband: 2, ...ANDARES_PADRAO, ...extra });

describe('arco no canteiro com andares', () => {
  it('sem andares: o arco do protótipo, em cima do canteiro', () => {
    const p = projetoCom(peca('c1', 'caixa'), peca('r1', 'arco', { host: 'c1', alt: 60 }));
    expect(arcoNoCanteiro(p, p.objs[1], p.objs[0])).toEqual({ base: 40, a: 60, fora: false, nivel: 0 });
  });

  it('no último andar (padrão) fica em cima, como sempre', () => {
    const p = projetoCom(canteiro(), peca('r1', 'arco', { host: 'c1', alt: 60 }));
    expect(arcoNoCanteiro(p, p.objs[1], p.objs[0])).toEqual({ base: 120, a: 60, fora: false, nivel: 2 });
  });

  it('no andar 1 com andar acima: vai por fora das estacas e passa 15 cm acima do último andar', () => {
    const p = projetoCom(canteiro(), peca('r1', 'arco', { host: 'c1', alt: 30, nivel: 1 }));
    const ac = arcoNoCanteiro(p, p.objs[1], p.objs[0]);
    expect(ac).toEqual({ base: 80, a: 120 - 80 + 15, fora: true, nivel: 1 });
    const postes = parts(p, p.objs[1]).filter(x => x.name === 'Poste do arco');
    // vão = comprimento do canteiro + 2 caibros: os postes ficam do lado de fora
    expect(postes.map(x => x.pos![0])).toEqual([-(75 + 5 - 2.5), 75 + 5 - 2.5]);
    expect(postes[0]).toMatchObject({ len: 55, pos: [-77.5, 80 + 27.5, 0] });
    // sobre a terra (nível 0) também vai por fora
    const terra = projetoCom(canteiro(), peca('r1', 'arco', { host: 'c1', nivel: 0, alt: 30 }));
    expect(arcoNoCanteiro(terra, terra.objs[1], terra.objs[0])).toMatchObject({ base: 40, fora: true, a: 95 });
  });

  it('o nível do arco fica entre 0 e o último andar', () => {
    const p = projetoCom(canteiro(), peca('r1', 'arco', { host: 'c1', nivel: 9 }));
    expect(arcoNoCanteiro(p, p.objs[1], p.objs[0]).nivel).toBe(2);
  });

  it('o aviso de teto conta a altura do arco por fora', () => {
    const r = calcular(projetoCom(canteiro({ nband: 4, vao: 55, meio: true }), peca('r1', 'arco', { host: 'c1', nivel: 1 })));
    // último andar a 260 cm + 15 cm de arco passa do pé-direito de 260 cm
    expect(r.avisos.map(a => a.texto)).toContain('Arco passa do teto.');
    const ok = calcular(projetoCom(canteiro(), peca('r1', 'arco', { host: 'c1', nivel: 1 })));
    expect(ok.avisos.some(a => a.texto.includes('passa do teto'))).toBe(false);
  });
});

describe('luz no canteiro com andares', () => {
  it('embaixo do andar 2: logo abaixo do quadro do tampo, afastada do centro, e o fio desce pela estaca', () => {
    const p = projetoCom(canteiro(), peca('l1', 'luz', { W: 30, fix: 'andar', sobre: 'c1', nivel: 2, afast: 30 }));
    const r = calcular(p), l = r.projeto.objs[1];
    expect(l).toMatchObject({ nivel: 2, x: 75 + 30 - 10, z: 20 - 7.5, y: 120 - 2.5 - 5 - 6 });
    expect(r.cable).toBe(106.5 + 200);
    expect(itensDeCompra(r).find(i => i.key === 'fio')?.qty).toBe(4);
  });

  it('o afastamento fica dentro do canteiro e o andar vai de 1 ao último', () => {
    const r = calcular(projetoCom(canteiro(), peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 7, afast: -500 })));
    expect(r.projeto.objs[1]).toMatchObject({ nivel: 2, x: 10 - 10 });
  });

  it('na estaca: no canto escolhido, por dentro das estacas, com a altura limitada entre a terra e o último andar', () => {
    const r = calcular(projetoCom(canteiro(), peca('l1', 'luz', { fix: 'estaca', sobre: 'c1', estaca: 4, y: 500 })));
    expect(r.projeto.objs[1]).toMatchObject({ estaca: 4, x: 75 + 75 - 2.5 - 7 - 10 - 10, z: 20 + 20 - 2.5 - 7 - 7.5 - 7.5, y: 106.5 });
    const baixo = calcular(projetoCom(canteiro(), peca('l1', 'luz', { fix: 'estaca', sobre: 'c1', estaca: 1, y: 0 })));
    expect(baixo.projeto.objs[1]).toMatchObject({ x: 2.5 + 7, z: 2.5 + 7, y: 45 });
  });

  it('o canteiro girado leva o ponto local para o mundo como o grupo da cena', () => {
    const p = projetoCom(canteiro({ rot: 90 }));
    const o = p.objs[0];
    const [cx, cz] = localParaMundo(p, o, 0, 0);
    expect(localParaMundo(p, o, 10, 3)).toEqual([cx + 3, cz - 10]);
    const q = projetoCom(canteiro({ rot: 270 }));
    const [qx, qz] = localParaMundo(q, q.objs[0], 0, 0);
    expect(localParaMundo(q, q.objs[0], 10, 3)).toEqual([qx - 3, qz + 10]);
  });

  it('luz presa no canteiro sem andares gera aviso e fica onde está', () => {
    const r = calcular(projetoCom(peca('c1', 'caixa'), peca('l1', 'luz', { fix: 'andar', sobre: 'c1' })));
    expect(r.avisos.map(a => a.texto)).toContain('Luz: em "Acima de", escolha um canteiro com andares de bancada.');
  });

  it('menu da luz: andar de 1 ao último quando presa embaixo do andar; estacas quando presa na estaca', () => {
    const p = projetoCom(canteiro(), peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 1 }), peca('l2', 'luz', { fix: 'estaca', sobre: 'c1' }));
    const r = calcular(p).projeto;
    expect(opcoesDoMenuDaPeca(r, 'l1')!.itens.map(i => i.rotulo)).toContain('Embaixo do andar');
    expect(opcoesDoMenuDaPeca(r, 'l2')!.itens.map(i => i.rotulo)).toContain('Estaca');
  });
});
