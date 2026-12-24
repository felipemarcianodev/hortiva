import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CabecalhoAbasComponent } from '../../layout/cabecalho-abas/cabecalho-abas';
import { DialogoConfirmacaoComponent } from '../../compartilhado/componentes/dialogo-confirmacao/dialogo-confirmacao';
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
  protected readonly criando = signal(false);
  /** Projeto com o nome em edição. */
  protected readonly editando = signal<string | null>(null);

  protected readonly lista = computed(() => {
    const f = this.busca().trim().toLocaleLowerCase('pt-BR');
    return this.store.projetosDoServidor()
      .filter(p => !f || p.nome.toLocaleLowerCase('pt-BR').includes(f))
      .map(p => ({ ...p, quando: this.data(p.atualizadoEm), aberto: p.id === this.store.projetoDoServidorId() }));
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

  protected abrir(id: string): void {
    this.store.abrirProjeto(id, () => void this.router.navigateByUrl('/montagem'));
  }

  /** Sem servidor: segue com o projeto guardado neste aparelho. */
  protected continuar(): void {
    void this.router.navigateByUrl('/montagem');
  }

  protected criar(ev: Event): void {
    ev.preventDefault();
    const campo = (ev.target as HTMLFormElement).elements.namedItem('nome') as HTMLInputElement;
    this.store.criarNovoProjeto(campo.value, () => void this.router.navigateByUrl('/montagem'));
    this.criando.set(false);
  }

  protected renomear(id: string, ev: Event): void {
    ev.preventDefault();
    const campo = (ev.target as HTMLFormElement).elements.namedItem('nome') as HTMLInputElement;
    this.store.renomearProjeto(id, campo.value);
    this.editando.set(null);
  }

  protected aoTeclarNoNome(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') { ev.stopPropagation(); this.editando.set(null); this.criando.set(false); }
  }

  private data(iso: string): string {
    const d = new Date(iso);
    return isNaN(+d) ? '' : DATA.format(d);
  }
}
