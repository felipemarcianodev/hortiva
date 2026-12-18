import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { best, fmt, itensDeCompra, type Barra, type Corte } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

const TONS = ['#e8c27a', '#d9a35b', '#f0d396', '#c98f4a', '#e3b46e', '#f5dfae', '#cf9c58', '#ebc887', '#d4a865', '#f2d7a0'];

interface Faixa { largura: number; cor: string; rotulo: string; texto: string }
interface Tabua { titulo: string; sobra: string; faixas: Faixa[] }
interface Grupo { titulo: string; barras: Tabua[] }

/** Material: KPIs, planos de corte, lista de compras e lista de cortes (renderResults do protótipo). */
@Component({
  selector: 'app-resultados',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultados.html',
})
export class ResultadosComponent {
  private readonly store = inject(ProjetoStore);

  private readonly r = this.store.resultado;
  private readonly c = computed(() => this.r().projeto.cfg);

  protected readonly itens = computed(() => itensDeCompra(this.r()));

  protected readonly chamada = computed(() => {
    const r = this.r(), n = r.tb.length, m = r.cb.length, e = r.cbs.reduce((s, x) => s + x.bins.length, 0);
    const tc = `${n} ${n === 1 ? 'tábua' : 'tábuas'}`, cc = `${m} ${m === 1 ? 'caibro' : 'caibros'}`;
    // Barras de outras seções (estacas e pingadeiras dos andares) entram à parte, para não somar com o caibro.
    return n || m || e ? (e ? `${tc}, ${cc} e ${e} ${e === 1 ? 'barra' : 'barras'} de outras seções montam o seu espaço` : `${tc} e ${cc} montam o seu espaço`) : 'Adicione peças para ver o material';
  });

  protected readonly subtitulo = computed(() => {
    const c = this.c(), n = this.r().projeto.objs.length;
    return `${n} ${n === 1 ? 'peça' : 'peças'} num cômodo de ${fmt(c.rw)} × ${fmt(c.rd)} cm, com tábuas de ${fmt(c.th / 100, 2)} m e caibros de ${fmt(c.ch / 100, 2)} m. O custo usa o menor preço cotado de cada item, na aba Cotações e status.`;
  });

  protected readonly kpis = computed(() => {
    const r = this.r(), c = this.c(), p = r.projeto, itens = this.itens();
    const n = r.tb.length, m = r.cb.length, est = r.cbs.reduce((s, x) => s + x.bins.length, 0), pbars = r.pb.reduce((s, x) => s + x.bins.length, 0);
    const custo = itens.reduce((t, i) => t + (best(p, i.key) || 0) * i.qty, 0), faltam = itens.filter(i => best(p, i.key) == null).length;
    const total = r.tb.length * c.th, usado = r.tabs.reduce((s, x) => s + x.len!, 0);
    return [
      { cl: 'main', b: fmt(n, 0), s: 'tábuas' },
      { cl: '', b: fmt(m, 0), s: 'caibros' },
      ...(est ? [{ cl: '', b: fmt(est, 0), s: est === 1 ? 'barra de outras seções' : 'barras de outras seções' }] : []),
      { cl: '', b: fmt(pbars, 0), s: 'barras de cano' },
      { cl: '', b: fmt(r.lit, 0) + ' L', s: 'de terra nos canteiros' },
      { cl: '', b: fmt(r.kwh, 0) + ' kWh', s: 'de energia por mês' },
      { cl: '', b: 'R$ ' + fmt(custo, 2), s: faltam ? `menor cotação, ${faltam} ${faltam === 1 ? 'item' : 'itens'} sem preço` : 'menor cotação' },
      { cl: '', b: total ? fmt(Math.min(100, usado / total * 100), 0) + '%' : '—', s: 'aproveitamento das tábuas' },
    ];
  });

  private barras(bins: Barra[], estoque: number, cor: (i: number) => string, rot: (x: Corte) => string, tag: string): Tabua[] {
    const kerf = +this.c().kerf || 0;
    return bins.map((b, bi) => ({
      titulo: `${tag} ${bi + 1}`,
      sobra: `sobra ${fmt(Math.max(0, b.rem - kerf / 10))} cm`,
      faixas: b.cuts.map(x => ({ largura: x.len / estoque * 100, cor: cor(bi), rotulo: rot(x), texto: fmt(x.len) })),
    }));
  }

  protected readonly planos = computed<Grupo[]>(() => {
    const r = this.r(), c = this.c(), g: Grupo[] = [];
    const nomeDaParte = (x: Corte): string => `${x.p!.o!.name}: ${x.p!.name}`;
    if (r.tb.length) g.push({ titulo: `Tábuas de ${fmt(c.th)} cm`, barras: this.barras(r.tb, c.th, i => TONS[i % TONS.length], nomeDaParte, 'Tábua') });
    if (r.cb.length) g.push({ titulo: `Caibros de ${fmt(c.ch)} cm`, barras: this.barras(r.cb, c.ch, () => '#c48a4c', nomeDaParte, 'Caibro') });
    r.cbs.forEach(s => g.push({ titulo: `Madeira ${fmt(s.a)} × ${fmt(s.b)} cm, barras de ${fmt(c.ch)} cm`, barras: this.barras(s.bins, c.ch, () => '#a8733f', nomeDaParte, 'Barra') }));
    r.pb.forEach(p => g.push({ titulo: `Cano de ${p.dm} mm, barras de ${fmt(c.pb)} cm`, barras: this.barras(p.bins, c.pb, () => '#d8c3a5', x => x.o!.name, 'Barra') }));
    return g;
  });

  protected readonly compras = computed(() => this.itens().map(i => ({ nome: i.name, qtd: `${fmt(i.qty, 1)} ${i.unit}`, detalhe: i.detail })));

  protected readonly cortes = computed(() => {
    const r = this.r(), c = this.c(), g: Record<string, { p: any; q: number }> = {};
    [...r.tabs, ...r.cais, ...r.cbs.flatMap(s => s.partes)].forEach(p => { const k = [p.o!.id, p.name, p.len, p.wid].join('|'); (g[k] = g[k] || { p, q: 0 }).q++; });
    return Object.values(g).map(({ p, q }) => {
      const o: string[] = [];
      if (p.k === 'tabua' && p.wid < c.tw - 1e-6) o.push(`serrar na largura para ${fmt(p.wid)} cm`);
      if (p.split) o.push(`emendar ${p.split} pedaços`);
      return { peca: p.name as string, de: p.o.name as string, qtd: q, medida: `${fmt(p.len)} cm`, obs: o.join('; ') || (p.sec ? `madeira de ${fmt(p.sec[0])} × ${fmt(p.sec[1])} cm` : p.k === 'caibro' ? 'caibro' : 'tábua inteira na largura') };
    });
  });
}
