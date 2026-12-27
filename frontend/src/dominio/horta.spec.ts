import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { peso } from './calculos';
import { itensDeCompra } from './compras';
import { hortaDe } from './horta';
import { PLANTAS_DA_HORTA } from './plantas-da-horta';

const c = (extra: Record<string, unknown> = {}): any => peca('c', 'caixa', { L: 150, W: 40, H: 35, x: 20, z: 10, ...extra });
const horta = (p: any) => { const r = calcular(p).projeto; return hortaDe(r, r.objs.find(o => o.id === 'c')!); };
const nomes = (h: { pes: { especie: string }[] }) => [...new Set(h.pes.map(x => x.especie))];

describe('plantas do canteiro', () => {
  it('sem escolher nada, mistura verduras e flores, em cima da terra e dentro das tábuas', () => {
    const h = horta(projetoCom(c()));
    expect(h.pes).toHaveLength(7);
    expect(nomes(h)).toEqual(['alface', 'tagete', 'cebolinha', 'margarida', 'roxa', 'lavanda', 'couve']);
    expect(h.y).toBeGreaterThan(25);
    expect(h.pes.every(p => Math.abs(p.x) < 75 && Math.abs(p.z) < 20)).toBe(true);
  });
  it.each([['verduras', ['alface', 'cebolinha', 'roxa', 'couve']], ['flores', ['tagete', 'margarida', 'lavanda', 'zinia']], ['nada', []]])('%s', (k, esperado) => {
    expect(nomes(horta(projetoCom(c({ horta: k }))))).toEqual(esperado);
  });
  it('frutífera: uma em cada três; sozinha se não há outras; o limoeiro fica só um, no meio', () => {
    expect(horta(projetoCom(c({ fruta: 'morango' }))).pes.filter(p => p.especie === 'morango')).toHaveLength(2);
    expect(nomes(horta(projetoCom(c({ horta: 'nada', fruta: 'tomate' }))))).toEqual(['tomate']);
    const l = horta(projetoCom(c({ fruta: 'limao' }))).pes.filter(p => p.especie === 'limao');
    expect(l).toHaveLength(1);
    expect([l[0].x, l[0].z]).toEqual([0, 0]);
  });
  it('embaixo de um andar, a planta não passa do tampo', () => {
    const livre = horta(projetoCom(c({ nband: 1, vao: 40, fruta: 'tomate' })));
    expect(livre.pes.length).toBeGreaterThan(0);
    expect(Math.max(...livre.pes.map(p => p.h))).toBeLessThan(45);
    expect(horta(projetoCom(c({ fruta: 'tomate' }))).pes.some(p => p.h === PLANTAS_DA_HORTA['tomate'].alt)).toBe(true);
  });
  it('canteiro grande não passa do limite de pés', () => {
    expect(horta(projetoCom(c({ L: 400, W: 200 }))).pes.length).toBeLessThanOrEqual(40);
  });
  it('nada nasce sob a tampa, no molde de cimento, embaixo de um vaso ou num canteiro minúsculo', () => {
    expect(horta(projetoCom(c({ tampa: true }))).pes).toEqual([]);
    expect(horta(projetoCom(c({ L: 10 }))).pes).toEqual([]);
    expect(horta(projetoCom(c(), peca('t', 'tanque', { molde: 'c', x: 200, z: 200 }))).pes).toEqual([]);
    expect(horta(projetoCom(c(), peca('v', 'vaso', { apoio: 'c', x: 75, z: 12, D: 30 }))).pes.length).toBeLessThan(7);
  });
  it('é só desenho: não muda peso nem materiais', () => {
    const r = (k: string) => { const x = calcular(projetoCom(c({ horta: k, fruta: 'limao' }))); return JSON.stringify([x.avisos, itensDeCompra(x), peso(x.projeto, x.projeto.objs[0])]); };
    expect(r('')).toBe(r('nada'));
  });
});
