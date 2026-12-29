import { calcular, carregarProjeto } from '../../../../dominio';
import { peca } from '../../../../dominio/auxiliar';
import { agruparPartes, descreverPeca } from './descricao';
import { cardumes, numeroDePeixes, superficieDaPeca } from './descricao-animacao';

const descrever = (extra: Record<string, unknown>, ...outras: Array<Record<string, unknown>>) => {
  const r = calcular(carregarProjeto({ cfg: {}, seq: 9, objs: [peca('b', 'bacia', { x: 50, z: 40, ...extra }), ...outras] })), S = r.projeto, partes = agruparPartes(r);
  const malhas = (id: string) => descreverPeca(S, S.objs.find(o => o.id === id)!, partes.get(id) ?? [], { selId: null, soEmCotacao: false }).malhas;
  return { S, bacia: S.objs[0], malhas };
};

describe('bacia na cena', () => {
  it('descreverPeca_Bacia_AfinaParaBaixoECabeNaCaixaDaPeca', () => {
    const { malhas } = descrever({}), casco = malhas('b').filter(m => m.geo.t === 'cilindro');
    expect(casco).toHaveLength(5);
    const parede = casco[0].geo as { rs: number; ri: number };
    expect(parede.ri / parede.rs).toBeCloseTo(0.75, 5);
    for (const m of casco) expect(2 * (m.geo as { rs: number }).rs).toBeLessThanOrEqual(75.01);
  });

  it('cardumes_SoABaciaComPeixes_TemCardume', () => {
    for (const [conteudo, n] of [['peixes', 1], ['plantas', 0], ['terra', 0]] as const) {
      const { S, bacia } = descrever({ conteudo, peixes: 12 });
      expect(cardumes(S)).toHaveLength(n);
      expect(numeroDePeixes(bacia)).toBe(n * 12);
    }
  });

  it('superficieDaPeca_BaciaNoChao_FicaNaFolga', () => {
    const { S, bacia } = descrever({ folga: 5 });
    expect(superficieDaPeca(S, bacia)).toBeCloseTo(27.6 - 5, 5);
  });

  it('descreverPeca_PlantasETerra_BalancamNaAnimacao', () => {
    for (const conteudo of ['plantas', 'terra']) expect(descrever({ conteudo }).malhas('b').some(m => m.mov === 'balanca')).toBe(true);
    expect(descrever({}).malhas('b').some(m => m.mov)).toBe(false);
  });

  it('descreverPeca_AreiaNaBacia_EhRedonda', () => {
    const areia = (rot: number) => descrever({ rot }, peca('a', 'areia', { em: 'b' })).malhas('a')[0];
    expect(areia(0).geo.t).toBe('cilindro');
    expect(areia(0).esc![2]).toBeCloseTo(1 / areia(90).esc![2], 1);
  });
});
