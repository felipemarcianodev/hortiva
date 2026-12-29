import { calcularForcaArraste } from './superficie';

describe('calcularForcaArraste', () => {
  it('calcularForcaArraste_ObjetoLongeDoAlvo_AumentaNaMesmaProporcao', () => {
    expect(calcularForcaArraste(300, 300)).toBe(1);
    expect(calcularForcaArraste(500, 25)).toBe(20);
    expect(calcularForcaArraste(100, 200)).toBe(0.5);
  });

  it('calcularForcaArraste_ValoresExtremos_NaoTravaNemDispara', () => {
    expect(calcularForcaArraste(9000, 1)).toBe(40);
    expect(calcularForcaArraste(1, 9000)).toBe(0.1);
    for (const [p, a] of [[0, 25], [-10, 25], [100, 0], [NaN, 25]]) expect(calcularForcaArraste(p, a)).toBe(1);
  });
});
