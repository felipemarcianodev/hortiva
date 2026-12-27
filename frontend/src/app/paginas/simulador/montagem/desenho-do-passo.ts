import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { fmt, MATERIAIS_BRUTOS, medidasDoTanque, type CorteDoTanque, type PlanoDoBruto, type PassoDaMontagem, type Peca } from '../../../../dominio';
import { desenharIso } from './isometrica';

interface Retangulo { x: number; y: number; w: number; h: number; c: string }
interface Rotulo { x: number; y: number; t: string; ax: number; ay: number }

/** Corte do tanque visto de frente. As espessuras são ampliadas, para dar para ver as camadas. */
export function desenharCorte(o: Peca, c: CorteDoTanque): { rets: Retangulo[]; tela: string[]; rotulos: Rotulo[] } {
  const m = medidasDoTanque(o), X0 = 60, X1 = 540, Y1 = 215, H = 120, E = 22, EF = 24, M = 16, rets: Retangulo[] = [], tela: string[] = [], rotulos: Rotulo[] = [];
  const r = (x: number, y: number, w: number, h: number, k: string): void => { if (w > 0 && h > 0) rets.push({ x, y, w, h, c: k }); };
  const topo = Y1 - H, faixa = m.faixa ? 60 : 0, n = m.n, lt = m.faixa ? (X1 - X0 - (n - 1) * faixa) / n : 0;
  const li = m.faixa ? lt - 2 * E : (X1 - X0 - (n + 1) * E) / n;
  const vaos = Array.from({ length: n }, (_, i) => X0 + E + i * (m.faixa ? lt + faixa : li + E));
  r(20, Y1 + (c.molde ? M : 0), 560, 10, c.base === 'piso' ? 'piso' : 'apoio');
  if (c.molde) { r(X0 - M, Y1, X1 - X0 + 2 * M, M, 'molde'); r(X0 - M, topo, M, H, 'molde'); r(X1, topo, M, H, 'molde'); if (faixa) vaos.slice(1).forEach(v => r(v - E - faixa, topo, faixa, H - EF, 'molde')); }
  if (c.lona) { r(X0, topo, 3, H, 'lona'); r(X1 - 3, topo, 3, H, 'lona'); r(X0, Y1 - 3, X1 - X0, 3, 'lona'); }
  r(X0, Y1 - EF * c.fundo, X1 - X0, EF * c.fundo, 'massa');
  const paredes = [...new Set(vaos.flatMap(v => [v - E, v + li]).map(v => Math.round(v * 10) / 10))];
  // Meia camada: a massa entra a partir do lado de fora, encostada no molde.
  if (c.paredes > 0) paredes.forEach((x, i) => { const w = E * c.paredes; r(i === paredes.length - 1 || (!!faixa && i % 2 === 1) ? x + E - w : x, topo, w, H - EF, 'massa'); });
  if (c.tela) {
    tela.push(`M${X0 + E / 2} ${topo + 6}V${Y1 - EF / 2}H${X1 - E / 2}V${topo + 6}`);
    paredes.slice(1, -1).forEach(x => tela.push(`M${x + E / 2} ${topo + 6}V${Y1 - EF / 2}`));
  }
  for (const v of vaos) {
    if (c.imper) { r(v, topo, 4, H - EF, 'imper'); r(v + li - 4, topo, 4, H - EF, 'imper'); r(v, Y1 - EF - 4, li, 4, 'imper'); }
    if (c.agua) r(v + 4, topo + 16, li - 8, H - EF - 20, 'agua');
    if (c.miolo) { r(v, topo, 10, H - EF, 'molde'); r(v + li - 10, topo, 10, H - EF, 'molde'); r(v, Y1 - EF - 10, li, 10, 'molde'); }
    if (c.balde) { const bw = Math.min(70, li - 40); r(v + li / 2 - bw / 2, Y1 - EF - 10 - 62, bw, 62, 'balde'); r(v + li / 2 - bw / 2 + 4, Y1 - EF - 10 - 46, bw - 8, 42, 'agua'); }
  }
  if (c.cobertura) r(X0 - M - 6, topo - 8, X1 - X0 + 2 * M + 12, 6, 'lona');
  const rot = (t: string, x: number, ax: number, ay: number): void => { rotulos.push({ t, x, y: 26, ax, ay }); };
  const v0 = vaos[0], vn = vaos[n - 1];
  if (c.molde) rot('Molde', 40, X0 - M / 2, topo + 20);
  if (c.cobertura) rot('Lona por cima', 300, 300, topo - 6);
  else if (c.balde) rot('Balde com peso', 300, v0 + li / 2, Y1 - EF - 60);
  else if (c.agua) rot('Água', 300, 300, topo + 30);
  if (c.paredes || c.fundo) rot('Massa', 150, c.paredes ? X0 + 4 : X0 + 70, c.paredes ? topo + 30 : Y1 - EF + 4);
  if (c.imper) rot('Impermeabilizante', 430, vn + li - 2, topo + 24);
  else if (c.miolo) rot('Molde de dentro', 440, vn + li - 5, topo + 24);
  else if (c.tela) rot('Tela', 480, X1 - E / 2, topo + 16);
  else if (c.lona) rot('Lona', 480, X1 - 2, topo + 20);
  return { rets, tela, rotulos };
}

