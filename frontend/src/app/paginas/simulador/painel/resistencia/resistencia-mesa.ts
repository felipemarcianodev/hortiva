import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { analisarMesa, CARGAS_DE_EXEMPLO, fmt, limitarDesmontavel, listarCargasMesa, sugerirMudancas, type MudancaTestada, type NivelDaMesa, type Peca } from '../../../../../dominio';
import { ProjetoStore } from '../../../../nucleo/servicos/projeto.store';

const VEREDITO: Record<NivelDaMesa, string> = { boa: 'Aguenta bem', justa: 'Aguenta, com ressalva', insuficiente: 'Não aguenta com segurança' };

/** Quadro "Resistência" do editor da mesa de quatro pés: veredito, números e mudanças que melhoram. */
@Component({
  selector: 'app-resistencia-mesa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resistencia-mesa.html',
})
export class ResistenciaMesaComponent {
  private readonly store = inject(ProjetoStore);
  readonly mesa = input.required<Peca>();
  protected readonly fmt = fmt;

  protected readonly noDesenho = computed(() => listarCargasMesa(this.store.normalizado(), this.mesa()));
  private readonly temPeso = computed(() => this.noDesenho().length > 0);
  /** O que testar: o desenho, quando há algo em cima, ou um exemplo. */
  protected readonly escolha = linkedSignal<boolean, string>({ source: this.temPeso, computation: tem => tem ? 'desenho' : 'aquario' });
  protected readonly opcoes = computed(() => [...(this.temPeso() ? [{ v: 'desenho', l: 'O que está em cima no desenho' }] : []), ...Object.entries(CARGAS_DE_EXEMPLO).map(([v, c]) => ({ v, l: c.nome }))]);

  private readonly cargas = computed(() => this.escolha() === 'desenho' && this.temPeso() ? this.noDesenho() : [CARGAS_DE_EXEMPLO[this.escolha()] ?? CARGAS_DE_EXEMPLO['aquario']]);
  protected readonly analise = computed(() => analisarMesa(this.mesa(), this.cargas()));
  protected readonly limite = computed(() => limitarDesmontavel(this.mesa()));
  protected readonly veredito = computed(() => VEREDITO[this.analise().nivel]);
  protected readonly sugestoes = computed(() => sugerirMudancas(this.mesa(), this.cargas()));

  protected escolher(ev: Event): void { this.escolha.set((ev.target as HTMLSelectElement).value); }
  protected aplicar(s: MudancaTestada): void { this.store.mudarCampos(this.mesa().id, s.campos); }
  protected verificarCampos(s: MudancaTestada): boolean { return Object.keys(s.campos).length > 0; }
  protected dizerNivel(s: MudancaTestada): string { return VEREDITO[s.analise.nivel].toLowerCase(); }
}
