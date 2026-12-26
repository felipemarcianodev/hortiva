import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CabecalhoAbasComponent } from '../../layout/cabecalho-abas/cabecalho-abas';
import { DialogoConfirmacaoComponent } from '../../compartilhado/componentes/dialogo-confirmacao/dialogo-confirmacao';
import { ServidorDeEmail } from './email/servidor-de-email';
import { AcessoDeAgentes } from './agentes/acesso-de-agentes';

/** Configurações do Hortiva. */
@Component({
  selector: 'app-configuracoes',
  imports: [CabecalhoAbasComponent, DialogoConfirmacaoComponent, ServidorDeEmail, AcessoDeAgentes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cabecalho-abas />
    <section class="wrap caderno" data-testid="tela-configuracoes">
      <h2>Configurações</h2>
      <app-servidor-de-email />
      <app-acesso-de-agentes />
    </section>
    <app-dialogo-confirmacao />`,
})
export class Configuracoes {}
