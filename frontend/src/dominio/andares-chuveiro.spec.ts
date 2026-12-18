import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { route } from './canos';
import { ANDARES_PADRAO } from './constantes';
import { opcoesDoMenuDaPeca } from './edicao';
import { nivelDoChuveiro } from './geometria';

// Tambor de 200 L no chão com bomba, cano até o canteiro 150 × 40 × 35 (caibros de 5 cm): borda a 40 cm, andares a 80 e 120 cm.
const montar = (canteiro: Record<string, unknown>, chuveiro: Record<string, unknown> = {}) => projetoCom(
  peca('t1', 'tambor', { x: 10, z: 120, vol: 200, D: 58, A: 93 }),
  peca('b1', 'bomba', { em: 't1' }),
  peca('c1', 'caixa', { x: 100, z: 20, L: 150, W: 40, H: 35, pes: 3, ...canteiro }),
  peca('p1', 'cano', { de: 't1', para: 'c1', dm: 25 }),
  peca('s1', 'chuveiro', { cano: 'p1', forma: 'furado', alt: 10, ...chuveiro }),
);
const andares = { nband: 2, ...ANDARES_PADRAO };

describe('chuveiro e cano com furos no canteiro com andares', () => {
  it('sem andares, nada muda: o cano chega acima da peça, como no protótipo', () => {
    const r = calcular(montar({}));
    const rt = route(r.projeto, r.projeto.objs[3])!;
    expect(rt.ends.b[1]).toBe(40 + 10);
    expect(nivelDoChuveiro(r.projeto, r.projeto.objs[4], r.projeto.objs[2])).toBeNull();
  });

  it('com andares, o padrão é molhar a terra: o cano com furos fica embaixo do andar 1 e o cano entra pelo lado', () => {
    const r = calcular(montar(andares));
    const rt = route(r.projeto, r.projeto.objs[3])!;
    expect(rt.ends.b[1]).toBe(40 + 10);
    // nenhum ponto do cano passa do quadro do andar 1 (tampo a 80 cm, menos tábua e caibro)
    expect(Math.max(...rt.pts.map(p => p[1]))).toBeLessThanOrEqual(80 - 2.5 - 5);
    expect(r.projeto.objs[4].y).toBe(50 - 4);
  });

  it('molhar o andar 1: o cano chega acima do tampo do andar 1 e abaixo do andar 2', () => {
    const r = calcular(montar(andares, { nivel: 1 }));
    const rt = route(r.projeto, r.projeto.objs[3])!;
    expect(rt.ends.b[1]).toBe(80 + 10);
    expect(Math.max(...rt.pts.map(p => p[1]))).toBeLessThanOrEqual(120 - 2.5 - 5);
  });

  it('o último andar continua como antes: o cano chega acima dele', () => {
    const r = calcular(montar(andares, { nivel: 2, alt: 30 }));
    expect(route(r.projeto, r.projeto.objs[3])!.ends.b[1]).toBe(120 + 30);
  });

  it('altura grande demais para o vão fica logo abaixo do quadro do andar de cima', () => {
    const r = calcular(montar(andares, { alt: 80 }));
    expect(route(r.projeto, r.projeto.objs[3])!.ends.b[1]).toBe(80 - 2.5 - 5 - 6 - 2);
  });

  it('o andar fica entre a terra e o último andar', () => {
    const p = montar(andares, { nivel: 9 });
    expect(nivelDoChuveiro(p, p.objs[4], p.objs[2])!.k).toBe(2);
    const q = montar(andares, { nivel: -3 });
    expect(nivelDoChuveiro(q, q.objs[4], q.objs[2])!.k).toBe(0);
  });

  it('menu do chuveiro: escolher a terra ou um andar; sem andares, a opção não aparece', () => {
    const r = calcular(montar(andares)).projeto;
    const sub = opcoesDoMenuDaPeca(r, 's1', 'nivel')!;
    expect(sub.itens.filter(i => i.acao?.startsWith('set:')).map(i => i.rotulo)).toEqual(['A terra do canteiro', 'O andar 1', 'O andar 2']);
    const sem = calcular(montar({})).projeto;
    expect(opcoesDoMenuDaPeca(sem, 's1')!.itens.map(i => i.rotulo)).not.toContain('Molha');
  });
});
