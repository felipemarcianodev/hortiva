import { calcularCargaMaxima, calcularNormal, calcularTombamento, calcularViga, compararResistencia, MADEIRA_FRACA } from './resistencia';

/** Resistência da madeira fraca com carga parada: 14 × 0,42 MPa. */
const R = 5.88;
const S = { b: 5, h: 5, n: 2 }, E = 6000, N = 9.81;
const I = 2 * 50 ** 4 / 12, L = 1150;

describe('vigas contra as fórmulas da resistência dos materiais', () => {
  it('calcularViga_CargaNoMeio_DaPLSobre4EPL3Sobre48EI', () => {
    const v = calcularViga(115, S, [{ kg: 60, centro: 0, largura: 0 }]), P = 60 * N;
    expect(v.momento).toBeCloseTo(P * L / 4, 3);
    expect(v.flecha).toBeCloseTo(P * L ** 3 / (48 * E * I), 6);
    expect(v.tensao).toBeCloseTo(P * L / 4 / (2 * 50 ** 3 / 6), 6);
    expect(v.apoio).toBeCloseTo(30, 6);
  });

  it('calcularViga_CargaEspalhada_DaWL2Sobre8E5WL4Sobre384EI', () => {
    const v = calcularViga(115, S, [{ kg: 60, centro: 0, largura: 115 }]), P = 60 * N;
    expect(Math.abs(v.momento / (P * L / 8) - 1)).toBeLessThan(0.002);
    expect(Math.abs(v.flecha / (5 * P * L ** 3 / (384 * E * I)) - 1)).toBeLessThan(0.002);
  });

  it('calcularViga_CargaForaDoMeio_DaPabSobreLEFicaIgualNoEspelho', () => {
    const c = (centro: number) => calcularViga(100, S, [{ kg: 50, centro, largura: 0 }]), v = c(-25);
    expect(v.momento).toBeCloseTo(50 * N * 250 * 750 / 1000, 3);
    expect(v.apoio).toBeCloseTo(37.5, 6);
    // Flecha máxima: P·b·(L² − b²)^1,5 / (9·√3·E·I·L), com b = 250.
    expect(Math.abs(v.flecha / (50 * N * 250 * (1000 ** 2 - 250 ** 2) ** 1.5 / (9 * Math.sqrt(3) * E * I * 1000)) - 1)).toBeLessThan(0.001);
    expect(c(25).momento).toBeCloseTo(v.momento, 6);
    expect(c(25).flecha).toBeCloseTo(v.flecha, 6);
  });

  it('calcularViga_LeisDeEscala_DobroDaAlturaEDoVao', () => {
    const c = (vao: number, h: number) => calcularViga(vao, { b: 5, h, n: 1 }, [{ kg: 10, centro: 0, largura: 0 }]);
    expect(c(100, 5).flecha / c(100, 10).flecha).toBeCloseTo(8, 6);
    expect(c(100, 5).tensao / c(100, 10).tensao).toBeCloseTo(4, 6);
    expect(c(200, 5).flecha / c(100, 5).flecha).toBeCloseTo(8, 6);
    expect(() => c(0, 5)).toThrow(RangeError);
  });

  it('calcularCargaMaxima_NoLimite_CumpreResistenciaEFlecha', () => {
    for (const [vao, s] of [[115, S], [30, { b: 55, h: 1.5, n: 1 }], [20, { b: 2, h: 2, n: 1 }]] as const) {
      const kg = calcularCargaMaxima(vao, s, 50, 1), v = calcularViga(vao, s, [{ kg, centro: 0, largura: Math.min(50, vao) }, { kg: 1, centro: 0, largura: vao }]);
      const usoResistencia = v.tensao / (R / 1.4), usoFlecha = 3 * v.flecha / (vao * 10 / 200);
      expect(Math.max(usoResistencia, usoFlecha)).toBeCloseTo(1, 6);
    }
    expect(calcularCargaMaxima(115, S, 50, 500)).toBe(0);
  });
});

describe('chance de falha', () => {
  it('calcularNormal_ValoresDeTabela', () => {
    for (const [z, p] of [[0, 0.5], [1, 0.8413447], [-1.645, 0.0499849], [-3, 0.0013499]]) expect(calcularNormal(z)).toBeCloseTo(p, 6);
  });

  it('compararResistencia_FolgaECarga_AndamJuntas', () => {
    expect(compararResistencia(R).folga).toBeCloseTo(1, 9);
    expect(compararResistencia(R).chance).toBeGreaterThan(0.05);
    expect(compararResistencia(R).chance).toBeLessThan(0.07);
    expect(compararResistencia(3).chance).toBeLessThan(compararResistencia(5).chance);
    expect(compararResistencia(0)).toEqual({ folga: Infinity, chance: 0 });
  });

  it('compararResistencia_ContraSorteioDe200Mil_BateComAFormula', () => {
    // Gerador congruente com semente fixa: o resultado é sempre o mesmo.
    let x = 12345;
    const sortear = (): number => { x = (x * 48271) % 2147483647; return x / 2147483647; };
    const normal = (): number => Math.sqrt(-2 * Math.log(sortear())) * Math.cos(2 * Math.PI * sortear());
    const s = Math.sqrt(Math.log(1 + MADEIRA_FRACA.variacao ** 2)), sc = Math.sqrt(Math.log(1.01)), n = 200000;
    for (const tensao of [4.2, R, 7.5]) {
      let falhas = 0;
      for (let i = 0; i < n; i++) if (tensao * Math.exp(sc * normal()) > R * Math.exp(1.645 * s) * Math.exp(s * normal())) falhas++;
      const p = compararResistencia(tensao).chance;
      expect(Math.abs(falhas / n - p)).toBeLessThan(4 * Math.sqrt(p * (1 - p) / n));
    }
  });
});

describe('tombamento', () => {
  it('calcularTombamento_MomentoEAngulo', () => {
    const t = calcularTombamento(25, 100, [{ kg: 20, altura: 50 }, { kg: 20, altura: 0 }]);
    expect(t.empurrao).toBeCloseTo(10, 9);
    expect(t.angulo).toBeCloseTo(45, 9);
    const torto = (lado: number): number => calcularTombamento(25, 100, [{ kg: 20, altura: 50 }, { kg: 20, altura: 0, lado }]).empurrao;
    expect(torto(10)).toBeCloseTo((20 * 25 + 20 * 15) / 100, 9);
    expect(torto(-10)).toBeCloseTo(torto(10), 9);
    expect(torto(80)).toBe(0);
    expect(calcularTombamento(25, 0, [])).toEqual({ empurrao: 0, angulo: 0 });
  });
});
