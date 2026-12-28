import { analisarMesa, compararMudancas, type CargaNaMesa } from './analise-mesa';
import { peca } from './auxiliar';
import { calcularCargaDesmontavel } from './mesa-desmontavel';

const mesa = (e: Record<string, unknown> = {}): any => peca('m1', 'mesa', { modelo: 'pes', L: 150, W: 55, H: 90, et: 1.5, ntab: 2, quadro: '5', recl: 10, recw: 2.5, ...e });
const bacia: CargaNaMesa = { kg: 82, centro: 0, apoio: 50, fundo: 45, altura: 12 };

describe('análise da mesa de quatro pés', () => {
  it('analisarMesa_QuadroDe5Com82Kg_BateComAContaAMao', () => {
    const [v] = analisarMesa(mesa(), { ...bacia, apoio: 0 }).vigas, W = 2 * 50 ** 3 / 6;
    // Só a carga: P·L/4. O peso da mesa soma de 5% a 15%.
    const soCarga = 82 * 9.81 * 1150 / 4 / W;
    expect(v.tensao).toBeGreaterThan(soCarga * 1.05);
    expect(v.tensao).toBeLessThan(soCarga * 1.15);
    expect(v.flechaFinal).toBeCloseTo(3 * v.flecha, 9);
  });

  it('analisarMesa_MadeiraMaisAlta_DaMaisFolgaECedeMenos', () => {
    const [cinco, ripa, sete] = ['5', '', '7.5'].map(quadro => analisarMesa(mesa({ quadro }), bacia));
    expect(cinco.fraca.nome).toBe('as peças compridas do quadro');
    expect(cinco.fraca.folga).toBeLessThan(ripa.fraca.folga);
    expect(ripa.fraca.folga).toBeLessThan(sete.fraca.folga);
    expect(cinco.fraca.usoDaFlecha).toBeGreaterThan(1);
    expect(sete.fraca.usoDaFlecha).toBeLessThan(1);
    expect(sete.fraca.chance).toBeLessThan(cinco.fraca.chance);
  });

  it('analisarMesa_CargaMaximaDoModelo_FicaNoLimiteDaFlechaContandoOPesoDaMesa', () => {
    for (const e of [{}, { L: 120 }, { quadro: '', L: 200 }]) {
      const o = mesa(e), kg = calcularCargaDesmontavel(o);
      expect(kg).toBeLessThan(120);
      expect(analisarMesa(o, { ...bacia, kg }).vigas[0].usoDaFlecha).toBeCloseTo(1, 6);
    }
    expect(() => analisarMesa(mesa(), { ...bacia, fundo: 0 })).not.toThrow();
  });

  it('analisarMesa_RipaNoChaoEAltura_MudamOTombamento', () => {
    const f = (e: Record<string, unknown>): number => analisarMesa(mesa(e), bacia).tombamento.empurrao;
    expect(f({ pisa: 70 }) / f({})).toBeCloseTo(70 / 40, 1);
    expect(f({ H: 75 })).toBeGreaterThan(f({}));
    expect(analisarMesa(mesa(), bacia).vazia.empurrao).toBeLessThan(f({}));
    expect(() => analisarMesa(mesa(), { ...bacia, kg: 0 })).toThrow(RangeError);
  });

  it('compararMudancas_MesaFraca_SugereSoOQueAjudaEmOrdem', () => {
    const c = compararMudancas(mesa({ pisa: 70 }), bacia), titulos = c.map(x => x.titulo), ganhos = c.map(x => Math.max(x.ganhoDeFolga, x.ganhoDeFirmeza));
    expect(titulos[0]).toContain('7,5 × 7,5');
    expect(titulos).toContain('Pôr o peso perto de uma ponta');
    expect(titulos).not.toContain('Tábua 1 cm mais grossa no tampo');
    expect(titulos).not.toContain('Ripa no chão, 15 cm mais larga que a mesa');
    expect(ganhos).toEqual([...ganhos].sort((a, b) => b - a));
  });
});
