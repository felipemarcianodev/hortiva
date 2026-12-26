import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Backup, ESTADO_DO_BACKUP, ExecucaoDeBackup, ORIGEM_DO_BACKUP, tamanho } from '../../../nucleo/modelos/backup';
import { ErroDaApi } from '../../../nucleo/modelos/erro-da-api';
import { horaDeBrasilia } from '../../../nucleo/modelos/lembrete';
import { BackupApiService } from '../../../nucleo/servicos/backup-api.service';

const CONSULTA_MS = 3000;

/** Configurações > Backup: destino no Backblaze, horário, cópia na hora e histórico. */
@Component({
  selector: 'app-copia-de-seguranca',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './copia-de-seguranca.html',
  host: { class: 'flex flex-col gap-[14px]' },
})
export class CopiaDeSeguranca {
  private readonly api = inject(BackupApiService);
  private espera?: ReturnType<typeof setTimeout>;

  protected readonly atual = signal<Backup | null>(null);
  protected readonly ocupado = signal<'' | 'salvando' | 'testando' | 'pedindo'>('');
  protected readonly erro = signal('');
  protected readonly aviso = signal('');
  /** O teste e a cópia usam o que está salvo: com mudança na tela, eles esperam. */
  protected readonly alterado = signal(false);
  protected readonly senhaNova = signal(false);
  /** A senha gerada fica à mostra para ser guardada. */
  protected readonly senhaVisivel = signal(false);
  protected readonly hora = horaDeBrasilia;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
    this.carregar();
  }

  protected editar(ev: Event): void {
    this.alterado.set(true);
    this.aviso.set('');
    const campo = ev.target as HTMLInputElement;
    if (campo.name === 'senha') { this.senhaNova.set(!!campo.value); this.desmarcar(campo); }
  }

  protected gerarSenha(campo: HTMLInputElement): void {
    campo.value = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
    this.desmarcar(campo);
    this.senhaVisivel.set(true);
    this.senhaNova.set(true);
    this.alterado.set(true);
    this.aviso.set('');
  }

  protected salvar(ev: Event): void {
    ev.preventDefault();
    if (this.ocupado()) return;
    const form = ev.target as HTMLFormElement, campo = (nome: string) => form.elements.namedItem(nome) as HTMLInputElement;
    const texto = (nome: string) => campo(nome).value.trim();
    this.chamar('salvando', this.api.salvar({
      ligado: campo('ligado').checked, horario: texto('horario'), endereco: texto('endereco'), bucket: texto('bucket'), chaveId: texto('chaveId'),
      chave: texto('chave'), senha: texto('senha'), senhaGuardada: (form.elements.namedItem('senhaGuardada') as HTMLInputElement | null)?.checked ?? false,
    }), 'Configuração salva. Teste a conexão para conferir.', () => {
      campo('chave').value = campo('senha').value = '';
      this.senhaNova.set(false);
      this.senhaVisivel.set(false);
      this.alterado.set(false);
    });
  }

  protected testar(): void { this.chamar('testando', this.api.testar(), 'Conexão pronta: a chave e a senha funcionam neste bucket.'); }

  protected copiar(): void { this.chamar('pedindo', this.api.executar(), ''); }

  protected descrever(e: ExecucaoDeBackup): string {
    const origem = e.origem === ORIGEM_DO_BACKUP.manual ? 'pedido na tela' : 'agendado';
    switch (e.estado) {
      case ESTADO_DO_BACKUP.sucesso: return `Cópia feita (${origem}), ${tamanho(e.bytesTotais)} no total e ${tamanho(e.bytesNovos)} novos`;
      case ESTADO_DO_BACKUP.falha: return `Falhou (${origem}): ${e.motivo ?? ''}`;
      case ESTADO_DO_BACKUP.emAndamento: return `Copiando (${origem})…`;
      default: return `Na fila (${origem})…`;
    }
  }

  /** A confirmação vale para a senha que estava na tela quando foi marcada. */
  private desmarcar(senha: HTMLInputElement): void {
    const guardada = senha.form?.elements.namedItem('senhaGuardada') as HTMLInputElement | null;
    if (guardada) guardada.checked = false;
  }

  private carregar(): void {
    this.api.obter().subscribe({ next: b => this.receber(b), error: (e: ErroDaApi) => this.erro.set(e.mensagem) });
  }

  private receber(b: Backup): void {
    this.atual.set(b);
    clearTimeout(this.espera);
    // A cópia corre na API: a tela acompanha até terminar.
    if (b.emAndamento) this.espera = setTimeout(() => this.carregar(), CONSULTA_MS);
  }

  private chamar(oque: 'salvando' | 'testando' | 'pedindo', pedido: Observable<Backup>, aviso: string, depois?: () => void): void {
    this.ocupado.set(oque);
    this.erro.set('');
    this.aviso.set('');
    pedido.subscribe({
      next: b => { this.ocupado.set(''); this.receber(b); depois?.(); this.aviso.set(aviso); },
      error: (e: ErroDaApi) => { this.ocupado.set(''); this.erro.set(e.mensagem); },
    });
  }
}
