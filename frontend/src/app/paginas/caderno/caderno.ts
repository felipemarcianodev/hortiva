import { PreferenciasService } from '../../nucleo/servicos/preferencias.service';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CabecalhoAbasComponent } from '../../layout/cabecalho-abas/cabecalho-abas';
import { ORIGEM_MCP, RegistroDoCaderno, SITUACOES, TIPO, dataCurta, estaAtrasado, rotuloDaSituacao, type ProximoPasso } from '../../nucleo/modelos/caderno';
import { CadernoStore } from '../../nucleo/servicos/caderno.store';
import { ConexaoService } from '../../nucleo/servicos/conexao.service';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';
import { Lembretes } from './lembretes/lembretes';

const DATA_E_HORA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

const NOVOS = [
  { tipo: TIPO.anotacao, rotulo: 'Anotação', campo: 'Anotação', exemplo: 'Ex.: na parede do fundo bate sol até as 11h' },
  { tipo: TIPO.decisao, rotulo: 'Decisão', campo: 'O que foi decidido', exemplo: 'Ex.: usar pallets na bancada' },
  { tipo: TIPO.link, rotulo: 'Link', campo: 'Descrição (opcional)', exemplo: 'Ex.: tabela de vazão da bomba' },
] as const;

/** Aba Caderno: situação, próximo passo e o histórico de anotações, decisões e links do projeto aberto. */
@Component({
  selector: 'app-caderno',
  imports: [CabecalhoAbasComponent, Lembretes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './caderno.html',
})
export class Caderno {
  protected readonly projeto = inject(ProjetoStore);
  protected readonly store = inject(CadernoStore);
  private readonly conexao = inject(ConexaoService);

  protected readonly situacoes = SITUACOES;
  protected readonly novos = NOVOS;
  protected readonly tipos = TIPO;
  protected readonly dataCurta = dataCurta;

  protected readonly novo = signal<(typeof NOVOS)[number]>(NOVOS[0]);
  protected readonly editandoPasso = signal(false);
  /** 0 mostra tudo; os outros valores são o tipo do registro. */
  private readonly preferencias = inject(PreferenciasService);
  protected readonly filtro = signal(this.preferencias.tela().registros);
  protected filtrar(registros: number): void { this.filtro.set(registros); this.preferencias.lembrar({ registros }); }

  protected readonly atrasado = computed(() => estaAtrasado(this.store.caderno()?.proximoPasso, this.store.caderno()?.situacao));

  protected readonly registros = computed(() => {
    const todos = this.store.caderno()?.registros ?? [];
    // Nas mudanças, só a mais nova que ainda vale pode ser desfeita (a mesma regra da API).
    const ultima = (tipo: number) => todos.find(r => r.tipo === tipo && !r.desfeitoEm)?.id;
    const desfaziveis = new Set([ultima(TIPO.situacao), ultima(TIPO.passo)]);
    return todos
      .filter(r => !this.filtro() || r.tipo === this.filtro())
      .map(r => ({
        ...r,
        rotulo: this.rotulo(r.tipo),
        conteudo: this.conteudo(r),
        quando: this.data(r.criadoEm),
        desfeito: r.desfeitoEm ? this.data(r.desfeitoEm) : '',
        peloClaude: r.origem === ORIGEM_MCP,
        podeDesfazer: !r.desfeitoEm && (r.tipo <= TIPO.link || desfaziveis.has(r.id)),
      }));
  });

  constructor() {
    this.projeto.iniciarSincronizacao();
    // Lê ao abrir a aba, ao trocar de projeto e quando a conexão volta.
    effect(() => {
      const id = this.projeto.projetoDoServidorId();
      this.conexao.online();
      untracked(() => { this.editandoPasso.set(false); this.store.carregar(id); });
    });
  }

  protected atualizar(): void { this.store.carregar(this.projeto.projetoDoServidorId()); }

  protected salvarPasso(ev: Event): void {
    ev.preventDefault();
    const campos = (ev.target as HTMLFormElement).elements;
    const texto = (campos.namedItem('texto') as HTMLInputElement).value.trim();
    const data = (campos.namedItem('data') as HTMLInputElement).value;
    this.store.definirProximoPasso(texto, texto && data ? data : null, () => this.editandoPasso.set(false));
  }

  protected acrescentar(ev: Event): void {
    ev.preventDefault();
    const form = ev.target as HTMLFormElement;
    const valor = (nome: string) => (form.elements.namedItem(nome) as HTMLInputElement | null)?.value.trim() || undefined;
    this.store.acrescentar({ tipo: this.novo().tipo, texto: valor('texto'), motivo: valor('motivo'), url: valor('url') }, () => form.reset());
  }

  private rotulo(tipo: number): string {
    return NOVOS.find(n => n.tipo === tipo)?.rotulo ?? (tipo === TIPO.situacao ? 'Situação' : 'Próximo passo');
  }

  private conteudo(r: RegistroDoCaderno): string {
    if (r.tipo === TIPO.situacao) return `De ${rotuloDaSituacao(r.situacaoAnterior)} para ${rotuloDaSituacao(r.situacaoNova)}`;
    if (r.tipo === TIPO.passo) return r.passoNovo ? this.passo(r.passoNovo) : `Retirado: ${r.passoAnterior ? this.passo(r.passoAnterior) : ''}`;
    return r.texto ?? '';
  }

  private passo(p: ProximoPasso): string { return p.data ? `${p.texto} (${dataCurta(p.data)})` : p.texto; }

  private data(iso: string): string {
    const d = new Date(iso);
    return isNaN(+d) ? '' : DATA_E_HORA.format(d);
  }
}
