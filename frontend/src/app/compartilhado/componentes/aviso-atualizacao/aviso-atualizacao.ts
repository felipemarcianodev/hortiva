import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AtualizacaoAppService } from '../../../nucleo/servicos/atualizacao-app.service';

/** Faixa "Há uma versão nova" com o botão Atualizar; só aparece quando o service worker tem versão nova pronta. */
@Component({
  selector: 'app-aviso-atualizacao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (atualizacao.disponivel()) {
      <div class="fixed bottom-3 left-3 right-3 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-(--ink) px-4 py-3 text-(--card) shadow-lg"
        role="status" data-testid="aviso-atualizacao">
        <span>Há uma versão nova do Hortiva.</span>
        <button type="button" class="min-h-11 rounded-lg border-0 bg-(--card) px-4 font-bold text-(--ink)" data-testid="atualizar" (click)="atualizacao.atualizar()">Atualizar</button>
      </div>
    }`,
})
export class AvisoAtualizacaoComponent {
  protected readonly atualizacao = inject(AtualizacaoAppService);
}
