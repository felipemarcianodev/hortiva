import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { itensDeCompra } from './compras';
import { ANDARES_PADRAO } from './constantes';
import { alterarCampo, opcoesDoMenuDaPeca } from './edicao';
import { afastamentoDaLuz, andaresDoCanteiro } from './geometria';
import { parts } from './partes';

// Canteiro 150 × 40 × 35, 3 caibros de 5 cm por baixo: borda a 40 cm, andares a 80 e 120 cm.
const canteiro = (extra: Record<string, unknown> = {}) => peca('c1', 'caixa', { nband: 2, ...ANDARES_PADRAO, ...extra });
const textos = (r: ReturnType<typeof calcular>) => r.avisos.map(a => a.texto);

describe('furo de drenagem e pingadeiras', () => {
  it('cada andar ganha o furo no centro e duas pingadeiras de 2 × 2 cm embaixo do tampo', () => {
    const p = projetoCom(canteiro({ furo: true }));
    const ps = parts(p, p.objs[0]);
    expect(ps.filter(x => x.k === 'furo').map(x => x.pos)).toEqual([[0, 80 - 1.25, 0], [0, 120 - 1.25, 0]]);
    const ping = ps.filter(x => x.name === 'Pingadeira do andar 1');
    expect(ping).toHaveLength(2);
    expect(ping[0]).toMatchObject({ len: 22.5, sec: [2, 2], pos: [-4.25, 80 - 2.5 - 1, 0] });
    expect(ping[1].pos![0]).toBe(4.25);
  });

  it('com reforço no meio, o furo sai de cima da travessa do meio', () => {
    const p = projetoCom(canteiro({ furo: true, meio: true }));
    const a = andaresDoCanteiro(p, p.objs[0]);
    expect(a.xFuro).toBe(2.5 + 1.25 + 6);
    expect(a.xFuro - 1.25 - 3 - 1).toBeGreaterThan(2.5);
  });

  it('sem o furo, nada de pingadeira; com ele, a madeira de 2 × 2 cm vai para a lista de compras', () => {
    const sem = calcular(projetoCom(canteiro()));
    expect(sem.cbs.map(s => `${s.a}x${s.b}`)).toEqual(['7x7']);
    const r = calcular(projetoCom(canteiro({ furo: true })));
    const it = itensDeCompra(r);
    expect(it.find(i => i.key === 'madeira|300|2x2')).toMatchObject({ name: 'Madeira 2 × 2 cm', qty: 1, detail: '300 cm, para as pingadeiras dos andares' });
    expect(it.find(i => i.key === 'madeira|300|7x7')?.detail).toBe('300 cm, para as estacas dos andares');
    const mesma = itensDeCompra(calcular(projetoCom(canteiro({ furo: true, esa: 2, esb: 2 }))));
    expect(mesma.find(i => i.key === 'madeira|300|2x2')?.detail).toBe('300 cm, para as estacas e as pingadeiras dos andares');
  });
});

describe('travamento em X', () => {
  it('ligado por padrão a partir de 2 andares: duas diagonais de caibro no fundo, da borda ao quadro do último andar', () => {
    const p = projetoCom(canteiro());
    expect(andaresDoCanteiro(p, p.objs[0]).trava).toBe(true);
    const x = parts(p, p.objs[0]).filter(q => q.name === 'Travamento em X');
    const dx = 2 * (75 - 2.5 - 3.5), dy = 120 - 2.5 - 5 - 40;
    expect(x).toHaveLength(2);
    expect(x[0]).toMatchObject({ k: 'caibro', pos: [0, 40 + dy / 2, -(20 - 2.5 + 2.5)] });
    expect(x[0].len).toBeCloseTo(Math.hypot(dx, dy), 9);
    expect(x[0]['rz']).toBeCloseTo(-Math.atan2(dy, dx), 9);
    expect(x[1]['rz']).toBeCloseTo(Math.atan2(dy, dx), 9);
    expect(calcular(p).cais.filter(q => q.name === 'Travamento em X')).toHaveLength(2);
  });

  it('com 1 andar fica desligado, e desligar à mão tira as diagonais', () => {
    const um = projetoCom(canteiro({ nband: 1 }));
    expect(andaresDoCanteiro(um, um.objs[0]).trava).toBe(false);
    const off = projetoCom(canteiro({ trava: false }));
    expect(parts(off, off.objs[0]).some(q => q.name === 'Travamento em X')).toBe(false);
  });

  it('ganhar 2 andares pelo editor liga o travamento; o menu mostra furo e travamento', () => {
    const p = alterarCampo(projetoCom(peca('c1', 'caixa')), 'c1', 'nband', '2', 'number');
    expect(p.objs[0].trava).toBe(true);
    const um = alterarCampo(projetoCom(peca('c1', 'caixa')), 'c1', 'nband', '1', 'number');
    expect(um.objs[0].trava).toBeUndefined();
    expect(opcoesDoMenuDaPeca(p, 'c1')!.itens.map(i => i.rotulo)).toEqual(expect.arrayContaining(['Furo de drenagem', 'Travamento em X']));
  });
});

