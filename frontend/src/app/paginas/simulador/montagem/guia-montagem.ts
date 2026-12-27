import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { aceitaBruto, ordemDeMontagem, passosDaMontagem } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { DesenhoDoPassoComponent } from './desenho-do-passo';
import { MontarAPartirComponent } from './montar-a-partir';

/** Passo a passo da montagem de uma peça, com desenho, materiais e ferramentas. O passo atual fica salvo na peça. */
@Component({
  selector: 'app-guia-montagem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DesenhoDoPassoComponent, MontarAPartirComponent],
  templateUrl: './guia-montagem.html',
})
export class GuiaMontagemComponent {
  protected readonly store = inject(ProjetoStore);
  private readonly caixa = viewChild<ElementRef<HTMLElement>>('caixa');

  protected readonly projeto = computed(() => this.store.resultado().projeto);
  protected readonly peca = computed(() => { const id = this.store.montagemDe(); return id ? this.projeto().objs.find(o => o.id === id) ?? null : null; });
  protected readonly passos = computed(() => { const o = this.peca(); return o ? passosDaMontagem(this.projeto(), o) : []; });
  protected readonly aceitaBruto = computed(() => { const o = this.peca(); return !!o && aceitaBruto(this.projeto(), o); });
  /** Passos já feitos: o próximo é o que aparece ao abrir. */
  protected readonly feitos = computed(() => Math.min(this.passos().length, Math.max(0, Math.round(+this.peca()?.mont || 0))));
  protected readonly indice = computed(() => Math.min(this.passos().length - 1, this.store.passoDaMontagem() ?? this.feitos()));
  protected readonly atual = computed(() => this.passos()[this.indice()] ?? null);
  protected readonly proximaPeca = computed(() => {
    const ps = ordemDeMontagem(this.projeto()), i = ps.findIndex(o => o.id === this.store.montagemDe());
    return i >= 0 ? ps[i + 1] ?? null : null;
  });

  constructor() {
    effect(() => { this.indice(); const el = this.caixa()?.nativeElement; // Mudar o material troca as etapas; o foco fica no campo em que a pessoa está digitando.
      if (el && !document.activeElement?.closest('.a-partir')) { el.scrollTop = 0; el.focus({ preventScroll: true }); } });
  }

  protected ir(i: number): void { this.store.passoDaMontagem.set(Math.max(0, Math.min(this.passos().length - 1, i))); }

  protected concluir(): void {
    const o = this.peca(), i = this.indice();
    if (!o) return;
    if (i + 1 > this.feitos()) this.store.alterarCampo(o.id, 'mont', String(i + 1), 'number');
    if (i + 1 < this.passos().length) this.ir(i + 1);
  }

  protected desmarcar(): void { const o = this.peca(); if (o) this.store.alterarCampo(o.id, 'mont', String(this.indice()), 'number'); }
  protected fechar(): void { this.store.abrirMontagem(null); }
}
