import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CabecalhoAbasComponent } from '../../layout/cabecalho-abas/cabecalho-abas';
import { DialogoConfirmacaoComponent } from '../../compartilhado/componentes/dialogo-confirmacao/dialogo-confirmacao';
import { CopiaDeSeguranca } from './backup/copia-de-seguranca';
import { ServidorDeEmail } from './email/servidor-de-email';
import { SessaoService } from '../../nucleo/servicos/sessao.service';
import { Aparencia } from './aparencia/aparencia';
import { SuaConta } from './conta/sua-conta';
import { AcessoDeAgentes } from './agentes/acesso-de-agentes';

/** Configurações do Hortiva. */
@Component({
  selector: 'app-configuracoes',
  imports: [CabecalhoAbasComponent, DialogoConfirmacaoComponent, SuaConta, Aparencia, ServidorDeEmail, CopiaDeSeguranca, AcessoDeAgentes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cabecalho-abas />
    <section class="wrap caderno" data-testid="tela-configuracoes">
      <h2>Configurações</h2>
      <app-sua-conta />
      <app-aparencia />
      @if (sessao.administrador()) { <app-servidor-de-email /><app-copia-de-seguranca /> }
      <app-acesso-de-agentes />
    </section>
    <app-dialogo-confirmacao />`,
})
export class Configuracoes { protected readonly sessao = inject(SessaoService); }
