import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PALETAS } from '../../../nucleo/modelos/aparencia';
import { AparenciaService } from '../../../nucleo/servicos/aparencia.service';

/** Configurações > Aparência: paleta de cores de quem entrou, a mesma em todos os aparelhos. */
@Component({
  selector: 'app-aparencia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 id="titulo-aparencia">Aparência</h3>
    <div class="cartao mt-2" data-testid="aparencia">
      <div class="paletas" role="group" aria-labelledby="titulo-aparencia">
        @for (p of paletas; track p.valor) {
          <button type="button" class="paleta" [attr.data-testid]="'paleta-' + p.atributo" [attr.aria-pressed]="aparencia.paleta() === p.valor" (click)="aparencia.escolher(p.valor)">
            <span class="amostras" aria-hidden="true">@for (c of p.amostras; track c) { <i [style.background]="c"></i> }</span>
            {{ p.nome }}
          </button>
        }
      </div>
      <p><small>Fica salva na sua conta e vale em todos os aparelhos. O claro e o escuro seguem o aparelho.</small></p>
    </div>`,
})
export class Aparencia {
  protected readonly aparencia = inject(AparenciaService);
  protected readonly paletas = PALETAS;
}
