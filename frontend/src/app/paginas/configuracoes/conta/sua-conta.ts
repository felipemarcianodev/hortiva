import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SessaoService } from '../../../nucleo/servicos/sessao.service';

/** Configurações > Sua conta: quem entrou, troca de senha (na tela do Keycloak) e saída. */
@Component({
  selector: 'app-sua-conta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Sua conta</h3>
    <div class="cartao mt-2" data-testid="sua-conta">
      <p>Você entrou como <b>{{ sessao.usuario()?.nome }}</b>.</p>
      <div class="flex flex-wrap gap-2">
        <button type="button" data-testid="trocar-senha" [disabled]="!conectado()" (click)="sessao.trocarSenha()">Trocar senha</button>
        <button type="button" data-testid="sair" [disabled]="!conectado()" (click)="sessao.encerrar()">Sair</button>
      </div>
      @if (!conectado()) { <p><small>Sem falar com o login agora: dá para trocar a senha e sair quando ele voltar.</small></p> }
    </div>`,
})
export class SuaConta {
  protected readonly sessao = inject(SessaoService);
  protected conectado(): boolean { return this.sessao.estado() === 'conectado'; }
}
