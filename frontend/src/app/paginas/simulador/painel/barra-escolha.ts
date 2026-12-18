import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Barra do modo de escolha (startPick e endPick do protótipo). */
@Component({
  selector: 'app-barra-escolha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.escolha(); as e) {
      <div class="pickbar" role="status">
        <span>{{ e.texto }} <small class="esc">(Esc cancela)</small></span>
        <button type="button" (click)="store.encerrarEscolha()">Cancelar</button>
      </div>
    }`,
})
export class BarraEscolhaComponent {
  protected readonly store = inject(ProjetoStore);
}
