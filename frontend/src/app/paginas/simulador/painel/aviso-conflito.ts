import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Aviso de conflito (outra aba ou aparelho salvou antes): duas saídas, nenhuma perde dado sem a pessoa escolher. */
@Component({
  selector: 'app-aviso-conflito',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.conflito(); as c) {
      <div class="warn conflito" role="alert" data-testid="aviso-conflito">
        <p class="msg">Este projeto mudou no servidor (agora na versão {{ c.versaoAtual }}) enquanto você editava. O que você quer fazer?</p>
        <div class="act">
          <button type="button" data-testid="carregar-servidor" (click)="store.carregarVersaoDoServidor()">Carregar a versão do servidor</button>
          <button type="button" data-testid="manter-minha" (click)="store.manterMinhaVersao()">Manter a minha</button>
        </div>
        <p class="hint">Carregar a versão do servidor descarta as suas mudanças. Manter a minha grava a sua por cima; a do servidor continua no histórico de versões.</p>
      </div>
    }`,
})
export class AvisoConflitoComponent {
  protected readonly store = inject(ProjetoStore);
}
