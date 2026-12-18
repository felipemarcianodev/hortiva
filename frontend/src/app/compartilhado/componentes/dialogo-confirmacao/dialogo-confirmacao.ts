import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Confirmação própria (no lugar de window.confirm). */
@Component({
  selector: 'app-dialogo-confirmacao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.confirmacao(); as c) {
      <div class="fundo-dialogo" (click)="store.cancelarConfirmacao()" (keydown.escape)="store.cancelarConfirmacao()" role="presentation">
        <div class="dialogo" role="alertdialog" aria-modal="true" aria-labelledby="dlg-titulo" aria-describedby="dlg-texto" (click)="$event.stopPropagation()">
          <h3 id="dlg-titulo">{{ c.titulo }}</h3>
          <p id="dlg-texto">{{ c.texto }}</p>
          <div class="act">
            <button type="button" data-testid="cancelar" (click)="store.cancelarConfirmacao()">Cancelar</button>
            <button type="button" class="del" data-testid="confirmar" (click)="store.confirmar()">{{ c.rotuloConfirmar }}</button>
          </div>
        </div>
      </div>
    }`,
})
export class DialogoConfirmacaoComponent {
  protected readonly store = inject(ProjetoStore);
}
