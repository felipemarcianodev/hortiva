import { PreferenciasService } from '../../nucleo/servicos/preferencias.service';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, afterRenderEffect, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CabecalhoAbasComponent } from '../../layout/cabecalho-abas/cabecalho-abas';
import { DialogoConfirmacaoComponent } from '../../compartilhado/componentes/dialogo-confirmacao/dialogo-confirmacao';
import { SITUACAO_ATIVO, SITUACAO_IDEIA, SITUACOES, dataCurta, estaAtrasado, rotuloDaSituacao } from '../../nucleo/modelos/caderno';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';

const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** Tela principal: os projetos guardados no servidor, com pesquisa, e as ações de criar, abrir, renomear, clonar e excluir. */
@Component({
  selector: 'app-projetos',
  imports: [CabecalhoAbasComponent, DialogoConfirmacaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projetos.html',
})
export class Projetos {
  protected readonly store = inject(ProjetoStore);
  private readonly router = inject(Router);

  protected readonly busca = signal('');
  /** Situação escolhida no filtro; 0 mostra todas. */
  private readonly preferencias = inject(PreferenciasService);
  protected readonly situacao = signal(this.preferencias.tela().situacao);
  protected filtrar(situacao: number): void { this.situacao.set(situacao); this.preferencias.lembrar({ situacao }); }
  protected readonly situacoes = SITUACOES;
  /** Formulário aberto: projeto com montagem ou só a ideia. */
  protected readonly criando = signal<'projeto' | 'ideia' | null>(null);
  /** Projeto com o nome em edição. */
  protected readonly editando = signal<string | null>(null);

  protected readonly lista = computed(() => {
    const f = this.busca().trim().toLocaleLowerCase('pt-BR');
    return this.store.projetosDoServidor()
      .map(p => ({ ...p, situacao: p.situacao ?? SITUACAO_ATIVO }))
      .filter(p => (!f || p.nome.toLocaleLowerCase('pt-BR').includes(f)) && (!this.situacao() || p.situacao === this.situacao()))
      .map(p => ({
        ...p, rotulo: rotuloDaSituacao(p.situacao), dataDoPasso: dataCurta(p.proximoPasso?.data), atrasado: estaAtrasado(p.proximoPasso, p.situacao),
        quando: this.data(p.atualizadoEm), aberto: p.id === this.store.projetoDoServidorId(),
      }));
  });

  private readonly el = inject(ElementRef);

  constructor() {
    this.store.mensagemDoProjeto.set('');
    this.store.iniciarSincronizacao();
    this.store.carregarProjetos();
    // Leva o foco ao campo de nome quando ele aparece (o `autofocus` não vale para conteúdo inserido depois).
    afterRenderEffect(() => {
      if (!this.criando() && !this.editando()) return;
      const campo = (this.el.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.projeto-form input[name=nome]');
      if (campo && document.activeElement !== campo) { campo.focus(); campo.select(); }
    });
  }

  /** Ideia abre no caderno; os outros, na montagem. */
  protected abrir(id: string, situacao?: number): void {
    this.store.abrirProjeto(id, () => void this.router.navigateByUrl(situacao === SITUACAO_IDEIA ? '/caderno' : '/montagem'));
  }

  protected abrirCaderno(id: string): void {
    this.store.abrirProjeto(id, () => void this.router.navigateByUrl('/caderno'));
  }

  /** Sem servidor: segue com o projeto guardado neste aparelho. */
  protected continuar(): void {
    void this.router.navigateByUrl('/montagem');
  }

  protected criar(ev: Event): void {
    ev.preventDefault();
    const campo = (ev.target as HTMLFormElement).elements.namedItem('nome') as HTMLInputElement;
    if (this.criando() === 'ideia') this.store.criarIdeia(campo.value, () => void this.router.navigateByUrl('/caderno'));
    else this.store.criarNovoProjeto(campo.value, () => void this.router.navigateByUrl('/montagem'));
    this.criando.set(null);
  }

  /** Escolheu uma ação ou apertou Esc: fecha o menu e, no Esc, devolve o foco ao botão. */
  protected fecharMenu(ev: Event): void {
    const menu = (ev.currentTarget as HTMLElement).closest('details')!;
    menu.open = false;
    if (ev instanceof KeyboardEvent) menu.querySelector('summary')?.focus();
  }

  @HostListener('document:pointerdown', ['$event'])
  protected aoTocarFora(ev: Event): void {
    const aberto = (this.el.nativeElement as HTMLElement).querySelector<HTMLDetailsElement>('.menu-acoes[open]');
    if (aberto && !aberto.contains(ev.target as Node)) aberto.open = false;
  }

  protected renomear(id: string, ev: Event): void {
    ev.preventDefault();
    const campo = (ev.target as HTMLFormElement).elements.namedItem('nome') as HTMLInputElement;
    this.store.renomearProjeto(id, campo.value);
    this.editando.set(null);
  }

  protected aoTeclarNoNome(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') { ev.stopPropagation(); this.editando.set(null); this.criando.set(null); }
  }

  private data(iso: string): string {
    const d = new Date(iso);
    return isNaN(+d) ? '' : DATA.format(d);
  }
}
