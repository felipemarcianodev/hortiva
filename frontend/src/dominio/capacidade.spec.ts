import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { cargasDosAndares, peso, rodInfo } from './calculos';
import { ANDARES_PADRAO } from './constantes';

// Canteiro padrão: 150 × 40 cm, tábua de 2,5 cm, estacas de 7 cm.
// Vão das tábuas = 150 − 2 × 2,5 − 7 = 138 cm (69 cm com o reforço no meio).
// Flexão: 8 × 80 × 40 × 2,5² / (6 × 138) = 193,24 kg. Flecha (vão/200): 384 × 100.000 × (40 × 2,5³ / 12) / (5 × 200 × 138²) = 105,02 kg.
// Com reforço: flexão 386,47 kg e flecha 420,08 kg.
const canteiro = (extra: Record<string, unknown> = {}) => peca('c1', 'caixa', { nband: 2, ...ANDARES_PADRAO, ...extra });
const aquario100 = peca('a1', 'aquario', { vol: 100, L: 80, W: 35, H: 36, apoio: 'c1', apoioN: 1, x: 35, z: 2 });
// Madeira do andar 1: tampo 150 × 2,5 × 40 e travessas 2 × 131 × 5 × 5 + 2 × 21 × 5 × 5, a 0,55 g/cm³.
const madeiraDoAndar = (150 * 2.5 * 40 + 2 * 131 * 25 + 2 * 21 * 25) * 0.00055;

describe('capacidade dos andares de bancada', () => {
  it('sem andares não há cargas', () => {
    const p = projetoCom(peca('c1', 'caixa'));
    expect(cargasDosAndares(p, p.objs[0])).toEqual([]);
  });

  it('capacidade: o menor valor entre a flexão e a flecha, conferido à mão', () => {
    const p = projetoCom(canteiro());
    const c = cargasDosAndares(p, p.objs[0]);
    expect(c.map(x => x.andar)).toEqual([1, 2]);
    expect(c[0].vao).toBe(138);
    expect(c[0].capacidade).toBeCloseTo(105.02, 2);
    expect(c[0].kg).toBeCloseTo(madeiraDoAndar, 6);
    expect(c[0].ok).toBe(true);
    const r = projetoCom(canteiro({ meio: true }));
    const cr = cargasDosAndares(r, r.objs[0]);
    expect(cr[0].vao).toBe(69);
    expect(cr[0].capacidade).toBeCloseTo(386.47, 2);
  });

  it('aquário de 100 L no andar 1 passa do limite sem reforço e fica dentro com reforço', () => {
    const sem = calcular(projetoCom(canteiro(), aquario100));
    const cs = cargasDosAndares(sem.projeto, sem.projeto.objs[0]);
    expect(cs[0].kg).toBeCloseTo(130 + madeiraDoAndar, 6);
    expect(cs[0].ok).toBe(false);
    expect(cs[1].ok).toBe(true);
    expect(sem.avisos.map(a => a.texto)).toContain(
      'Canteiro: o andar 1 leva uns 142 kg e aguenta uns 105 kg com tábuas de 2,5 cm num vão de 138 cm. Ligue o reforço no meio ou tire peso desse andar. A conta considera a carga espalhada: confira na montagem.');
    const com = calcular(projetoCom(canteiro({ meio: true }), aquario100));
    expect(cargasDosAndares(com.projeto, com.projeto.objs[0])[0].ok).toBe(true);
    expect(com.avisos.some(a => a.texto.includes('aguenta uns'))).toBe(false);
  });

  it('com o reforço já ligado, o aviso sugere tirar peso ou usar tábuas mais grossas', () => {
    // Caixa d'água de 500 L cheia: 520 kg, acima dos 386 kg do andar com reforço.
    const pesado = peca('d1', 'caixad', { vol: 500, D: 40, A: 30, apoio: 'c1', apoioN: 2, x: 50, z: 0 });
    const r = calcular(projetoCom(canteiro({ meio: true }), pesado));
    expect(r.avisos.find(a => a.texto.includes('andar 2 leva'))?.texto).toContain('Tire peso desse andar ou use tábuas mais grossas.');
  });

  it('peça sem nível escolhido conta no último andar; a terra do canteiro não conta em andar nenhum', () => {
    const p = projetoCom(canteiro(), peca('v1', 'vaso', { apoio: 'c1' }), peca('v2', 'vaso', { apoio: 'c1', apoioN: 0 }));
    const r = calcular(p);
    const c = cargasDosAndares(r.projeto, r.projeto.objs[0]);
    expect(c[1].kg - c[0].kg).toBeCloseTo(peso(r.projeto, r.projeto.objs[1]), 6);
  });

  it('3 andares sem reforço geram aviso; com reforço, não', () => {
    const sem = calcular(projetoCom(canteiro({ nband: 3 })));
    expect(sem.avisos.map(a => a.texto)).toContain('Canteiro: com 3 andares, ligue o reforço no meio (no mínimo 2 estacas no meio, de perna de 3 ou da metade dela).');
    const com = calcular(projetoCom(canteiro({ nband: 3, meio: true })));
    expect(com.avisos.some(a => a.texto.includes('ligue o reforço'))).toBe(false);
  });

  it('o peso dos andares e do que está neles entra nos rodízios do canteiro', () => {
    const r = calcular(projetoCom(canteiro({ rod: 'pvc75', nrod: 4 }), aquario100));
    const o = r.projeto.objs[0], ri = rodInfo(r.projeto, o)!;
    expect(ri.kg).toBeCloseTo(peso(r.projeto, o), 6);
    expect(ri.kg).toBeGreaterThan(130 + madeiraDoAndar);
  });
});
