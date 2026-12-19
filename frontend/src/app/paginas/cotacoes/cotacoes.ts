import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { ETAPAS_DE_STATUS, STATUS, TYPES, fmt, pecasDaCotacao, resumoDaCotacao, type ItemDeCompra, type TipoPeca } from '../../../dominio';
import { CatalogoStore } from '../../nucleo/servicos/catalogo.store';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';
import { CabecalhoAbasComponent } from '../../layout/cabecalho-abas/cabecalho-abas';

/** Aba "Cotações e status" (renderQuotes do protótipo): peças em cotação, preços em três lojas e status de cada peça. */
@Component({
  selector: 'app-cotacoes',
  imports: [CabecalhoAbasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cotacoes.html',
})
export class Cotacoes {
  protected readonly store = inject(ProjetoStore);
  protected readonly catalogo = inject(CatalogoStore);

  protected readonly fmt = fmt;
  protected readonly status = STATUS;
  protected readonly etapas = ETAPAS_DE_STATUS;
  protected readonly indices = [0, 1, 2];

  protected readonly resumo = computed(() => resumoDaCotacao(this.store.normalizado(), this.catalogo.precos(), this.catalogo.nomes()));

  /** Modo destacado nos botões (como o protótipo: "Limpar" nunca fica marcado, pois vira o modo "escolhidas"). */
  protected readonly modo = computed(() => this.store.projeto().quotes.mode || 'all');

  protected readonly chips = computed(() => {
    const p = this.store.normalizado(), dentro = new Set(pecasDaCotacao(p).map(o => o.id));
    return p.objs.filter(o => o.type !== 'cano').map(o => ({ id: o.id, nome: o.name as string, cor: STATUS[(+o.st || 1) - 1][1], incluida: dentro.has(o.id) }));
  });

  protected readonly pecas = computed(() => this.store.normalizado().objs.map(o => ({
    id: o.id, nome: o.name as string, tipo: TYPES[o.type as TipoPeca].label, st: +o.st || 1, cor: STATUS[(+o.st || 1) - 1][1],
  })));

  protected readonly kpis = computed(() => {
    const r = this.resumo(), nomes = this.catalogo.nomes(), n = r.totalDeItens;
    const barato = r.lojaMaisBarata;
    return [
      { principal: true, valor: 'R$ ' + fmt(r.melhorTotal, 2), texto: 'comprando cada item onde é mais barato' },
      ...[0, 1, 2].map(j => ({ principal: false, valor: 'R$ ' + fmt(r.totais[j], 2), texto: `tudo na ${nomes[j]}, ${r.cotados[j]} de ${n} cotados` })),
      { principal: false, valor: barato != null ? nomes[barato] : '—', texto: barato != null ? 'loja mais barata para comprar tudo junto' : 'nenhuma loja tem todos os preços' },
    ];
  });

  constructor() {
    this.store.iniciarSincronizacao();
    // lê as lojas e os preços ao abrir a aba, quando a lista de itens muda e quando uma importação mexe no catálogo
    effect(() => {
      const chaves = this.store.chavesDeCompra();
      this.catalogo.revisao();
      untracked(() => this.catalogo.carregar(chaves));
    });
  }

  protected digitarPreco(item: ItemDeCompra, loja: number, ev: Event): void {
    const campo = ev.target as HTMLInputElement;
    if (campo.validity?.badInput) return; // meio de uma digitação ainda inválida (ex.: "1,"): espera completar
    this.catalogo.digitarPreco({ chave: item.key, nome: item.name, unidade: item.unit }, loja, campo.value);
  }

  protected digitarNome(loja: number, ev: Event): void { this.catalogo.digitarNome(loja, (ev.target as HTMLInputElement).value); }

  protected mudarStatus(id: string, ev: Event): void {
    const sel = ev.target as HTMLSelectElement;
    this.store.alterarStatus(id, sel.value);
    sel.blur();
  }
}
