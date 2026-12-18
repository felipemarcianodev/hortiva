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

  protected readonly descrito = computed<MenuDescrito | null>(() => {
    const m = this.store.menu();
    if (!m) return null;
    const base = this.store.normalizado();
    return m.tipo === 'peca' ? opcoesDoMenuDaPeca(base, m.pecaId, m.vista) : opcoesDoMenuDaSuperficie(base, m.superficie, m.vista);
  });

  constructor() {
    const fora = (e: Event): void => {
      if (this.store.menu() && !(e.target as Element | null)?.closest?.('.cmenu')) this.store.fecharMenu();
    };
    this.doc.addEventListener('pointerdown', fora, true);
    inject(DestroyRef).onDestroy(() => this.doc.removeEventListener('pointerdown', fora, true));

    effect(() => {
      const d = this.descrito(), m = untracked(() => this.store.menu());
      if (!d || !m) return;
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
    el.querySelector('button')?.focus({ preventScroll: true });
  }

  protected escolher(item: ItemDoMenu, ev: Event): void {
    if (item.desabilitado || !item.acao) return;
    const agora = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (agora - this.store.menuAbertoEm < 180) { ev.preventDefault(); return; }
    this.store.executarNoMenu(item.acao);
  }

  protected papel(i: ItemDoMenu): string { return i.marcado === undefined ? 'menuitem' : 'menuitemradio'; }
}
