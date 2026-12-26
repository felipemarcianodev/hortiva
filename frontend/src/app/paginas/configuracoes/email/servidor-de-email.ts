import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ErroDaApi } from '../../../nucleo/modelos/erro-da-api';
import { ConfiguracaoDeEmail } from '../../../nucleo/modelos/lembrete';
import { LembretesApiService } from '../../../nucleo/servicos/lembretes-api.service';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Configurações > E-mail: o servidor SMTP que manda os lembretes. A senha nunca volta da API. */
@Component({
  selector: 'app-servidor-de-email',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './servidor-de-email.html',
  host: { class: 'flex flex-col gap-[14px]' },
})
export class ServidorDeEmail {
  private readonly api = inject(LembretesApiService);
  private readonly projeto = inject(ProjetoStore);

  protected readonly atual = signal<ConfiguracaoDeEmail | null>(null);
  protected readonly ocupado = signal<'' | 'salvando' | 'testando'>('');
  protected readonly erro = signal('');
  protected readonly aviso = signal('');
  /** O teste usa o que está salvo: com mudança na tela, ele espera. */
  protected readonly alterado = signal(false);

  constructor() { this.carregar(); }

  protected carregar(): void {
    this.erro.set('');
    this.api.obterEmail().subscribe({ next: c => this.atual.set(c), error: (e: ErroDaApi) => this.erro.set(e.mensagem) });
  }

  protected salvar(ev: Event): void {
    ev.preventDefault();
    if (this.ocupado()) return;
    const form = ev.target as HTMLFormElement, campo = (nome: string) => form.elements.namedItem(nome) as HTMLInputElement;
    const texto = (nome: string) => campo(nome).value.trim();
    this.comecar('salvando');
    this.api.salvarEmail({
      servidor: texto('servidor'), porta: +texto('porta'), conexaoSegura: campo('segura').checked, usuario: texto('usuario'), senha: campo('senha').value,
      remetente: texto('remetente'), nomeDoRemetente: texto('nomeDoRemetente'), destinatario: texto('destinatario'),
    }).subscribe({
      next: c => {
        this.ocupado.set('');
        this.atual.set(c);
        campo('senha').value = '';
        this.alterado.set(false);
        this.aviso.set('Configuração salva. Envie um teste para conferir.');
      },
      error: (e: ErroDaApi) => this.falhar(e),
    });
  }

  protected testar(): void {
    this.comecar('testando');
    this.api.testarEmail().subscribe({
      next: r => { this.ocupado.set(''); this.aviso.set(`E-mail de teste enviado para ${r.enviadoPara}.`); },
      error: (e: ErroDaApi) => this.falhar(e),
    });
  }

  protected apagar(): void {
    this.projeto.pedirConfirmacao({
      titulo: 'Apagar a configuração',
      texto: 'O servidor e a senha saem do Hortiva, e os lembretes esperam na fila até um novo cadastro. Apagar?',
      rotuloConfirmar: 'Apagar',
      aoConfirmar: () => this.api.apagarEmail().subscribe({
        next: c => { this.atual.set(c); this.alterado.set(false); this.aviso.set('Configuração apagada.'); },
        error: (e: ErroDaApi) => this.falhar(e),
      }),
    });
  }

  private comecar(oque: 'salvando' | 'testando'): void { this.ocupado.set(oque); this.erro.set(''); this.aviso.set(''); }

  private falhar(e: ErroDaApi): void { this.ocupado.set(''); this.erro.set(e.mensagem); }
}