/** Tábuas e placas em escala, com a letra e o comprimento de cada pedaço. */
export function desenharPlano(p: PlanoDoBruto) {
  const maior = Math.max(...p.grupos.flatMap(g => g.placas.map(x => x.L))), placas: { titulo: string; comprar: boolean; y: number; w: number; h: number; pedacos: { x: number; y: number; w: number; h: number; t: string }[] }[] = [];
  let y = 0;
  for (const g of p.grupos) {
    // Placa curta cresce até metade da largura, para as letras caberem.
    const e = 600 / Math.max(maior / 2, ...g.placas.map(x => x.L)), un = MATERIAIS_BRUTOS[g.material.t].un;
    g.placas.forEach((b, i) => {
      y += 36;
      const h = Math.max(30, b.W * e), ey = h / b.W;
      placas.push({ titulo: `${un} ${i + 1}: ${fmt(b.L)} × ${fmt(b.W)} cm${b.comprar ? ', para comprar' : ', você já tem'}`, comprar: b.comprar, y, w: b.L * e, h,
        pedacos: b.pedacos.map(q => ({ x: q.x * e, y: y + q.y * ey, w: q.len * e, h: q.wid * ey, t: q.len * e < 26 || q.wid * ey < 24 ? '' : q.len * e < 74 ? q.sigla : `${q.sigla} ${fmt(q.len)}` })) });
      y += h + 6;
    });
  }
  return { placas, alto: Math.ceil(y + 4), legenda: p.legenda };
}

@Component({
  selector: 'app-desenho-do-passo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (plano(); as d) {
      <svg class="plano" [attr.viewBox]="'0 0 600 ' + d.alto" role="img" aria-label="Desenho dos cortes em cada tábua ou placa">
        @for (p of d.placas; track $index) {
          <text x="0" [attr.y]="p.y - 8">{{ p.titulo }}</text>
          <rect x="0" [attr.y]="p.y" [attr.width]="p.w" [attr.height]="p.h" class="c-bruto" [class.comprar]="p.comprar" />
          @for (q of p.pedacos; track $index) {
            <rect [attr.x]="q.x" [attr.y]="q.y" [attr.width]="q.w" [attr.height]="q.h" class="c-pedaco" />
            <text [attr.x]="q.x + q.w / 2" [attr.y]="q.y + q.h / 2 + 8" text-anchor="middle" class="t-pedaco">{{ q.t }}</text>
          }
        }
      </svg>
      <ul class="letras">@for (l of d.legenda; track l.sigla) { <li><strong>{{ l.sigla }}</strong> {{ l.nome }}</li> }</ul>
    } @else if (iso(); as d) {
      @if (d.faces.length) {
        <svg [attr.viewBox]="d.caixa" role="img" [attr.aria-label]="'Desenho do passo: ' + passo().titulo">
          @for (f of d.faces; track $index) {
            <path [attr.d]="f.d" [attr.class]="'f ' + f.tom + ' k-' + f.tipo + (f.nova ? ' nova' : '')" [attr.stroke-width]="f.tom === 'linha' ? f.largura : null" />
          }
        </svg>
        @if (temNovas()) { <p class="legenda"><span class="cor-nova" aria-hidden="true"></span>O que entra neste passo</p> }
      }
    } @else if (corte(); as c) {
      <svg viewBox="0 0 600 262" role="img" [attr.aria-label]="'Corte do tanque no passo: ' + passo().titulo">
        @for (r of c.rets; track $index) { <rect [attr.x]="r.x" [attr.y]="r.y" [attr.width]="r.w" [attr.height]="r.h" [attr.class]="'c-' + r.c" /> }
        @for (t of c.tela; track $index) { <path [attr.d]="t" class="c-tela" /> }
        @for (l of c.rotulos; track l.t) {
          <line [attr.x1]="l.x" y1="32" [attr.x2]="l.ax" [attr.y2]="l.ay" class="seta" /><circle [attr.cx]="l.ax" [attr.cy]="l.ay" r="3" class="ponto" />
          <text [attr.x]="l.x" [attr.y]="l.y" text-anchor="middle">{{ l.t }}</text>
        }
      </svg>
      <p class="legenda">Tanque cortado ao meio, visto de frente. As espessuras estão ampliadas.</p>
    }`,
})
export class DesenhoDoPassoComponent {
  readonly passo = input.required<PassoDaMontagem>();
  readonly peca = input.required<Peca>();
  protected readonly plano = computed(() => { const p = this.passo().cortes; return p ? desenharPlano(p) : null; });
  protected readonly iso = computed(() => { const v = this.passo().vista; return v ? desenharIso(v.antes, v.novas) : null; });
  protected readonly temNovas = computed(() => !!this.passo().vista?.novas.length && !!this.passo().vista?.antes.length);
  protected readonly corte = computed(() => { const c = this.passo().corte; return c ? desenharCorte(this.peca(), c) : null; });
}
