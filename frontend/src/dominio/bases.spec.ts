import { peca, projetoCom } from './auxiliar';
import { capacidadeDaBase, capacidadeDaMesa, medidasDaMesa } from './bases';
import { cargaDaBase, cargasDosNiveis, sobraNoApoio } from './calculos';
import { calcular } from './calcular';
import { itensDeCompra } from './compras';
import { acaoDoEditor, kitIlhaDeCaixotes, repetirPeca } from './edicao';
import { apoiosDe, box, conjuntoEncostado, levels } from './geometria';
import { passosDaMontagem } from './montagem';
import { parts } from './partes';

const mesa = (e: Record<string, unknown> = {}): any => peca('m1', 'mesa', { L: 150, W: 70, H: 75, pesm: '7.5', cav: 2, montantes: 'juntos', x: 50, z: 50, ...e });
const caixote = (id: string, e: Record<string, unknown> = {}): any => peca(id, 'caixote', { L: 50, W: 30, H: 30, boca: 'frente', cor: 'natural', ...e });
const palete = (id: string, e: Record<string, unknown> = {}): any => peca(id, 'palete', { L: 70, W: 70, H: 7, e: 1.5, ...e });
const tanque = (e: Record<string, unknown> = {}): any => peca('t1', 'tanque', { L: 150, W: 70, H: 33, x: 50, z: 50, ...e });
const textos = (p: any): string[] => calcular(p).avisos.map(a => a.texto);

describe('mesa de cavalete', () => {
  it('cavaletes a 20,7% da ponta, com o valor digitado respeitado', () => {
    const p = projetoCom(mesa()), m = medidasDaMesa(p, p.objs[0]);
    expect(m.recuo).toBeCloseTo(31.05, 2);
    expect(m.xs).toHaveLength(2);
    expect(medidasDaMesa(p, mesa({ perec: 20, cav: 3 })).xs).toEqual([-55, 0, 55]);
    expect(medidasDaMesa(p, mesa({ perec: 0 })).recuo).toBe(3.75);
  });

  it('as partes fecham na altura do tampo e entram no plano de corte', () => {
    for (const e of [{}, { montantes: 'separados', maos: true, cav: 3 }]) {
      const p = projetoCom(mesa(e)), ps = parts(p, p.objs[0]);
      expect(Math.max(...ps.map(x => x.pos![1] + x.size![1] / 2))).toBeCloseTo(75, 6);
      expect(ps.filter(x => x.name === 'Montante')).toHaveLength((e as any).cav === 3 ? 6 : 4);
      expect(ps.every(x => x.k === 'tabua' || x.k === 'caibro')).toBe(true);
    }
  });

  it('mais apoio aguenta mais, e a carga acima do limite vira aviso', () => {
    const p = projetoCom(mesa()), c = (e: Record<string, unknown>): number => capacidadeDaMesa(p, mesa(e));
    expect(c({})).toBeGreaterThan(50);
    expect(c({ montantes: 'separados' })).toBeGreaterThanOrEqual(c({}));
    expect(c({ montantes: 'separados', cav: 3 })).toBeGreaterThanOrEqual(c({ montantes: 'separados' }));
    expect(c({ L: 300 })).toBeLessThan(c({}));
    const q = calcular(projetoCom(mesa(), tanque({ apoio: 'm1', apoioN: 0, L: 140, W: 65, H: 60 })));
    expect(cargasDosNiveis(q.projeto, q.projeto.objs[0])[0].kg).toBeGreaterThan(100);
    expect(q.avisos.some(a => a.texto.includes('tombar de lado'))).toBe(true);
  });
});

describe('paletes e caixotes', () => {
  it('o caixote aberto para a frente recebe peça dentro e em cima; para baixo, só em cima', () => {
    const p = projetoCom(caixote('c1'));
    expect(levels(p, p.objs[0]).map(l => l.lab)).toEqual(['dentro do caixote', 'em cima']);
    expect(levels(p, caixote('c1', { boca: 'baixo' }))).toHaveLength(1);
  });

  it('o reforço aumenta a carga, sobe a altura e entra no corte', () => {
    const p = projetoCom(caixote('c1', { ref: true })), o = p.objs[0];
    expect(capacidadeDaBase(p, o)).toBeGreaterThan(capacidadeDaBase(p, caixote('c1')));
    expect(capacidadeDaBase(p, caixote('c1', { boca: 'cima' }))).toBe(60);
    expect(box(p, o).y1).toBeCloseTo(30 + p.cfg.tt, 6);
    expect(parts(p, o).some(x => x.name === 'Tampo do reforço')).toBe(true);
    for (const boca of ['frente', 'tras', 'cima', 'baixo']) expect(parts(p, caixote('c1', { boca })).length).toBeGreaterThan(8);
  });

  it('o tanque de 150 × 70 em dois paletes de 70 divide o peso e sobra 5 cm em cada ponta', () => {
    const p = calcular(projetoCom(palete('a', { x: 55, z: 50 }), palete('b', { x: 125, z: 50 }), tanque({ apoio: 'a', apoioN: 0 }))).projeto;
    const [a, b, t] = p.objs, s = sobraNoApoio(p, t)!;
    expect(apoiosDe(p, t).map(x => x.parte)).toEqual([0.5, 0.5]);
    expect([s.esq, s.dir, s.ok]).toEqual([5, 5, true]);
    expect(cargaDaBase(p, a)!.kg).toBeCloseTo(cargaDaBase(p, b)!.kg, 6);
    expect(conjuntoEncostado(p, a)).toMatchObject({ x0: 55, w: 140 });
  });

  it('avisa vão no meio, vidro para fora e caixote sem força', () => {
    const vao = projetoCom(palete('a', { x: 0, z: 50 }), palete('b', { x: 130, z: 50 }), tanque({ x: 0, L: 200, apoio: 'a', apoioN: 0 }));
    expect(textos(vao).some(t => t.includes('sem apoio embaixo'))).toBe(true);
    const vidro = projetoCom(caixote('c', { x: 60, z: 50 }), peca('q', 'aquario', { L: 60, W: 30, H: 35, x: 55, z: 50, apoio: 'c', apoioN: 1 }));
    expect(textos(vidro).some(t => t.includes('pode trincar'))).toBe(true);
    const fraco = projetoCom(caixote('c', { x: 100, z: 70 }), tanque({ apoio: 'c', apoioN: 1 }));
    expect(textos(fraco).some(t => t.includes('Ligue o reforço'))).toBe(true);
    expect(textos(fraco).some(t => t.includes('passa demais da borda'))).toBe(true);
  });
});