describe('avisos de segurança dos andares', () => {
  it('aviso 1: luz a menos de 15 cm do furo; afastada, não', () => {
    const perto = calcular(projetoCom(canteiro({ furo: true }), peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 2, afast: 10 })));
    expect(textos(perto)).toContain('Luz está a menos de 15 cm do furo de drenagem do andar 2: afaste a luz do centro.');
    const longe = calcular(projetoCom(canteiro({ furo: true }), peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 2 })));
    expect(textos(longe).some(t => t.includes('furo de drenagem'))).toBe(false);
    const semFuro = calcular(projetoCom(canteiro(), peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 2, afast: 0 })));
    expect(textos(semFuro).some(t => t.includes('furo de drenagem'))).toBe(false);
  });

  it('o afastamento padrão da luz é 1/4 do comprimento, sempre dentro do canteiro', () => {
    const h: any = { L: 150 };
    expect(afastamentoDaLuz({} as any, h)).toBe(37.5);
    expect(afastamentoDaLuz({ afast: 0 } as any, h)).toBe(0);
    expect(afastamentoDaLuz({ afast: 999 } as any, h)).toBe(65);
  });

  it('aviso 2: luz embaixo de andar com aquário ou vaso pede fio e luminária protegidos; andar vazio, não', () => {
    const luz = peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 2 });
    const msg = 'Luz fica embaixo de um andar com água ou terra: use fio e luminária protegidos contra água.';
    const vaso = calcular(projetoCom(canteiro(), luz, peca('v1', 'vaso', { apoio: 'c1', apoioN: 2, x: 20, z: 5 })));
    expect(textos(vaso)).toContain(msg);
    const aq = calcular(projetoCom(canteiro(), luz, peca('a1', 'aquario', { vol: 20, L: 40, W: 25, H: 25, apoio: 'c1', apoioN: 2, x: 20, z: 5 })));
    expect(textos(aq)).toContain(msg);
    expect(textos(calcular(projetoCom(canteiro(), luz)))).not.toContain(msg);
  });

  it('aviso 5: tombamento pela altura maior que 3 vezes a base; dentro do limite, não', () => {
    const alto = calcular(projetoCom(canteiro({ nband: 3, meio: true })));
    expect(textos(alto)).toContain('Canteiro pode tombar: a altura (160 cm) passa de 3 vezes a menor medida da base (40 cm). Prenda na parede ou alargue a base.');
    expect(textos(calcular(projetoCom(canteiro()))).some(t => t.includes('pode tombar'))).toBe(false);
  });

  it('aviso 5: rodízios com água nos andares; sem água nos andares, não', () => {
    const aq = peca('a1', 'aquario', { vol: 20, L: 40, W: 25, H: 25, apoio: 'c1', apoioN: 1, x: 20, z: 5 });
    const msg = 'Canteiro tem rodízios e água nos andares: trave as rodas e não mova o canteiro com água em cima.';
    expect(textos(calcular(projetoCom(canteiro({ rod: 'ind50', nrod: 6 }), aq)))).toContain(msg);
    expect(textos(calcular(projetoCom(canteiro({ rod: 'ind50', nrod: 6 }))))).not.toContain(msg);
    expect(textos(calcular(projetoCom(canteiro(), aq)))).not.toContain(msg);
  });

  it('aviso 6: mais de 120 cm sem travamento; com travamento ou mais baixo, não', () => {
    const msg = 'Canteiro: com 125 cm de altura, ligue o travamento em X no fundo para a estrutura não balançar.';
    expect(textos(calcular(projetoCom(canteiro({ trava: false, vao: 42.5 }))))).toContain(msg);
    expect(textos(calcular(projetoCom(canteiro({ vao: 42.5 }))))).not.toContain(msg);
    expect(textos(calcular(projetoCom(canteiro({ trava: false })))).some(t => t.includes('travamento em X'))).toBe(false);
  });

  it('aviso 7: luz a menos de 15 cm do topo da peça de baixo; com folga ou fora da projeção, não', () => {
    const luz = peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 2, afast: 30 });
    // luz a 106,5 cm; vaso de 25 cm no andar 1 (80 cm) chega a 105 cm
    const alto = calcular(projetoCom(canteiro(), luz, peca('v1', 'vaso', { apoio: 'c1', apoioN: 1, x: 90, z: 5 })));
    expect(textos(alto)).toContain('Luz fica a menos de 15 cm do topo de Vaso: a planta não tem espaço e a luz esquenta as folhas.');
    const baixo = calcular(projetoCom(canteiro(), luz, peca('v1', 'vaso', { apoio: 'c1', apoioN: 1, x: 90, z: 5, A: 10 })));
    expect(textos(baixo).some(t => t.includes('15 cm do topo'))).toBe(false);
    const longe = calcular(projetoCom(canteiro(), luz, peca('v1', 'vaso', { apoio: 'c1', apoioN: 1, x: 5, z: 5 })));
    expect(textos(longe).some(t => t.includes('15 cm do topo'))).toBe(false);
  });

  it('luz na estaca 5 ou 6 só com reforço no meio', () => {
    const r = calcular(projetoCom(canteiro({ meio: true }), peca('l1', 'luz', { fix: 'estaca', sobre: 'c1', estaca: 6, y: 90 })));
    expect(r.projeto.objs[1]).toMatchObject({ estaca: 6, x: 75 - 10, z: 20 + 20 - 2.5 - 7 - 7.5 - 7.5 });
    const sem = calcular(projetoCom(canteiro(), peca('l1', 'luz', { fix: 'estaca', sobre: 'c1', estaca: 6 })));
    expect(sem.projeto.objs[1].estaca).toBe(4);
    const est = opcoesDoMenuDaPeca(r.projeto, 'l1', 'estaca')!.itens.filter(i => i.acao?.startsWith('set:'));
    expect(est).toHaveLength(6);
  });
});
