import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { classeDe, MATERIAIS_BRUTOS, medidasDoBruto, planoDoBruto, type MaterialBruto, type Peca, type Projeto } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

const nomeDo = (b: MaterialBruto): string => { const n = MATERIAIS_BRUTOS[b.t].nome; return n[0].toLowerCase() + n.slice(1); };

/** "Montar a partir de": a pessoa informa o material bruto, e as etapas e a lista de compras saem dele. */
@Component({
  selector: 'app-montar-a-partir',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="a-partir" data-testid="montar-a-partir">
      <summary>Montar a partir do material que eu tenho</summary>
      @for (b of lista(); track $index; let i = $index) {
        <div class="bruto">
          <label class="tipo">Material
            <select [value]="b.t" (change)="trocarTipo(i, $any($event.target).value)">
              @for (t of tipos; track t[0]) { <option [value]="t[0]" [selected]="t[0] === b.t">{{ t[1].nome }}</option> }
            </select></label>
          @for (c of campos; track c.k) {
            <label>{{ c.rotulo }}<input type="number" inputmode="decimal" [min]="c.k === 'n' ? 0 : 1" [step]="c.k === 'n' ? 1 : 'any'" [value]="b[c.k]" [attr.data-b]="c.k" (change)="mudar(i, c.k, $any($event.target).value)"></label>
          }
          <button type="button" [attr.aria-label]="'Tirar o material ' + (i + 1)" (click)="tirar(i)">Tirar</button>
        </div>
      } @empty { <p class="hint">Informe o tipo e as medidas da tábua, da chapa ou do isopor. O app monta os cortes, o preparo e o que falta comprar.</p> }
      <div class="acoes"><button type="button" data-testid="mais-material" (click)="acrescentar()">Adicionar material</button></div>
      @if (resultado(); as r) { <p class="resultado" role="status" data-testid="resultado-bruto">{{ r }}</p> }
    </details>`,
})
export class MontarAPartirComponent {
  private readonly store = inject(ProjetoStore);
  readonly peca = input.required<Peca>();
  readonly projeto = input.required<Projeto>();
  protected readonly tipos = Object.entries(MATERIAIS_BRUTOS);
  protected readonly campos: { k: 'L' | 'W' | 'e' | 'n'; rotulo: string }[] = [
    { k: 'L', rotulo: 'Comprimento (cm)' }, { k: 'W', rotulo: 'Largura (cm)' }, { k: 'e', rotulo: 'Grossura (cm)' }, { k: 'n', rotulo: 'Quantas tenho' }];
  protected readonly lista = computed<MaterialBruto[]>(() => { const b = this.peca().bruto; return Array.isArray(b) ? b : []; });
  protected readonly resultado = computed(() => {
    if (!this.lista().length) return '';
    const p = planoDoBruto(this.projeto(), this.peca());
    if (!p) return 'Esse material não serve para esta peça. Confira o tipo e as medidas.';
    const falta = p.grupos.filter(g => g.faltam).map(g => `${g.faltam} × ${nomeDo(g.material)} de ${medidasDoBruto(g.material)}`);
    return [
      falta.length ? `Falta comprar: ${falta.join(' e ')}.` : p.semMaterial.length ? 'O material da lista basta para a parte dele.' : 'Dá para fazer com o que você tem.',
      p.semMaterial.length ? `Ainda sem material na lista: ${p.semMaterial.join(', ').toLowerCase()}.` : '',
      p.semUso.length ? `Não entrou no plano: ${p.semUso.map(b => `${nomeDo(b)} de ${medidasDoBruto(b)}`).join(', ')}.` : '',
    ].filter(Boolean).join(' ');
  });

  private gravar(l: MaterialBruto[]): void { this.store.mudarBruto(this.peca().id, l); }
  private trocar(i: number, p: Partial<MaterialBruto>): void { this.gravar(this.lista().map((b, k) => k === i ? { ...b, ...p } : b)); }

  protected acrescentar(): void {
    // No tanque, depois da madeira de fora vem o isopor de dentro, que em geral ainda vai ser comprado.
    const l = this.lista(), isopor = this.peca().type === 'tanque' && l.length > 0 && !l.some(b => classeDe(b) === 'isopor'), t = isopor ? 'isopor' : 'tabua';
    this.gravar([...l, { t, ...MATERIAIS_BRUTOS[t].padrao, n: isopor ? 0 : 1 }]);
  }
  protected trocarTipo(i: number, t: string): void { this.trocar(i, { t, ...MATERIAIS_BRUTOS[t].padrao }); }
  protected mudar(i: number, k: 'L' | 'W' | 'e' | 'n', valor: string): void { this.trocar(i, { [k]: Math.max(0, +valor || 0) }); }
  protected tirar(i: number): void { this.gravar(this.lista().filter((_, k) => k !== i)); }
}