describe('repetir, pôr sobre e ilha', () => {
  it('repete 3 × 2 e apoia o andar de cima no de baixo', () => {
    const p = repetirPeca(projetoCom(caixote('c1', { x: 20, z: 40 })), 'c1', 3, 2).projeto;
    expect(p.objs).toHaveLength(6);
    expect(p.objs.map(o => [o.x, o.y])).toEqual([[20, 0], [70, 0], [120, 0], [20, 30], [70, 30], [120, 30]]);
    expect(p.objs[4].apoio).toBe(p.objs[1].id);
  });

  it('recusa o que não cabe e o que não é palete nem caixote', () => {
    const p = projetoCom(caixote('c1', { x: 20 }), mesa());
    expect(repetirPeca(p, 'c1', 8, 1).aviso).toContain('parede');
    expect(repetirPeca({ ...p, cfg: { ...p.cfg, rh: 50 } } as any, 'c1', 1, 3).aviso).toContain('teto');
    expect(repetirPeca(p, 'm1', 2, 1).aviso).toBeTruthy();
    expect(repetirPeca(p, 'nada', 2, 1).projeto).toBe(p);
  });

  it('põe tanque e aquário sobre cada base, sem aviso de sobra nem de carga', () => {
    for (const base of ['palete', 'caixote', 'mesa']) for (const o of [tanque(), peca('q', 'aquario', { L: 100, W: 40, H: 40, x: 60, z: 60 }) as any]) {
      const r = acaoDoEditor(projetoCom(o), o.id, 'base:' + base), c = calcular(r.projeto), x = c.projeto.objs[0];
      expect(r.aviso).toBeUndefined();
      expect(x.apoio, base).not.toBe('');
      expect(sobraNoApoio(c.projeto, x)!.ok, `${o.type} ${base}`).toBe(true);
      expect(c.avisos.filter(a => /aguenta|passa/.test(a.texto)).map(a => a.texto), `${o.type} ${base}`).toEqual([]);
    }
    const apertado = projetoCom(tanque());
    expect(acaoDoEditor({ ...apertado, cfg: { ...apertado.cfg, rw: 60 } } as any, 't1', 'base:palete').aviso).toContain('não cabe');
  });

  it('a ilha nasce com o tampo apoiado, sem avisos, com compras e passos', () => {
    const c = calcular(kitIlhaDeCaixotes(projetoCom()).projeto), tampo = c.projeto.objs.find(o => o.type === 'tampo')!;
    expect(apoiosDe(c.projeto, tampo)).toHaveLength(3);
    expect(c.avisos.filter(a => a.pecaId).map(a => a.texto)).toEqual([]);
    const nomes = itensDeCompra(c).map(i => `${i.qty} ${i.name}`);
    expect(nomes).toContain('6 Caixote de madeira de 50 × 30 × 30 cm');
    expect(nomes.some(n => n.includes('Verniz'))).toBe(true);
    expect(passosDaMontagem(c.projeto, tampo).map(p => p.id)).toEqual(['lixar', 'verniz', 'fixar']);
    const p = projetoCom();
    expect(kitIlhaDeCaixotes({ ...p, cfg: { ...p.cfg, rw: 100 } } as any).aviso).toContain('não cabe');
    expect(kitIlhaDeCaixotes({ ...p, cfg: { ...p.cfg, rh: 40 } } as any).aviso).toContain('teto');
  });

  it('apagar um palete passa o tanque para o outro', () => {
    const p = projetoCom(palete('a', { x: 55, z: 50 }), palete('b', { x: 125, z: 50 }), tanque({ apoio: 'a', apoioN: 0, y: 7 }));
    expect(acaoDoEditor(p, 'a', 'del').projeto.objs.find(o => o.id === 't1')!.apoio).toBe('b');
  });
});
