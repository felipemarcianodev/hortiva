import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Versões do projeto atual no servidor, com "Restaurar" atrás de uma confirmação própria. */
@Component({
  selector: 'app-versoes-projeto',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="hint">Versões do projeto atual</p>
    <ul class="versoes" data-testid="lista-de-versoes">
      @for (v of store.versoesDoProjeto(); track v.id; let primeira = $first) {
        <li>
          <span>Versão {{ v.versao }} <small class="via">{{ v.criadoEm | date: 'dd/MM/yyyy HH:mm' }}</small></span>
          @if (!primeira) { <button type="button" data-testid="restaurar" [attr.data-id]="v.id" (click)="pedir(v.id, v.versao)">Restaurar</button> }
          @else { <small class="via">atual</small> }
        </li>
      } @empty {
        <li class="hint">Nenhuma versão ainda.</li>
      }
    </ul>`,
  styles: `.versoes { list-style: none; margin: 0 0 12px; padding: 0; } .versoes li { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 4px 0; }`,
})
export class VersoesProjetoComponent {
  protected readonly store = inject(ProjetoStore);

  protected pedir(versaoId: string, numero: number): void {
    this.store.pedirConfirmacao({
      titulo: 'Restaurar versão',
      texto: `Voltar o projeto para a versão ${numero}? A versão atual continua no histórico e você pode voltar a ela depois.`,
      rotuloConfirmar: 'Restaurar',
      aoConfirmar: () => this.store.restaurarVersao(versaoId),
    });
  }
}
