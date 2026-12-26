/** Torção de dois dedos na tela: quanto a linha entre eles girou desde o último movimento. */
export class Torcao {
  /** Giro ignorado no começo, em radianos: quem só dá zoom sempre torce um pouco os dedos. */
  static readonly FOLGA = 0.12;
  private readonly dedos = new Map<number, [number, number]>();
  private angulo = 0;
  private acumulado = 0;
  private girando = false;

  pressionar(id: number, x: number, y: number): void { this.dedos.set(id, [x, y]); this.recomecar(); }
  soltar(id: number): void { if (this.dedos.delete(id)) this.recomecar(); }

  /** Giro em radianos, positivo no sentido horário da tela; 0 sem dois dedos ou dentro da folga. */
  mover(id: number, x: number, y: number): number {
    if (!this.dedos.has(id)) return 0;
    this.dedos.set(id, [x, y]);
    if (this.dedos.size !== 2) return 0;
    const a = this.medir(), d = Math.atan2(Math.sin(a - this.angulo), Math.cos(a - this.angulo));
    this.angulo = a;
    if (this.girando) return d;
    this.acumulado += d;
    this.girando = Math.abs(this.acumulado) > Torcao.FOLGA;
    return 0;
  }

  private recomecar(): void {
    this.acumulado = 0;
    this.girando = false;
    if (this.dedos.size === 2) this.angulo = this.medir();
  }

  private medir(): number {
    const [a, b] = [...this.dedos.values()];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
}
