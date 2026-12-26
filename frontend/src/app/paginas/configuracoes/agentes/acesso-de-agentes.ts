import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ChamadaDeAgente, ESCOPO, TokenCriado, TokenDeAgente, VALIDADE, comandoDeInstalacao } from '../../../nucleo/modelos/agente';
import { ErroDaApi } from '../../../nucleo/modelos/erro-da-api';
import { AgentesApiService } from '../../../nucleo/servicos/agentes-api.service';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

const DATA_E_HORA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** Configurações > Acesso de agentes: tokens que o Claude usa para registrar no caderno e as últimas chamadas. */
@Component({
  selector: 'app-acesso-de-agentes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acesso-de-agentes.html',
  host: { class: 'flex flex-col gap-[14px]' },
})
export class AcessoDeAgentes {
  private readonly api = inject(AgentesApiService);
  private readonly projeto = inject(ProjetoStore);

  protected readonly validade = VALIDADE;
  protected readonly escopos = ESCOPO;

  protected readonly tokens = signal<TokenDeAgente[]>([]);
  protected readonly chamadas = signal<ChamadaDeAgente[]>([]);
  protected readonly erro = signal('');
  protected readonly criando = signal(false);
  /** Token recém-criado: some da tela ao sair e não volta. */
  protected readonly criado = signal<TokenCriado | null>(null);
  protected readonly copiado = signal(false);
  private readonly endereco = signal('');

  protected readonly comando = computed(() => comandoDeInstalacao(this.endereco(), this.criado()?.texto ?? ''));

  protected readonly lista = computed(() => this.tokens().map(t => ({
    ...t,
    estado: t.revogadoEm ? 'Revogado' : t.vale ? '' : 'Vencido',
    permissao: t.escopo === ESCOPO.caderno ? 'Lê e registra no caderno' : 'Só lê',
    datas: `Vale até ${this.data(t.expiraEm)} · ${t.ultimoUsoEm ? `último uso em ${this.data(t.ultimoUsoEm)}` : 'ainda não usado'}`,
  })));

  protected readonly historico = computed(() => this.chamadas().map(c => ({ ...c, quando: this.data(c.criadoEm) })));

  constructor() {
    this.api.endereco().subscribe({ next: r => this.endereco.set(r.endereco), error: () => undefined });
    this.carregar();
  }

  protected carregar(): void {
    this.erro.set('');
    this.api.listar().subscribe({ next: l => this.tokens.set(l), error: (e: ErroDaApi) => this.erro.set(e.mensagem) });
    this.api.chamadas().subscribe({ next: l => this.chamadas.set(l), error: () => undefined });
  }

  protected criar(ev: Event): void {
    ev.preventDefault();
    if (this.criando()) return;
    const form = ev.target as HTMLFormElement;
    const campo = (nome: string) => form.elements.namedItem(nome) as HTMLInputElement;
    this.criando.set(true);
    this.erro.set('');
    this.api.criar(campo('nome').value.trim(), campo('registra').checked ? ESCOPO.caderno : ESCOPO.leitura, +campo('validade').value).subscribe({
      next: c => {
        this.criando.set(false);
        this.copiado.set(false);
        this.criado.set(c);
        this.tokens.update(l => [c.token, ...l]);
        form.reset();
      },
      error: (e: ErroDaApi) => { this.criando.set(false); this.erro.set(e.mensagem); },
    });
  }

  protected async copiar(): Promise<void> {
    try { await navigator.clipboard.writeText(this.comando()); this.copiado.set(true); } catch { this.erro.set('O navegador não deixou copiar. Selecione o comando e copie à mão.'); }
  }

  protected revogar(t: TokenDeAgente): void {
    this.projeto.pedirConfirmacao({
      titulo: 'Revogar token',
      texto: `O agente que usa o token "${t.nome}" perde o acesso na hora. Isso não pode ser desfeito. Revogar?`,
      rotuloConfirmar: 'Revogar',
      aoConfirmar: () => this.api.revogar(t.id).subscribe({
        next: r => {
          this.tokens.update(l => l.map(x => (x.id === r.id ? r : x)));
          if (this.criado()?.token.id === r.id) this.criado.set(null);
        },
        error: (e: ErroDaApi) => this.erro.set(e.mensagem),
      }),
    });
  }

  private data(iso: string): string {
    const d = new Date(iso);
    return isNaN(+d) ? '' : DATA_E_HORA.format(d);
  }
}
