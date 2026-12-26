import { peca, projetoCom } from './auxiliar';
import { acaoDoEditor, apoiosDe, box, calcular, cargaDaBase, itensDeCompra, medidasDaLajota, passosDaMontagem, pesoDasLajotas, sobraNoApoio, TIJOLOS, type Projeto } from './index';

const tanque = (x = {}): Projeto => calcular(projetoCom(peca('t', 'tanque', { name: 'Tanque', L: 50, W: 50, H: 50, esp: 3, x: 40, z: 40, ...x }))).projeto;
const sobre = (p: Projeto, n: number): Projeto => calcular(acaoDoEditor(p, 't', `base:lajota:${n}`).projeto).projeto;

describe('base de lajotas', () => {
  it('põe o tanque sobre 2 andares, com o fundo inteiro apoiado', () => {
    const p = sobre(tanque(), 2), [t, b] = p.objs;
    expect(b).toMatchObject({ type: 'lajota', L: 57, W: 57, andares: 2 });
    expect(t).toMatchObject({ apoio: b.id, y: 18 });
    expect(sobraNoApoio(p, t)).toMatchObject({ ok: true, esq: 0, dir: 0, tras: 0, frente: 0 });
    expect(apoiosDe(p, t)[0].peca.id).toBe(b.id);
    expect(cargaDaBase(p, b)!.ok).toBe(true);
    expect(calcular(p).avisos).toEqual([]);
  });

  it('de novo, só muda os andares da mesma base', () => {
    const p = sobre(sobre(tanque(), 2), 4);
    expect(p.objs).toHaveLength(2);
    expect(p.objs[0].y).toBe(36);
    expect(sobre(p, 99).objs[1].andares).toBe(6);
  });

  it('conta as lajotas, o peso e as compras, e desencontra as juntas', () => {
    const p = sobre(tanque(), 2), b = p.objs[1], r = calcular(p);
    expect(medidasDaLajota(b)).toMatchObject({ nx: 3, nz: 3, total: 18, H: 18 });
    expect(pesoDasLajotas(b)).toBeCloseTo(18 * 2.3);
    expect(itensDeCompra(r).find(i => i.key === 'tijolo|furado19')).toMatchObject({ qty: 18, unit: 'un.' });
    const ps = r.all.filter(x => x.k === 'tijolo');
    expect(ps.filter(x => x.name === 'Lajota do andar 1')).toHaveLength(9);
    expect(ps.filter(x => x.name === 'Lajota do andar 2')).toHaveLength(12);
  });

  it.each(Object.keys(TIJOLOS))('%s: um passo por andar e altura certa', k => {
    const p = calcular(projetoCom(peca('b', 'lajota', { tijolo: k, andares: 2 }))).projeto, b = p.objs[0];
    expect(passosDaMontagem(p, b).map(s => s.id)).toEqual(['lugar', 'andar1', 'andar2', 'forrar']);
    expect(box(p, b).y1).toBe(2 * TIJOLOS[k].h);
  });

  it('avisa pilha alta solta, peso demais e base que não cabe', () => {
    expect(calcular(sobre(tanque(), 5)).avisos.map(a => a.texto).join()).toContain('pode escorregar');
    const p = sobre(tanque(), 1); Object.assign(p.objs[1], { L: 12, W: 12 });
    expect(calcular(p).avisos.map(a => a.texto).join()).toContain('aguenta uns');
    const q = tanque(); q.cfg.rw = 52;
    expect(acaoDoEditor(q, 't', 'base:lajota:2').aviso).toContain('não cabe');
  });
});
