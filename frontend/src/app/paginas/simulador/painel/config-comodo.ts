import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CFG } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

const COMODO = ['rw', 'rd', 'rh'];

/** Campos de CFG: as medidas do cômodo (aba Cômodo) ou do material (aba Material), como renderCfg do protótipo. */
@Component({
  selector: 'app-config-comodo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="f">
      @for (c of campos(); track c.k) {
        <label>{{ c.l }}<input type="number" step="any" [attr.data-c]="c.k" [value]="c.valor" (input)="aoDigitar(c.k, $event)"></label>
      }
    </div>`,
})
export class ConfigComodoComponent {
  private readonly store = inject(ProjetoStore);
  readonly grupo = input.required<'comodo' | 'material'>();

  protected readonly campos = computed(() => {
    const cfg = this.store.normalizado().cfg as Record<string, unknown>;
    const doComodo = this.grupo() === 'comodo';
    return CFG.filter(([k]) => COMODO.includes(k) === doComodo)
      .map(([k, l]) => ({ k, l: l.replace(/^Cômodo: (.)/, (_m, c: string) => c.toUpperCase()), valor: String(cfg[k]) }));
  });

  protected aoDigitar(chave: string, ev: Event): void {
    this.store.alterarConfig(chave, (ev.target as HTMLInputElement).value);
  }
}
