import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import type { Resultado } from '../../../../dominio';
import { ControladorCena } from './controlador';
import type { EventoCena, ModoEscolha, OpcoesDaCena, VistaDaCamera } from './eventos';
import type { NomeDaVista } from './superficie';

/**
 * Cena 3D do simulador (ADR-004): projeção do Resultado do domínio. Recebe o estado por entradas,
 * desenha com three.js e devolve eventos; nunca altera o projeto.
 */
@Component({
  selector: 'app-cena',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #palco class="palco" role="img" [attr.aria-label]="'Modelo 3D do espaço de cultivo. ' + descricao()"></div>
    @if (semTresD()) {
      <p class="sem-3d" role="status">Não foi possível carregar o 3D. As listas continuam funcionando.</p>
    }
  `,
  styles: `
    :host { display: block; position: relative; width: 100%; height: 100%; }
    .sem-3d { position: absolute; inset: 0; display: grid; place-items: center; margin: 0; padding: 16px; text-align: center; color: var(--ink); }
    /* top: a regra global do .palco (fixo no topo em tela larga) não vale para este, de dentro. */
    .palco { position: relative; top: 0; min-height: 0; width: 100%; height: 100%; background: none; overflow: hidden; touch-action: none; }
  `,
})
export class CenaComponent {
  readonly resultado = input.required<Resultado>();
  readonly selecionadaId = input<string | null>(null);
  readonly opcoes = input<OpcoesDaCena>({ guias: true, soEmCotacao: false });
  /** Cada incremento pede para enquadrar a câmera no cômodo (como `later(true)` do protótipo). */
  readonly enquadrar = input<number>(0);
  /** Câmera guardada deste projeto: vale ao abrir, no lugar do enquadramento do cômodo. */
  readonly vista = input<VistaDaCamera | null>(null);
  /** Modo de escolha (startPick do protótipo): destaca e aceita só as peças elegíveis. */
  readonly modoEscolha = input<ModoEscolha | null>(null);
  /** Cada pedido novo leva a câmera até a peça e pisca o realce. */
  readonly foco = input<{ id: string; n: number } | null>(null);
  /** Complemento do rótulo para leitor de tela (a peça selecionada). */
  readonly descricao = input('');
  readonly evento = output<EventoCena>();

  private readonly palco = viewChild.required<ElementRef<HTMLElement>>('palco');
  private readonly zona = inject(NgZone);
  private controlador: ControladorCena | null = null;
  private enquadramentoVisto = 0;
  private focoVisto = 0;
  private aberta = false;
  /** Sem WebGL (navegador ou placa sem suporte): mostra o aviso do protótipo e o resto da tela segue funcionando. */
  protected readonly semTresD = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.controlador?.destruir(); this.controlador = null; });

    effect(() => {
      const resultado = this.resultado();
      const selId = this.selecionadaId();
      const opcoes = this.opcoes();
      const escolha = this.modoEscolha();
      const pedido = this.enquadrar();
      const foco = this.foco();
      const host = this.palco().nativeElement;
      untracked(() => {
        if (this.semTresD()) return;
        try {
          this.controlador ??= this.zona.runOutsideAngular(() => new ControladorCena(
            host,
            e => this.evento.emit(e),
            fn => this.zona.runOutsideAngular(fn),
            fn => this.zona.run(fn),
          ));
        } catch {
          this.semTresD.set(true);
          return;
        }
        const abrindo = !this.aberta, vista = this.vista();
        this.aberta = true;
        // Voltando à tela com a câmera guardada, o foco pedido antes já foi atendido.
        if (abrindo && vista && foco) this.focoVisto = foco.n;
        this.zona.runOutsideAngular(() => {
          this.controlador!.atualizar({ resultado, selId, opcoes, escolha });
          if (pedido !== this.enquadramentoVisto || abrindo) {
            this.enquadramentoVisto = pedido;
            this.controlador!.enquadrar(vista);
          }
          if (foco && foco.n !== this.focoVisto) {
            this.focoVisto = foco.n;
            this.controlador!.focar(foco.id);
          }
        });
      });
    });
  }

  /** Muda a câmera para uma das vistas do protótipo (3D, de cima, de frente ou na peça selecionada). */
  definirVista(v: NomeDaVista): void { this.controlador?.vista(v); }
}
