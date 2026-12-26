import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisoAtualizacaoComponent } from './compartilhado/componentes/aviso-atualizacao/aviso-atualizacao';
import { PAGINA, SessaoService } from './nucleo/servicos/sessao.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AvisoAtualizacaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sessao.estado() === 'bloqueado') {
      <main class="wrap caderno" data-testid="sem-login">
        <h1>Hortiva</h1>
        <p>O login não respondeu, e ninguém entrou neste navegador ainda. Confira se o Hortiva está no ar e tente de novo.</p>
        <p><button type="button" class="primario" data-testid="tentar-login" (click)="pagina.recarregar()">Tentar de novo</button></p>
      </main>
    } @else {
      <router-outlet />
    }
    <app-aviso-atualizacao />`,
})
export class App {
  protected readonly sessao = inject(SessaoService);
  protected readonly pagina = inject(PAGINA);
}
