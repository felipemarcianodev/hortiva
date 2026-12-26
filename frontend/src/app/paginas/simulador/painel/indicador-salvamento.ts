import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ProjetoStore, type EstadoDeSalvamento } from '../../../nucleo/servicos/projeto.store';

const TEXTOS: Record<EstadoDeSalvamento, string> = {
  salvo: 'Salvo',
  salvando: 'Salvando…',
  'sem-conexao': 'Sem conexão: guardado neste aparelho',
  conflito: 'Conflito',
};

/** Estado do salvamento automático, sempre visível perto do palco e anunciado aos leitores de tela. */
@Component({
  selector: 'app-indicador-salvamento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="estado-salvamento" role="status" aria-live="polite" data-testid="indicador-salvamento" [attr.data-estado]="store.estadoDeSalvamento()">{{ texto() }}</div>`,
  styles: `
    .estado-salvamento { position: absolute; top: 10px; right: 12px; z-index: 2; padding: 4px 10px; border-radius: 999px; font-size: 13px;
      background: var(--vidro); color: var(--ink); pointer-events: none; }
    .estado-salvamento[data-estado=sem-conexao] { background: var(--aviso); color: var(--sobre-aviso); }
    .estado-salvamento[data-estado=conflito] { background: #8a2c0c; color: #fff; }
  `,
})
export class IndicadorSalvamentoComponent {
  protected readonly store = inject(ProjetoStore);
  protected readonly texto = computed(() => TEXTOS[this.store.estadoDeSalvamento()]);
}
