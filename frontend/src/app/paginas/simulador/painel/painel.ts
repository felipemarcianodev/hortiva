import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, inject, signal } from '@angular/core';
import { STATUS, TYPES, type Aviso } from '../../../../dominio';
import { type AbaDoPainel, ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { AvisoConflitoComponent } from './aviso-conflito';
import { ConfigComodoComponent } from './config-comodo';
import { EditorPecaComponent } from './editor-peca';
import { ProjetosServidorComponent } from './projetos-servidor';
import { ResultadosComponent } from './resultados';
import { VersoesProjetoComponent } from './versoes-projeto';

interface BotaoDeTipo { t: string; rotulo: string }
interface GrupoDeBotoes { titulo: string; botoes: BotaoDeTipo[]; kit?: boolean; iso?: boolean }

/** Painel lateral: abas Peças, Cômodo e Material, desfazer e refazer, lista de peças, avisos e projeto em texto. */
@Component({
  selector: 'app-painel',
  imports: [AvisoConflitoComponent, ConfigComodoComponent, EditorPecaComponent, ProjetosServidorComponent, ResultadosComponent, VersoesProjetoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './painel.html',
})
export class PainelComponent {
  protected readonly store = inject(ProjetoStore);
  protected readonly texto = signal('');
  private readonly el = inject(ElementRef<HTMLElement>);
  /** No modo de escolha, as peças que podem ser a ponta do cano também ficam marcadas na lista. */
  protected readonly elegiveis = computed(() => new Set(this.store.modoEscolha()?.elegiveis ?? []));

  constructor() {
    // A peça selecionada (no 3D, pelo aviso ou recém-adicionada) fica visível na lista, que tem rolagem própria.
    afterRenderEffect(() => {
      const id = this.store.selecionadaId();
      if (!id) return;
      const b = this.el.nativeElement.querySelector(`#objs button[data-id="${CSS.escape(id)}"]`) as HTMLElement | null;
      b?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
  }

  protected readonly abas: Array<{ id: AbaDoPainel; rotulo: string }> = [
    { id: 'pecas', rotulo: 'Peças' }, { id: 'comodo', rotulo: 'Cômodo' }, { id: 'mat', rotulo: 'Material' },
  ];

  protected readonly grupos: GrupoDeBotoes[] = [
    { titulo: 'Madeira', botoes: [
      { t: 'caixa', rotulo: 'Canteiro' }, { t: 'vaso', rotulo: 'Vaso' }, { t: 'bancada', rotulo: 'Bancada' }, { t: 'estante', rotulo: 'Estante de andares' },
      { t: 'arco', rotulo: 'Arco para trepadeira' }, { t: 'jardim', rotulo: 'Jardim vertical' } ] },
    { titulo: 'Água', kit: true, botoes: [
      { t: 'aquario', rotulo: 'Aquário' }, { t: 'tanque', rotulo: 'Tanque de cimento' }, { t: 'sementeira', rotulo: 'Sementeira (filtro)' }, { t: 'caixad', rotulo: 'Caixa d\'água' }, { t: 'tambor', rotulo: 'Tambor' },
      { t: 'bomba', rotulo: 'Bomba submersível' }, { t: 'cano', rotulo: 'Cano' }, { t: 'chuveiro', rotulo: 'Chuveiro' },
      { t: 'furado', rotulo: 'Cano com furos' }, { t: 'timer', rotulo: 'Timer' } ] },
    { titulo: 'Luz, janela e isolamento', iso: true, botoes: [
      { t: 'luz', rotulo: 'Luz' }, { t: 'isopor', rotulo: 'Placa de isopor' }, { t: 'suspenso', rotulo: 'Vaso suspenso' }, { t: 'janela', rotulo: 'Janela' } ] },
  ];

  /** Lista de peças com a ponta de cada cano (renderObjs do protótipo). */
  protected readonly pecas = computed(() => {
    const objs = this.store.normalizado().objs as any[], sel = this.store.selecionadaId();
    const nome = (id: string): string | undefined => objs.find(x => x.id === id)?.name;
    return objs.map(o => {
      let via = '', ruim = false;
      if (o.type === 'cano') {
        const a = nome(o.de), b = nome(o.para);
        ruim = !a || !b;
        via = a && b ? `${a} → ${b}` : '⚠ ' + (!a && !b ? 'sem saída e chegada' : !a ? 'sem saída' : 'sem chegada');
      }
      const [status, cor] = STATUS[(+o.st || 1) - 1];
      return { id: o.id as string, nome: o.name as string, cor, status, via, ruim, ativa: o.id === sel };
    });
  });

  /** Filtro da lista (aparece com mais de 8 peças). */
  protected readonly filtro = signal('');

  /**
   * Lista agrupada (Hortiva): as peças soltas por tipo, na ordem em que o tipo aparece no projeto, e embaixo de
   * cada uma, recuadas, as peças apoiadas nela (o aquário no canteiro, a bomba no tambor, o arco no canteiro).
   * Com filtro, só as peças cujo nome ou tipo contém o texto, sem recuo.
   */
  protected readonly listaAgrupada = computed(() => {
    const ps = this.pecas(), objs = this.store.normalizado().objs as any[];
    const porId = new Map(objs.map(o => [o.id as string, o]));
    const item = new Map(ps.map(p => [p.id, p]));
    const paiDe = (o: any): string | null => {
      for (const k of ['apoio', 'em', 'host', 'cano']) { const v = o[k]; if (v && v !== o.id && porId.has(v)) return v; }
      return null;
    };
    const filhos = new Map<string, any[]>();
    for (const o of objs) { const p = paiDe(o); if (p) filhos.set(p, [...(filhos.get(p) ?? []), o]); }
    const rotulo = (t: string): string => t === 'cano' ? 'Canos' : (TYPES as any)[t]?.label ?? t;
    const f = this.filtro().trim().toLocaleLowerCase('pt-BR');
    const grupos: Array<{ titulo: string; itens: Array<ReturnType<PainelComponent['pecas']>[number] & { nivel: number }> }> = [];
    const doGrupo = (t: string) => {
      let g = grupos.find(x => x.titulo === rotulo(t));
      if (!g) { g = { titulo: rotulo(t), itens: [] }; grupos.push(g); }
      return g;
    };
    if (f) {
      for (const o of objs) {
        if (`${o.name ?? ''} ${rotulo(o.type)}`.toLocaleLowerCase('pt-BR').includes(f)) doGrupo(o.type).itens.push({ ...item.get(o.id)!, nivel: 0 });
      }
      return grupos;
    }
    const visto = new Set<string>();
    const descer = (o: any, nivel: number, g: (typeof grupos)[number]): void => {
      if (visto.has(o.id)) return;
      visto.add(o.id);
      g.itens.push({ ...item.get(o.id)!, nivel: Math.min(nivel, 3) });
      for (const c of filhos.get(o.id) ?? []) descer(c, nivel + 1, g);
    };
    for (const o of objs) if (!paiDe(o)) descer(o, 0, doGrupo(o.type));
    // Ciclo de apoio (dado estranho): o que sobrou entra solto no grupo do tipo.
    for (const o of objs) if (!visto.has(o.id)) descer(o, 0, doGrupo(o.type));
    return grupos;
  });

  /** Avisos sem repetição de texto e peça (como o `seen` do protótipo). */
  protected readonly avisos = computed<Aviso[]>(() => {
    const vistos = new Set<string>(), ids = new Set(this.store.projeto().objs.map(o => o.id));
    return this.store.avisos().filter(w => { const k = w.texto + (w.pecaId || ''); if (vistos.has(k)) return false; vistos.add(k); return true; })
      .map(w => ({ ...w, pecaId: w.pecaId && ids.has(w.pecaId) ? w.pecaId : null }));
  });

  protected abrirAba(a: AbaDoPainel): void { this.store.aba.set(a); }

  /** Setas, Home e End trocam de aba e levam o foco junto (padrão de abas do WAI-ARIA). */
  protected aoTeclarNasAbas(e: KeyboardEvent): void {
    const ids = this.abas.map(a => a.id), i = ids.indexOf(this.store.aba());
    const j = e.key === 'ArrowRight' ? (i + 1) % ids.length : e.key === 'ArrowLeft' ? (i - 1 + ids.length) % ids.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    e.stopPropagation();
    this.abrirAba(ids[j]);
    (this.el.nativeElement as HTMLElement).querySelector<HTMLElement>(`#aba-${ids[j]}`)?.focus();
  }

  protected mostrar(id: string): void {
    this.store.aba.set('pecas');
    this.store.selecionarEFocar(id);
  }

  protected adicionar(t: string): void { this.store.adicionar(t); }

  /** Texto do projeto: o digitado, ou o JSON atual enquanto a pessoa não mexeu. */
  protected readonly textoDoProjeto = computed(() => this.editado() ? this.texto() : this.store.json());
  private readonly editado = signal(false);

  /**
   * Com o foco na caixa, o texto para de seguir o projeto: o catálogo que chega ao abrir a seção
   * não pode reescrever a caixa no meio de um colar (o texto colado ia parar depois do antigo).
   */
  protected aoFocarProjeto(): void {
    if (this.editado()) return;
    this.texto.set(this.store.json());
    this.editado.set(true);
    this.congeladoSemEdicao = true;
  }

  /** Saiu da caixa sem mudar nada: volta a seguir o projeto. */
  protected aoSairDoProjeto(): void {
    if (this.congeladoSemEdicao) this.editado.set(false);
    this.congeladoSemEdicao = false;
  }

  private congeladoSemEdicao = false;

  protected aoEditarProjeto(ev: Event): void {
    this.congeladoSemEdicao = false;
    this.editado.set(true);
    this.texto.set((ev.target as HTMLTextAreaElement).value);
  }

  protected carregarTexto(): void {
    if (this.store.importar(this.textoDoProjeto())) this.editado.set(false);
  }

  protected restaurar(): void {
    this.editado.set(false);
    this.store.restaurarExemplo();
  }

  /** Só busca as listas no servidor quando a seção está aberta. */
  protected aoAlternarProjeto(ev: Event): void { this.store.observarListas((ev.target as HTMLDetailsElement).open); }

  protected copiar(): void { void this.store.copiar(); }
}
