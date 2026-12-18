import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { cobrirComIsopor, cortarIsoporEmVolta, rectSub } from './isopor';

describe('rectSub', () => {
  it('divide o retângulo em volta do obstáculo e descarta sobras menores que 2 cm', () => {
    expect(rectSub([[0, 100, 0, 50]], [40, 60, 10, 30])).toEqual([[0, 40, 0, 50], [60, 100, 0, 50], [40, 60, 0, 10], [40, 60, 30, 50]]);
    expect(rectSub([[0, 100, 0, 50]], [1, 100, 0, 50])).toEqual([]);
  });
  it('mantém o retângulo quando não há sobreposição', () => {
    expect(rectSub([[0, 10, 0, 10]], [20, 30, 0, 10])).toEqual([[0, 10, 0, 10]]);
  });
});

describe('isopor', () => {
  it('cobre o fundo com placas de 100 x 50 e usa seq para os ids', () => {
    const p = projetoCom();
    const r = cobrirComIsopor(p, 'fundo');
    // fundo: 300 x 260 com placas de 100 x 50: 3 colunas x 6 linhas (a última com 10 cm)
    expect(r.objs).toHaveLength(18);
    expect(r.objs[0]).toMatchObject({ id: 'o101', name: 'Isopor do fundo 1', L: 100, H: 50, pos: 0, y: 0 });
    expect(r.seq).toBe(118);
    expect(p.objs).toHaveLength(0);
    expect(p.seq).toBe(100);
  });
  it('recorta o isopor em volta da janela', () => {
    const p = projetoCom(peca('o1', 'janela', { pos: 100, L: 100, y: 100, H: 100 }), peca('o2', 'isopor', { name: 'Placa', L: 300, H: 260, pos: 0, y: 0 }));
    const r = cortarIsoporEmVolta(p, 'o2');
    expect(r.objs.some(o => o.id === 'o2')).toBe(false);
    const pedacos = r.objs.filter(o => o.type === 'isopor');
    expect(pedacos.map(o => o.name)).toEqual(['Placa a', 'Placa b', 'Placa c', 'Placa d']);
    const area = pedacos.reduce((s, o) => s + o.L * o.H, 0);
    expect(area).toBe(300 * 260 - 100 * 100);
    expect(calcular(r).iso.length).toBeGreaterThan(0);
  });
  it('não muda nada quando o isopor não encosta em obstáculos', () => {
    const p = projetoCom(peca('o2', 'isopor', { L: 100, H: 50 }));
    expect(cortarIsoporEmVolta(p, 'o2').objs).toHaveLength(1);
  });
});
