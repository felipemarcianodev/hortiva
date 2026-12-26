import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { CadernoDoProjeto, hojeIso } from '../../../nucleo/modelos/caderno';
import { ErroDaApi } from '../../../nucleo/modelos/erro-da-api';
import { ESTADO_DO_LEMBRETE as ESTADO, LembretesDoProjeto, horaDeBrasilia } from '../../../nucleo/modelos/lembrete';
import { LembretesApiService } from '../../../nucleo/servicos/lembretes-api.service';

const ROTULOS: Record<number, string> = {
  [ESTADO.agendado]: 'Agendado', [ESTADO.enviado]: 'Enviado', [ESTADO.falhou]: 'Falhou', [ESTADO.cancelado]: 'Cancelado', [ESTADO.enviando]: 'Enviando',
};

/** Lembretes por e-mail do projeto aberto, dentro da aba Caderno. */
@Component({
  selector: 'app-lembretes',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lembretes.html',
  host: { class: 'flex flex-col gap-[14px]' },
})
export class Lembretes {
  private readonly api = inject(LembretesApiService);

  readonly caderno = input.required<CadernoDoProjeto>();

  protected readonly dados = signal<LembretesDoProjeto | null>(null);
  protected readonly erro = signal('');
  protected readonly ocupado = signal(false);
  protected readonly criando = signal(false);
  /** Lembrar do próximo passo, em vez de um texto livre. */
  protected readonly doPasso = signal(false);
  private pedido?: Subscription;

  /** A data do próximo passo, se ainda não passou. */
  protected readonly dataDoPasso = computed(() => { const d = this.caderno().proximoPasso?.data ?? ''; return d >= hojeIso() ? d : ''; });

  protected readonly lista = computed(() => (this.dados()?.lembretes ?? []).map(l => ({
    ...l,
    rotulo: ROTULOS[l.estado] ?? '',
    hora: horaDeBrasilia(l.quando),
    envio: l.estado === ESTADO.enviado ? `Saiu em ${horaDeBrasilia(l.enviadoEm)}` : '',
    // O motivo da falha só interessa enquanto o lembrete ainda não saiu.
    motivo: l.erro && (l.estado === ESTADO.falhou || l.estado === ESTADO.agendado)
      ? l.erro + (l.proximaTentativaEm ? ` Nova tentativa em ${horaDeBrasilia(l.proximaTentativaEm)}.` : '') : '',
    podeCancelar: l.estado === ESTADO.agendado,
    podeTentar: l.estado === ESTADO.falhou,
  })));

  constructor() {
    // Mudar ou concluir o próximo passo cancela lembretes na API: a lista é lida de novo a cada mudança do caderno.
    effect(() => {
      this.caderno();
      untracked(() => this.executar(this.api.listar(this.caderno().projetoId)));
    });
  }

  protected abrir(): void {
    this.doPasso.set(!!this.caderno().proximoPasso);
    this.criando.set(true);
  }

  protected criar(ev: Event): void {
    ev.preventDefault();
    const campo = (nome: string) => ((ev.target as HTMLFormElement).elements.namedItem(nome) as HTMLInputElement | null)?.value.trim() ?? '';
    const doPasso = this.doPasso();
    this.executar(
      this.api.criar(this.caderno().projetoId, { texto: doPasso ? undefined : campo('texto'), doPasso, quando: `${campo('data')}T${campo('hora')}` }),
      () => this.criando.set(false));
  }

  protected cancelar(id: string): void { this.executar(this.api.cancelar(this.caderno().projetoId, id)); }

  protected tentarDeNovo(id: string): void { this.executar(this.api.tentarDeNovo(this.caderno().projetoId, id)); }

  private executar(chamada: Observable<LembretesDoProjeto>, depois?: () => void): void {
    this.pedido?.unsubscribe();
    this.ocupado.set(true);
    this.erro.set('');
    this.pedido = chamada.subscribe({
      next: d => { this.ocupado.set(false); this.dados.set(d); depois?.(); },
      error: (e: ErroDaApi) => { this.ocupado.set(false); this.erro.set(e.mensagem); },
    });
  }
}
