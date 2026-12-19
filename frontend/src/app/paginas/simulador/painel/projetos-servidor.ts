import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Projeto atual (com o nome editável) e a lista de projetos guardados no servidor. */
@Component({
  selector: 'app-projetos-servidor',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="nome-projeto">Nome do projeto
      <input type="text" maxlength="200" data-testid="nome-projeto" [value]="store.nomeDoProjeto()" (change)="renomear($event)">
    </label>
    <div class="act">
      <button type="button" data-testid="novo-projeto" (click)="store.criarNovoProjeto()">Criar projeto novo</button>
      <a routerLink="/" class="ver-todos" data-testid="ver-todos-projetos">Ver todos os projetos</a>
    </div>
    <p class="hint">Projetos no servidor</p>
    <div class="objs" data-testid="lista-de-projetos">
      @for (p of store.projetosDoServidor(); track p.id) {
        <span class="inline-flex items-center gap-1">
          <button type="button" [attr.data-id]="p.id" [attr.aria-pressed]="p.id === store.projetoDoServidorId()" (click)="store.abrirProjeto(p.id)">
            {{ p.nome }} <small class="via">versão {{ p.versao }}</small>
          </button>
          <button type="button" class="excluir-projeto" data-testid="excluir-projeto" [attr.data-id]="p.id"
                  [attr.aria-label]="'Excluir o projeto ' + p.nome" title="Excluir projeto" (click)="store.excluirProjeto(p.id)">✕</button>
        </span>
      } @empty {
        <p class="hint">Nenhum projeto no servidor ainda.</p>
      }
    </div>`,
  styles: `.nome-projeto { display: block; margin-bottom: 8px; } .nome-projeto input { width: 100%; }`,
})
export class ProjetosServidorComponent {
  protected readonly store = inject(ProjetoStore);

  protected renomear(ev: Event): void {
    const campo = ev.target as HTMLInputElement;
    this.store.renomear(campo.value);
    campo.value = this.store.nomeDoProjeto();
  }
}
