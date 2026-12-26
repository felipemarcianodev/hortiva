import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ferramentasDoProjeto, ordemDeMontagem, passosDaMontagem } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Aba Montar: as peças do projeto na ordem de montagem, com o andamento de cada uma. */
@Component({
  selector: 'app-lista-montagem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="spane">
      <h3>Montar o projeto</h3>
      @if (itens().length) {
        <p class="hint">Siga de cima para baixo. Cada peça abre um passo a passo com desenho, material e ferramentas.</p>
        <ol class="lista-montagem" data-testid="lista-montagem">
          @for (i of itens(); track i.id) {
            <li><button type="button" [attr.data-id]="i.id" [class.pronta]="i.feitos === i.total" (click)="store.abrirMontagem(i.id)">
              <span class="nome">{{ i.nome }}</span>
              <span class="andamento">{{ i.feitos === i.total ? '✓ Pronta' : i.feitos ? i.feitos + ' de ' + i.total + ' passos' : i.total === 1 ? '1 passo' : i.total + ' passos' }}</span>
            </button></li>
          }
        </ol>
        <details class="add"><summary>Ferramentas do projeto ({{ ferramentas().length }})</summary>
          <ul class="ferramentas">@for (f of ferramentas(); track f) { <li>{{ f }}</li> }</ul></details>
      } @else { <p class="hint">Adicione peças ao projeto para ver como montar.</p> }
    </div>`,
})
export class ListaMontagemComponent {
  protected readonly store = inject(ProjetoStore);
  private readonly projeto = computed(() => this.store.resultado().projeto);
  protected readonly itens = computed(() => ordemDeMontagem(this.projeto()).map(o => {
    const total = passosDaMontagem(this.projeto(), o).length;
    return { id: o.id, nome: o.name, total, feitos: Math.min(total, Math.max(0, Math.round(+o.mont || 0))) };
  }).filter(i => i.total > 0));
  protected readonly ferramentas = computed(() => ferramentasDoProjeto(this.projeto()));
}
