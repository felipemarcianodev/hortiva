import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Cabeçalho com o título e as duas abas: Montagem 3D (`/`) e Cotações e status (`/cotacoes`). */
@Component({
  selector: 'app-cabecalho-abas',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="topo">
      <div class="wrap">
        <h1>Simulador do espaço de cultivo</h1>
        <nav class="tabs" aria-label="Abas">
          <a routerLink="/" routerLinkActive ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }" data-testid="aba-montagem">Montagem 3D</a>
          <a routerLink="/cotacoes" routerLinkActive ariaCurrentWhenActive="page" data-testid="aba-cotacoes">Cotações e status</a>
        </nav>
      </div>
    </header>`,
})
export class CabecalhoAbasComponent {}
