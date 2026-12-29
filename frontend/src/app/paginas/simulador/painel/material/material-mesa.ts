import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { STATUS, calcular, contarMadeiraPronta, fmt, itensDeCompra, listarMadeira, medirDesmontavel, type Barra, type Peca } from '../../../../../dominio';
import { ProjetoStore } from '../../../../nucleo/servicos/projeto.store';

interface BarraParaCortar { titulo: string; cortes: string; sobra: string }

/** Quadro "Material" da mesa de quatro pés: tudo o que ela leva, o que a pessoa já tem, o que falta comprar e como cortar. */
@Component({
  selector: 'app-material-mesa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './material-mesa.html',
})
export class MaterialMesaComponent {
  private readonly store = inject(ProjetoStore);
  readonly mesa = input.required<Peca>();

  /** Com pedido feito, comprada ou montada, a mesa não tem mais nada para comprar. */
  protected readonly situacao = computed(() => (+this.mesa().st || 1) > 1 ? STATUS[+this.mesa().st - 1]?.[0] ?? '' : '');
  private readonly calculo = computed(() => calcular(this.store.normalizado(), [this.mesa().id]));
  protected readonly madeira = computed(() => listarMadeira(this.mesa(), n => fmt(n)));
  protected readonly pronta = computed(() => contarMadeiraPronta(this.mesa()));
  protected readonly limites = computed(() => { const m = medirDesmontavel(this.mesa()); return { pes: 2 * m.pares.length, tabuas: m.tabuas }; });
  protected readonly compras = computed(() => itensDeCompra(this.calculo()).map(i => ({ nome: this.nomear(i.key, i.name), qtd: `${fmt(i.qty, 1)} ${i.unit === 'peça' && i.qty > 1 ? 'peças' : i.unit}` })));

  protected readonly barras = computed<BarraParaCortar[]>(() => {
    const r = this.calculo(), c = r.projeto.cfg;
    return [...this.descrever(r.cb, `${fmt(c.cs)} × ${fmt(c.cs)} cm`), ...r.cbs.flatMap(s => this.descrever(s.bins, `${fmt(s.a)} × ${fmt(s.b)} cm`))];
  });

  private descrever(bins: Barra[], secao: string): BarraParaCortar[] {
    const serra = (+this.store.normalizado().cfg.kerf || 0) / 10;
    return bins.map((b, i) => ({ titulo: `Barra ${i + 1} de ${secao}`, cortes: `${b.cuts.map(x => fmt(x.len)).join(' + ')} cm`, sobra: `sobra ${fmt(Math.max(0, b.rem - serra))} cm` }));
  }

  /** A barra de caibro leva a medida no nome, porque é o que se pede na loja. */
  private nomear(chave: string, nome: string): string {
    const c = this.store.normalizado().cfg, metros = `barra de ${fmt(c.ch / 100, 2)} m`;
    return chave.startsWith('caibro|') ? `Caibro de ${fmt(c.cs)} × ${fmt(c.cs)} cm, ${metros}` : chave.startsWith('madeira|') ? `${nome}, ${metros}` : nome;
  }

  protected mudarQuantidade(campo: 'tenpes' | 'tentab', ev: Event): void {
    const el = ev.target as HTMLInputElement, max = campo === 'tenpes' ? this.limites().pes : this.limites().tabuas;
    const n = Math.min(max, Math.max(0, Math.floor(+el.value || 0)));
    el.value = String(n);
    this.store.mudarCampos(this.mesa().id, { [campo]: n });
  }
  protected marcarTudo(ev: Event): void { this.store.mudarCampos(this.mesa().id, { tenho: (ev.target as HTMLInputElement).checked }); }
}
