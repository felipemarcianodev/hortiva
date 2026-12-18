import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { opcoesDoMenuDaPeca, opcoesDoMenuDaSuperficie, type ItemDoMenu, type MenuDescrito } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

/** Menu de contexto (cmOpen e cmSurf): desenha as opções que o domínio devolve, na posição do evento. */
@Component({
  selector: 'app-menu-contexto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './menu-contexto.html',
})
export class MenuContextoComponent {
  private readonly store = inject(ProjetoStore);
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly caixa = viewChild<ElementRef<HTMLElement>>('caixa');

  protected readonly posicao = signal({ x: 8, y: 8 });
  /** Quem tinha o foco quando o menu abriu (o foco volta para lá ao fechar). */
  private origem: HTMLElement | null = null;
  /** Item que abriu o submenu atual (ao voltar, o foco vai para ele). */
  private origemDoSub: string | null = null;

  protected readonly descrito = computed<MenuDescrito | null>(() => {
    const m = this.store.menu();
    if (!m) return null;
    const base = this.store.normalizado();
    return m.tipo === 'peca' ? opcoesDoMenuDaPeca(base, m.pecaId, m.vista) : opcoesDoMenuDaSuperficie(base, m.superficie, m.vista);
  });

  /** Itens na tela: o "‹ Voltar" do submenu sobe para o topo (no domínio, igual ao protótipo, ele fica no fim). */
  protected readonly itens = computed<ItemDoMenu[]>(() => {
    const it = this.descrito()?.itens ?? [];
    const n = it.length;
    if (n >= 2 && it[n - 1].acao === 'back' && it[n - 2].tipo === 'separador') return [it[n - 1], it[n - 2], ...it.slice(0, n - 2)];
    return it;
  });

  constructor() {
    const fora = (e: Event): void => {
      if (this.store.menu() && !(e.target as Element | null)?.closest?.('.cmenu')) this.store.fecharMenu();
    };
    this.doc.addEventListener('pointerdown', fora, true);
    inject(DestroyRef).onDestroy(() => this.doc.removeEventListener('pointerdown', fora, true));

    effect(() => {
      const d = this.descrito(), m = untracked(() => this.store.menu());
      if (!d) {
        // Fechou: o foco volta para quem o tinha antes (botão da lista, campo etc.), se ainda estiver na tela.
        const o = this.origem;
        this.origem = null;
        this.origemDoSub = null;
        if (o && o.isConnected && o !== this.doc.body) o.focus({ preventScroll: true });
        return;
      }
      if (!m) return;
      if (!this.origem) {
        const a = this.doc.activeElement as HTMLElement | null;
        this.origem = a && !a.closest?.('.cmenu') ? a : null;
      }
      afterNextRender(() => this.posicionar(m.x, m.y), { injector: this.injector });
    });
  }

  /** Mantém o menu dentro do palco (o pai do componente), como o clamp do protótipo. */
  private posicionar(cx: number, cy: number): void {
    const el = this.caixa()?.nativeElement;
    const palco = this.host.nativeElement.parentElement;
    if (!el || !palco) return;
    const st = palco.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    this.posicao.set({ x: Math.max(8, Math.min(cx - st.left, st.width - w - 8)), y: Math.max(8, Math.min(cy - st.top, st.height - h - 8)) });
    el.scrollTop = 0;
    const voltouDe = !this.store.menu()?.vista && this.origemDoSub ? el.querySelector<HTMLButtonElement>(`button[data-c="${this.origemDoSub}"]`) : null;
    if (!this.store.menu()?.vista) this.origemDoSub = null;
    (voltouDe ?? this.botoes(el)[0])?.focus({ preventScroll: true });
  }

  private botoes(el: HTMLElement): HTMLButtonElement[] {
    return [...el.querySelectorAll<HTMLButtonElement>('button')].filter(b => !b.disabled);
  }

  /** Setas, Home e End andam pelos itens; seta para a direita abre o submenu e para a esquerda volta. */
  protected aoTeclar(e: KeyboardEvent): void {
    const el = this.caixa()?.nativeElement;
    if (!el) return;
    const bs = this.botoes(el), i = bs.indexOf(this.doc.activeElement as HTMLButtonElement);
    let alvo: HTMLButtonElement | undefined;
    if (e.key === 'ArrowDown') alvo = bs[(i + 1) % bs.length];
    else if (e.key === 'ArrowUp') alvo = bs[(i - 1 + bs.length) % bs.length];
    else if (e.key === 'Home') alvo = bs[0];
    else if (e.key === 'End') alvo = bs[bs.length - 1];
    else if (e.key === 'ArrowRight' && bs[i]?.dataset['c']?.startsWith('sub:')) { e.preventDefault(); bs[i].click(); return; }
    else if (e.key === 'ArrowLeft') { const v = el.querySelector<HTMLButtonElement>('button[data-c="back"]'); if (v) { e.preventDefault(); v.click(); } return; }
    if (!alvo) return;
    e.preventDefault();
    e.stopPropagation();
    alvo.focus();
  }

  protected escolher(item: ItemDoMenu, ev: Event): void {
    if (item.desabilitado || !item.acao) return;
    const agora = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (agora - this.store.menuAbertoEm < 180) { ev.preventDefault(); return; }
    if (item.acao.startsWith('sub:')) this.origemDoSub = item.acao;
    this.store.executarNoMenu(item.acao);
  }

  protected papel(i: ItemDoMenu): string { return i.marcado === undefined ? 'menuitem' : 'menuitemradio'; }
}
