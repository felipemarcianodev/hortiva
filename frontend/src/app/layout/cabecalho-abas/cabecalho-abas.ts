import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ConexaoService } from '../../nucleo/servicos/conexao.service';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';

/** Cabeçalho com o título e as abas: Projetos (`/`), Caderno (`/caderno`), Montagem 3D (`/montagem`), Cotações e status (`/cotacoes`) e Configurações (`/configuracoes`). */
@Component({
  selector: 'app-cabecalho-abas',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="topo">
      <div class="wrap">
        <h1>Simulador do espaço de cultivo</h1>
        <p class="projeto-atual" data-testid="projeto-atual">Projeto aberto: <b>{{ store.nomeDoProjeto() }}</b></p>
        <nav class="tabs" aria-label="Abas">
          <a routerLink="/" routerLinkActive ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }" data-testid="aba-projetos">Projetos</a>
          <a routerLink="/caderno" routerLinkActive ariaCurrentWhenActive="page" data-testid="aba-caderno">Caderno</a>
          <a routerLink="/montagem" routerLinkActive ariaCurrentWhenActive="page" data-testid="aba-montagem">Montagem 3D</a>
          <a routerLink="/cotacoes" routerLinkActive ariaCurrentWhenActive="page" data-testid="aba-cotacoes">Cotações e status</a>
          <a routerLink="/configuracoes" routerLinkActive ariaCurrentWhenActive="page" data-testid="aba-configuracoes">Configurações</a>
        </nav>
      </div>
      @if (!conexao.online()) {
        <p class="m-0 bg-[#6b4a00] px-4 py-1 text-center text-[13px] text-[#fff3d6]" role="status" data-testid="sem-internet">
          Sem internet: o que você mudar fica guardado neste aparelho e sobe quando a conexão voltar.
        </p>
      }
    </header>`,
})
export class CabecalhoAbasComponent {
  protected readonly conexao = inject(ConexaoService);
  protected readonly store = inject(ProjetoStore);
}
