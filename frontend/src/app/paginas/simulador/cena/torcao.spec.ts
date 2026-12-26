import { Torcao } from './torcao';

describe('torção de dois dedos', () => {
  const comDois = (): Torcao => { const t = new Torcao(); t.pressionar(1, 0, 0); t.pressionar(2, 100, 0); return t; };
  const ponto = (graus: number): [number, number] => [100 * Math.cos(graus * Math.PI / 180), 100 * Math.sin(graus * Math.PI / 180)];

  it('gira no sentido dos dedos, depois da folga', () => {
    const t = comDois();
    expect(t.mover(2, ...ponto(3))).toBe(0);
    expect(t.mover(2, ...ponto(10))).toBe(0);
    expect(t.mover(2, ...ponto(20))).toBeCloseTo(10 * Math.PI / 180, 6);
    expect(t.mover(2, ...ponto(15))).toBeCloseTo(-5 * Math.PI / 180, 6);
  });

  it('abrir os dedos em linha reta, um dedo só ou três dedos não giram', () => {
    const t = comDois();
    expect(t.mover(2, 300, 0)).toBe(0);
    t.soltar(1);
    expect(t.mover(2, 0, 300)).toBe(0);
    const u = comDois();
    u.pressionar(3, 50, 50);
    expect(u.mover(2, 0, 100)).toBe(0);
    expect(u.mover(9, 0, 100)).toBe(0);
  });

  it('passa de 180° para -180° sem salto', () => {
    const t = new Torcao();
    t.pressionar(1, 0, 0); t.pressionar(2, ...ponto(160));
    t.mover(2, ...ponto(175));
    expect(t.mover(2, ...ponto(185))).toBeCloseTo(10 * Math.PI / 180, 6);
  });
});
