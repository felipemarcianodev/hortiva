import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { switchMap, type Observable, of } from 'rxjs';
import {
  acaoDoEditor, adicionarPeloBotao, alternarNaCotacao, alterarCampo, alterarConfig, alterarStatus, alterarTamanho, aplicarPatch, calcular, carregarProjeto,
  elegiveisDaEscolha, giravel, movivelPorPasso, escolherPonta, escolherModoDaCotacao, example, executarAcaoDaSuperficie, executarAcaoDoMenuDaPeca, isoporNasTresParedes,
  itensDeCompra, kitDeAquaponia, kitDeFiltro, kitIlhaDeCaixotes, mudarBruto, type MaterialBruto, repetirPeca, type ArranjoDoFiltro, mudaOComodo, precosParaExportar, placasNasParedes, textoDaEscolha, type Projeto, type ResultadoEdicao, type SuperficieTocada,
} from '../../../dominio';
import { ArmazenamentoLocal } from './armazenamento-local.service';
import { PreferenciasService } from './preferencias.service';
import { CatalogoStore } from './catalogo.store';
import { ProjetosApiService } from './projetos-api.service';
import { ErroDaApi } from '../modelos/erro-da-api';
import { type DadosDoProjeto, type ProjetoDoServidor, type ProjetoResumo, type VersaoResumo } from '../modelos/projeto';
import type { EventoCena, ModoEscolha, OpcoesDaCena } from '../../paginas/simulador/cena/eventos';

/** Espera depois da última mudança antes de salvar no servidor. */
export const ESPERA_PARA_SALVAR_MS = 2000;
/** Intervalo entre as novas tentativas quando o servidor não responde. */
export const ESPERA_NOVA_TENTATIVA_MS = 10000;
const NOME_PADRAO = 'Meu projeto';
const NOME_MAXIMO = 200;

/** Nome do clone: "X (cópia)", depois "X (cópia 2)", "X (cópia 3)"..., sem repetir os que já existem nem passar do limite. */
export function nomeDoClone(nome: string, existentes: string[]): string {
  const base = nome.replace(/ \(cópia(?: \d+)?\)$/, ''), usados = new Set(existentes.map(n => n.toLocaleLowerCase('pt-BR')));
  for (let i = 1; ; i++) {
    const sufixo = i === 1 ? ' (cópia)' : ` (cópia ${i})`, n = base.slice(0, NOME_MAXIMO - sufixo.length).trimEnd() + sufixo;
    if (!usados.has(n.toLocaleLowerCase('pt-BR'))) return n;
  }
}

export type EstadoDeSalvamento = 'salvo' | 'salvando' | 'sem-conexao' | 'conflito';

interface Vinculo { id: string; versao: number }
const LIMITE_DE_PASSOS = 150;
const JANELA_DE_AGRUPAMENTO_MS = 500;

export type AbaDoPainel = 'pecas' | 'comodo' | 'mat' | 'montar';

export type MenuAberto =
  | { tipo: 'peca'; pecaId: string; x: number; y: number; vista?: string }
  | { tipo: 'superficie'; superficie: SuperficieTocada; x: number; y: number; vista?: 'conf' | 'confteto' };

export interface Confirmacao {
  titulo: string;
  texto: string;
  rotuloConfirmar: string;
  aoConfirmar: () => void;
}

/** O que o prototipo guarda no desfazer, no JSON exportado e na cópia. */
const fotografar = (p: Projeto): string => JSON.stringify({ cfg: p.cfg, objs: p.objs, seq: p.seq, quotes: p.quotes });

/** Tempo do aviso curto sobre o 3D. */
export const AVISO_3D_MS = 4000;
/** O aviso de peça excluída fica mais tempo, porque tem o botão Desfazer. */
export const AVISO_COM_DESFAZER_MS = 7000;

/**
 * Estado do simulador: o projeto, a seleção, o desfazer e o refazer (por instantâneos) e a persistência.
 * A cena 3D é só uma projeção deste estado (ADR-004).
 */
@Injectable({ providedIn: 'root' })
export class ProjetoStore {
  private readonly preferencias = inject(PreferenciasService);
  private readonly armazenamento = inject(ArmazenamentoLocal);
  readonly projeto = signal<Projeto>(this.carregarInicial());
  readonly selecionadaId = signal<string | null>(null);
  readonly resultado = computed(() => calcular(this.projeto()));
  readonly avisos = computed(() => this.resultado().avisos);
  /** Projeto com as posições resolvidas (o `S` do protótipo depois de cada compute). */
  readonly normalizado = computed(() => this.resultado().projeto);

  readonly opcoes = signal<OpcoesDaCena>({ ...this.preferencias.tela().opcoes });
  /** Opções que a cena recebe: as do projeto mais a aparência da seleção escolhida pelo usuário. */
  readonly opcoesDaCena = computed<OpcoesDaCena>(() => ({ ...this.opcoes(), selecao: this.preferencias.selecao() }));
  readonly enquadrar = signal(0);
  readonly aba = signal<AbaDoPainel>(this.preferencias.tela().aba);
  /** Peça com o passo a passo da montagem aberto e o passo que a pessoa escolheu ver (null = o próximo a fazer). */
  readonly montagemDe = signal<string | null>(null);
  readonly passoDaMontagem = signal<number | null>(null);
  readonly mensagem = signal('');
  /** Aviso curto sobre o 3D (recusa, peça adicionada, peça empilhada); some sozinho. */
  readonly aviso3d = signal<{ texto: string; n: number; desfazer?: boolean } | null>(null);
  /** Lista de atalhos do teclado (tecla "?"). */
  readonly ajudaDeAtalhos = signal(false);
  /** Texto da seleção para leitor de tela (rótulo do 3D e anúncio ao selecionar). */
  readonly textoDaSelecao = computed(() => {
    const id = this.selecionadaId(), o = id ? this.projeto().objs.find(x => x.id === id) as { name?: string; type?: string } | undefined : undefined;
    return o ? `Peça selecionada: ${(o.name || o.type || '').trim()}` : 'Nenhuma peça selecionada';
  });
  /** Pedido para a câmera ir até uma peça (seleção pela lista, por um aviso ou peça nova). */
  readonly foco = signal<{ id: string; n: number } | null>(null);
  private contadorDeAvisos = 0;
  readonly menu = signal<MenuAberto | null>(null);
  readonly escolha = signal<{ pecaId: string; campo: 'de' | 'para'; texto: string } | null>(null);
  readonly confirmacao = signal<Confirmacao | null>(null);
  readonly mensagemDoProjeto = signal('');

  // ---- servidor
  /** Situação do salvamento automático, mostrada perto do palco. */
  readonly estadoDeSalvamento = signal<EstadoDeSalvamento>('salvo');
  /** Preenchido no estado `conflito`: a versão que o servidor tem agora. */
  readonly conflito = signal<{ versaoAtual: number } | null>(null);
  readonly nomeDoProjeto = signal(NOME_PADRAO);
  readonly projetoDoServidorId = signal<string | null>(null);
  readonly projetosDoServidor = signal<ProjetoResumo[]>([]);
  /** Tela de projetos: a lista está chegando do servidor, ou não chegou (texto do erro). */
  readonly carregandoProjetos = signal(false);
  readonly erroDosProjetos = signal('');
  readonly versoesDoProjeto = signal<VersaoResumo[]>([]);

  readonly passosParaDesfazer = signal(0);
  readonly passosParaRefazer = signal(0);
  readonly podeDesfazer = computed(() => this.passosParaDesfazer() > 0);
  readonly podeRefazer = computed(() => this.passosParaRefazer() > 0);

  readonly modoEscolha = computed<ModoEscolha | null>(() => {
    const e = this.escolha();
    return e ? { pecaId: e.pecaId, campo: e.campo, elegiveis: elegiveisDaEscolha(this.projeto()) } : null;
  });
  /** O protótipo mostra "Exemplo inicial" enquanto o projeto tem até 8 ids. */
  readonly exemploVisivel = computed(() => this.projeto().seq <= 8);
  /** Chaves dos itens da lista de compras do projeto inteiro: o que se consulta e se exporta do catálogo de preços. */
  readonly chavesDeCompra = computed(() => itensDeCompra(this.resultado()).map(i => i.key));
  /**
   * Projeto em texto (exportar e copiar). Com o catálogo lido, `quotes.stores` e `quotes.prices` levam os nomes das lojas
   * e os preços do catálogo para os itens do projeto, no formato do protótipo; sem o catálogo, vai o que o projeto já tem.
   */
  readonly json = computed(() => {
    const p = this.normalizado();
    if (!this.catalogo.carregado()) return fotografar(p);
    return fotografar({ ...p, quotes: { ...p.quotes, ...precosParaExportar(this.chavesDeCompra(), this.catalogo.nomes(), this.catalogo.precos()) } });
  });

  private passados: string[] = [];
  private futuros: string[] = [];
  private ultimaChave: string | null = null;
  private ultimoInstante = 0;
  private abertoEm = 0;

  private readonly api = inject(ProjetosApiService);
  private readonly catalogo = inject(CatalogoStore);
  private vinculo: Vinculo | null = null;
  /** Há mudança local que o servidor ainda não tem. */
  private sujo = false;
  private emVoo = false;
  private ativo = false;
  private aberto = false;
  private listasVisiveis = false;
  /** Sobe a cada troca de projeto: respostas de uma geração antiga são ignoradas. */
  private geracao = 0;
  private temporizadorDeSalvar: ReturnType<typeof setTimeout> | null = null;
  private temporizadorDeNovaTentativa: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.lerVinculo();
    const p = this.projeto();
    const salvo = (p as { sel?: string }).sel;
    this.selecionadaId.set(salvo && p.objs.some(o => o.id === salvo) ? salvo : p.objs[0]?.id ?? null);
    // Como a pessoa deixou a tela, para abrir igual da próxima vez.
    effect(() => this.preferencias.lembrar({ opcoes: this.opcoes(), aba: this.aba() }));
    effect(() => { const id = this.selecionadaId(); if (id) this.preferencias.lembrarSelecionada(this.chaveDaTela(), id); });
  }

  /** Chave deste projeto no que o navegador lembra da tela (câmera e peça selecionada). */
  readonly chaveDaTela = computed(() => this.projetoDoServidorId() ?? 'local');

  readonly vistaGuardada = computed(() => this.preferencias.tela().vistas[this.chaveDaTela()] ?? null);

  /** Mudou o cômodo ou o projeto inteiro: a câmera guardada não serve mais. */
  private enquadrarDeNovo(): void {
    this.preferencias.esquecerVista(this.chaveDaTela());
    this.enquadrar.update(n => n + 1);
  }

  /** Projeto sobre o qual as operações trabalham: normalizado e com a seleção atual. */
  base(): Projeto {
    const s = this.selecionadaId();
    const b: Projeto = { ...this.normalizado() };
    if (s) b.sel = s; else delete b.sel;
    return b;
  }

  // ---------------------------------------------------------------- persistência

  private carregarInicial(): Projeto {
    try {
      const d = this.armazenamento.projeto() as { objs?: unknown } | null;
      if (d && Array.isArray(d.objs)) return carregarProjeto(d as never);
    } catch { /* projeto salvo ilegível: começa do exemplo */ }
    return carregarProjeto(example());
  }

  private salvar(): void {
    this.armazenamento.gravarProjeto({ ...this.projeto(), sel: this.selecionadaId() ?? undefined });
  }

  // ---------------------------------------------------------------- histórico

  private atualizarContadores(): void {
    this.passosParaDesfazer.set(this.passados.length);
    this.passosParaRefazer.set(this.futuros.length);
  }

  /** Grava o projeto novo. Se mudou, vira um passo de desfazer (edições seguidas do mesmo campo viram um só). */
  private registrar(novo: Projeto, chave?: string): void {
    const antes = fotografar(this.base()), depois = fotografar(novo);
    if (antes !== depois) {
      const agora = Date.now();
      const agrupa = !!chave && chave === this.ultimaChave && agora - this.ultimoInstante < JANELA_DE_AGRUPAMENTO_MS;
      if (!agrupa) {
        this.passados.push(antes);
        if (this.passados.length > LIMITE_DE_PASSOS) this.passados.shift();
      }
      this.futuros = [];
      this.ultimaChave = chave ?? null;
      this.ultimoInstante = agora;
      this.mensagem.set('');
      this.atualizarContadores();
    }
    this.projeto.set(novo);
    this.ajustarSelecao(novo.sel);
    this.salvar();
    if (antes !== depois) this.marcarSujo();
  }

  private ajustarSelecao(preferida?: string): void {
    const objs = this.projeto().objs;
    const atual = this.selecionadaId();
    if (preferida && objs.some(o => o.id === preferida)) this.selecionadaId.set(preferida);
    else if (!atual || !objs.some(o => o.id === atual)) this.selecionadaId.set(objs[0]?.id ?? null);
  }

  private restaurar(texto: string): void {
    const d = JSON.parse(texto);
    const p = carregarProjeto(d);
    this.projeto.set(p);
    this.ajustarSelecao(undefined);
    this.ultimaChave = null;
    this.atualizarContadores();
    this.salvar();
    this.marcarSujo();
  }

  desfazer(): void {
    const anterior = this.passados.pop();
    if (anterior === undefined) return;
    this.futuros.push(fotografar(this.base()));
    this.restaurar(anterior);
  }

  refazer(): void {
    const seguinte = this.futuros.pop();
    if (seguinte === undefined) return;
    this.passados.push(fotografar(this.base()));
    this.restaurar(seguinte);
  }

  // ---------------------------------------------------------------- operações

  /** Aplica o resultado de uma operação de edição (mensagem, modo de escolha e confirmações incluídos). */
  aplicar(r: ResultadoEdicao, chave?: string): void {
    if (r.aviso) { this.mensagem.set(r.aviso); this.avisar(r.aviso); return; }
    if (!r.confirmar) this.registrar(r.projeto, chave);
    if (r.escolha) this.iniciarEscolha(r.escolha.pecaId, r.escolha.campo);
  }

  selecionar(id: string | null): void {
    this.selecionadaId.set(id);
    this.salvar();
  }

  /** Seleciona e leva a câmera até a peça. */
  selecionarEFocar(id: string): void {
    this.selecionar(id);
    this.foco.set({ id, n: (this.foco()?.n ?? 0) + 1 });
  }

  adicionar(botao: string): void {
    const antes = new Set(this.base().objs.map(o => o.id));
    this.aplicar(adicionarPeloBotao(this.base(), botao));
    const novas = this.base().objs.filter(o => !antes.has(o.id));
    if (novas.length === 1) { this.avisar(`Peça adicionada: ${this.nomeDe(novas[0].id)}`); this.selecionarEFocar(this.selecionadaId() ?? novas[0].id); }
    else if (novas.length > 1) this.avisar(`${novas.length} peças adicionadas`);
  }

  /** Mostra um aviso curto sobre o 3D por `ms` milissegundos (o último aviso substitui o anterior). */
  avisar(texto: string, ms = AVISO_3D_MS, desfazer = false): void {
    const n = ++this.contadorDeAvisos;
    this.aviso3d.set(desfazer ? { texto, n, desfazer } : { texto, n });
    setTimeout(() => { if (this.aviso3d()?.n === n) this.aviso3d.set(null); }, ms);
  }

  private nomeDe(id: string): string {
    const o = this.base().objs.find(x => x.id === id) as { name?: string; type?: string } | undefined;
    return (o?.name || o?.type || 'Peça').trim();
  }

  /** Handler `input` do editor: um passo por campo, agrupando a digitação seguida. */
  alterarCampo(pecaId: string, campo: string, valor: string | boolean, tipo: 'number' | 'checkbox' | 'texto'): void {
    this.registrar(alterarCampo(this.base(), pecaId, campo, valor, tipo), `campo:${pecaId}:${campo}`);
  }

  /** Vários campos da peça num passo só, para desfazer de uma vez. */
  mudarCampos(pecaId: string, campos: Record<string, unknown>): void { this.registrar(aplicarPatch(this.base(), pecaId, campos)); }

  /** Material bruto de "Montar a partir de". */
  mudarBruto(pecaId: string, lista: MaterialBruto[]): void { this.registrar(mudarBruto(this.base(), pecaId, lista), `bruto:${pecaId}`); }

  alterarTamanho(pecaId: string, indice: string): void { this.registrar(alterarTamanho(this.base(), pecaId, indice)); }

  alterarStatus(pecaId: string, status: string): void { this.registrar(alterarStatus(this.base(), pecaId, status)); }

  /** Chip de peça da aba Cotações: inclui ou tira a peça da cotação (passa para o modo "escolhidas"). */
  alternarNaCotacao(pecaId: string): void { this.registrar(alternarNaCotacao(this.base(), pecaId)); }

  alterarConfig(chave: string, texto: string): void {
    this.registrar(alterarConfig(this.base(), chave, texto), `cfg:${chave}`);
    if (mudaOComodo(chave)) this.enquadrarDeNovo();
  }

  /** Botão do editor (ou atalho). Mover usa o `passo` em cm; Excluir avisa o que saiu e seleciona a vizinha. */
  acaoDoEditor(pecaId: string, m: string, passo = 5, chave?: string): void {
    if (m === 'del') { this.excluir(pecaId); return; }
    this.aplicar(acaoDoEditor(this.base(), pecaId, m, passo), chave);
  }

  repetirPeca(pecaId: string, colunas: number, andares: number): void { this.aplicar(repetirPeca(this.base(), pecaId, colunas, andares)); }

  excluirSelecionada(): void {
    const id = this.selecionadaId();
    if (id) this.excluir(id);
  }

  private excluir(pecaId: string): void {
    const antes = this.base().objs, i = antes.findIndex(o => o.id === pecaId);
    if (i < 0) return;
    const nome = this.nomeDe(pecaId);
    this.aplicar(acaoDoEditor(this.base(), pecaId, 'del'));
    const depois = this.base().objs, ligadas = antes.length - depois.length - 1;
    // A vizinha na lista (a seguinte, ou a anterior se era a última) em vez da primeira peça do projeto.
    const vizinha = antes.slice(i + 1).find(o => depois.some(d => d.id === o.id)) ?? [...antes.slice(0, i)].reverse().find(o => depois.some(d => d.id === o.id));
    this.selecionar(vizinha?.id ?? null);
    const extra = ligadas === 1 ? ' (e 1 peça ligada)' : ligadas > 1 ? ` (e ${ligadas} peças ligadas)` : '';
    this.avisar(`Peça excluída: ${nome}${extra}`, AVISO_COM_DESFAZER_MS, true);
  }

  /** Botão Desfazer do aviso: desfaz e some com o aviso. */
  desfazerPeloAviso(): void {
    this.desfazer();
    this.aviso3d.set(null);
  }

  kit(): void { this.registrar(kitDeAquaponia(this.base(), this.selecionadaId())); }

  /** Botão da ilha de caixotes com tampo. */
  kitIlha(): void { this.aplicar(kitIlhaDeCaixotes(this.base())); }

  /** Botões do filtro de sementeiras, em pilha ou lado a lado. */
  kitDeFiltro(arranjo: ArranjoDoFiltro): void { this.registrar(kitDeFiltro(this.base(), arranjo, this.selecionadaId())); }

  /** Botão "Isopor nas 3 paredes": pergunta antes de apagar placas que já existem. */
  isoporEmTudo(): void {
    const ex = placasNasParedes(this.base());
    const fazer = (): void => this.registrar(isoporNasTresParedes(this.base()));
    if (ex) {
      this.pedirConfirmacao({
        titulo: 'Cobrir as 3 paredes com isopor',
        texto: `Já existem ${ex} placas de isopor nas paredes. Apagar e cobrir as 3 paredes com placas novas?`,
        rotuloConfirmar: 'Apagar e cobrir',
        aoConfirmar: fazer,
      });
    } else fazer();
  }

  /** Botões "Todas", "Só as em cotação" e "Limpar" da aba Cotações. */
  escolherModoDaCotacao(modo: 'all' | 'st1' | 'none'): void { this.registrar(escolherModoDaCotacao(this.base(), modo)); }

  alternarOpcao(chave: keyof OpcoesDaCena): void { this.opcoes.update(o => ({ ...o, [chave]: !o[chave] })); }

  abrirMontagem(pecaId: string | null): void { this.passoDaMontagem.set(null); this.montagemDe.set(pecaId); }

  pedirEnquadrar(): void { this.enquadrarDeNovo(); }

  // ---------------------------------------------------------------- confirmações

  pedirConfirmacao(c: Confirmacao): void { this.confirmacao.set(c); }

  confirmar(): void {
    const c = this.confirmacao();
    this.confirmacao.set(null);
    c?.aoConfirmar();
  }

  cancelarConfirmacao(): void { this.confirmacao.set(null); }

  // ---------------------------------------------------------------- modo de escolha

  iniciarEscolha(pecaId: string, campo: 'de' | 'para'): void {
    this.menu.set(null);
    this.selecionadaId.set(pecaId);
    this.escolha.set({ pecaId, campo, texto: textoDaEscolha(campo) });
  }

  encerrarEscolha(): void { this.escolha.set(null); }

  private escolher(alvoId: string): void {
    const e = this.escolha();
    if (!e) return;
    if (!this.projeto().objs.some(o => o.id === e.pecaId)) { this.encerrarEscolha(); return; }
    const r = escolherPonta(this.base(), e.pecaId, e.campo, alvoId);
    if (r.aviso) { this.escolha.set({ ...e, texto: r.aviso }); return; }
    this.registrar(r.projeto);
    this.encerrarEscolha();
  }

  // ---------------------------------------------------------------- menus de contexto

  fecharMenu(): void { this.menu.set(null); }

  get menuAbertoEm(): number { return this.abertoEm; }

  private abrirMenu(m: MenuAberto): void {
    this.abertoEm = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.menu.set(m);
  }

  /** Navega entre as telas do menu (`sub:x`, `back`). */
  abrirVista(vista: string | undefined): void {
    const m = this.menu();
    if (m?.tipo === 'peca') this.menu.set({ ...m, vista });
  }

  executarNoMenu(acao: string): void {
    const m = this.menu();
    if (!m) return;
    if (m.tipo === 'superficie') {
      if (acao === 'close') { this.fecharMenu(); return; }
      const r = executarAcaoDaSuperficie(this.base(), acao, m.superficie);
      if (r.confirmar) { this.menu.set({ ...m, vista: r.confirmar }); return; }
      this.fecharMenu();
      this.aplicar(r);
      return;
    }
    if (acao === 'back') { this.abrirVista(undefined); return; }
    if (acao.startsWith('sub:')) { this.abrirVista(acao.slice(4)); return; }
    this.fecharMenu();
    this.selecionadaId.set(m.pecaId);
    this.aplicar(executarAcaoDoMenuDaPeca(this.base(), m.pecaId, acao));
  }

  // ---------------------------------------------------------------- eventos da cena

  aplicarEvento(ev: EventoCena): void {
    if (ev.tipo === 'vista') { this.preferencias.lembrarVista(this.chaveDaTela(), ev.vista); return; }
    switch (ev.tipo) {
      case 'selecionar': this.selecionar(ev.pecaId); break;
      case 'alterar':
        this.registrar(aplicarPatch(this.base(), ev.pecaId, ev.patch));
        if (ev.sobre) this.avisar(`Em cima de ${this.nomeDe(ev.sobre)}`);
        else if (typeof ev.patch['ry'] === 'number') this.avisar(`Curva do cano a ${ev.patch['ry']} cm do chão`);
        break;
      case 'menuPeca':
        this.selecionadaId.set(ev.pecaId);
        this.abrirMenu({ tipo: 'peca', pecaId: ev.pecaId, x: ev.clienteX, y: ev.clienteY });
        break;
      case 'menuSuperficie':
        this.abrirMenu({ tipo: 'superficie', superficie: ev.superficie, x: ev.clienteX, y: ev.clienteY, vista: ev.vista });
        break;
      case 'escolhida': this.escolher(ev.pecaId); break;
    }
  }

  // ---------------------------------------------------------------- projeto em texto

  importar(texto: string): boolean {
    try {
      const d = JSON.parse(texto);
      if (!d.objs || !d.cfg) throw new Error('formato');
      const p = carregarProjeto(d);
      p.seq = d.seq || d.objs.length + 1;
      p.sel = p.objs[0]?.id;
      this.registrar(p);
      this.selecionadaId.set(p.objs[0]?.id ?? null);
      this.enquadrarDeNovo();
      this.mensagemDoProjeto.set('Projeto carregado.');
      if (this.ativo) this.importarNoServidor(d);
      return true;
    } catch {
      this.mensagemDoProjeto.set('Esse texto não parece um projeto deste simulador.');
      return false;
    }
  }

  restaurarExemplo(): void {
    const p = carregarProjeto(example());
    this.registrar(p);
    this.selecionadaId.set(p.sel ?? p.objs[0]?.id ?? null);
    this.enquadrarDeNovo();
    this.mensagemDoProjeto.set('Exemplo restaurado.');
  }

  async copiar(): Promise<boolean> {
    try {
      await globalThis.navigator.clipboard.writeText(this.json());
      this.mensagemDoProjeto.set('Projeto copiado.');
      return true;
    } catch {
      this.mensagemDoProjeto.set('Selecionei o texto, copie com o teclado.');
      return false;
    }
  }

  // ---------------------------------------------------------------- servidor

  /** Liga a sincronização: abre o projeto do servidor (ou cria um a partir do local) e passa a salvar sozinho. */
  iniciarSincronizacao(): void {
    if (this.ativo) return;
    this.ativo = true;
    globalThis.addEventListener?.('online', () => { if (this.estadoDeSalvamento() === 'sem-conexao') this.tentarAgora(); });
    this.abrir();
  }

  private lerVinculo(): void {
    try {
      const v = this.armazenamento.vinculo();
      if (v && typeof v.id === 'string' && Number.isFinite(+v.versao)) {
        this.vinculo = { id: v.id, versao: +v.versao };
        this.sujo = !!v.pendente;
        if (typeof v.nome === 'string' && v.nome) this.nomeDoProjeto.set(v.nome);
        this.projetoDoServidorId.set(v.id);
      }
    } catch { /* vínculo ilegível: o projeto local será criado de novo no servidor */ }
  }

  private persistirVinculo(): void {
    this.projetoDoServidorId.set(this.vinculo?.id ?? null);
    this.armazenamento.gravarVinculo(this.vinculo ? { ...this.vinculo, nome: this.nomeDoProjeto(), pendente: this.sujo } : null);
  }

  private dadosParaOServidor(): DadosDoProjeto {
    return { ...this.projeto(), sel: this.selecionadaId() ?? undefined } as unknown as DadosDoProjeto;
  }

  private cancelarTemporizadores(): void {
    if (this.temporizadorDeSalvar) clearTimeout(this.temporizadorDeSalvar);
    if (this.temporizadorDeNovaTentativa) clearTimeout(this.temporizadorDeNovaTentativa);
    this.temporizadorDeSalvar = this.temporizadorDeNovaTentativa = null;
  }

  private agendarSalvar(): void {
    if (this.temporizadorDeSalvar) clearTimeout(this.temporizadorDeSalvar);
    this.temporizadorDeSalvar = setTimeout(() => { this.temporizadorDeSalvar = null; this.salvarAgora(); }, ESPERA_PARA_SALVAR_MS);
  }

  private agendarNovaTentativa(): void {
    if (this.temporizadorDeNovaTentativa) clearTimeout(this.temporizadorDeNovaTentativa);
    this.temporizadorDeNovaTentativa = setTimeout(() => { this.temporizadorDeNovaTentativa = null; this.tentarAgora(); }, ESPERA_NOVA_TENTATIVA_MS);
  }

  /** Tenta de novo o que falhou: a abertura, se ela ainda não terminou, ou o salvamento. */
  private tentarAgora(): void {
    if (!this.ativo) return;
    if (!this.aberto) this.abrir(); else this.salvarAgora();
  }

  /** Chamado a cada mudança do projeto: guarda a pendência e agenda o salvamento (debounce de 2 s). */
  private marcarSujo(): void {
    this.sujo = true;
    this.persistirVinculo();
    if (!this.ativo || !this.aberto || this.estadoDeSalvamento() === 'conflito') return;
    if (this.estadoDeSalvamento() !== 'sem-conexao') this.estadoDeSalvamento.set('salvando');
    this.agendarSalvar();
  }

  /** Envia o projeto agora. Nunca há dois envios ao mesmo tempo: se um está em curso, o fim dele reagenda. */
  private salvarAgora(): void {
    if (this.temporizadorDeSalvar) { clearTimeout(this.temporizadorDeSalvar); this.temporizadorDeSalvar = null; }
    if (!this.ativo || !this.aberto || this.emVoo || !this.sujo || this.estadoDeSalvamento() === 'conflito') return;
    const v = this.vinculo, dados = this.dadosParaOServidor(), nome = this.nomeDoProjeto();
    this.despachar(v ? this.api.atualizar(v.id, nome, dados, v.versao) : this.api.criar(nome, dados));
  }

  private importarNoServidor(dados: unknown): void {
    this.cancelarTemporizadores();
    this.geracao++;
    this.emVoo = false;
    this.vinculo = null;
    this.aberto = true;
    this.conflito.set(null);
    this.despachar(this.api.importar(dados as DadosDoProjeto), () => this.aoImportarNoServidor());
  }

  /** O servidor importa os preços do `quotes` junto com o projeto: o que a tela e o texto exportado mostram precisa reler o catálogo. */
  private aoImportarNoServidor(): void {
    this.catalogo.invalidar();
    if (this.catalogo.carregado()) this.catalogo.carregar(this.chavesDeCompra());
  }

  /** Executa um envio (POST, PUT ou importar) e trata o resultado. A pendência só se desfaz se der certo. */
  private despachar(req: Observable<ProjetoDoServidor>, aoConcluir?: () => void): void {
    const g = this.geracao;
    this.emVoo = true;
    this.sujo = false;
    this.estadoDeSalvamento.set('salvando');
    req.subscribe({
      next: r => {
        if (g !== this.geracao) return;
        this.emVoo = false;
        this.vinculo = { id: r.id, versao: r.versao };
        this.nomeDoProjeto.set(r.nome);
        this.persistirVinculo();
        if (this.sujo) { this.agendarSalvar(); } else this.estadoDeSalvamento.set('salvo');
        this.atualizarListas();
        aoConcluir?.();
      },
      error: (e: unknown) => {
        if (g !== this.geracao) return;
        this.emVoo = false;
        this.sujo = true;
        this.aoFalharEnvio(e instanceof ErroDaApi ? e : new ErroDaApi('sem-conexao', 'Sem conexão com o servidor.'));
      },
    });
  }

  private aoFalharEnvio(e: ErroDaApi): void {
    if (e.codigo === 'conflito-de-versao') {
      this.persistirVinculo();
      this.conflito.set({ versaoAtual: e.versaoAtual ?? this.vinculo?.versao ?? 0 });
      this.estadoDeSalvamento.set('conflito');
    } else if (e.codigo === 'nao-encontrado' && this.vinculo) {
      this.vinculo = null;
      this.persistirVinculo();
      this.salvarAgora();
    } else if (e.transitorio) {
      this.persistirVinculo();
      this.estadoDeSalvamento.set('sem-conexao');
      this.agendarNovaTentativa();
    } else {
      // O servidor recusou o projeto: tentar de novo não adianta, a próxima mudança tenta.
      this.persistirVinculo();
      this.estadoDeSalvamento.set('sem-conexao');
      this.mensagemDoProjeto.set(e.mensagem);
    }
  }

  private abrir(): void {
    const v = this.vinculo;
    if (!v) { this.abrirSemVinculo(); return; }
    this.estadoDeSalvamento.set(this.sujo ? 'salvando' : this.estadoDeSalvamento());
    const g = this.geracao;
    this.api.obter(v.id).subscribe({
      next: r => {
        if (g !== this.geracao) return;
        this.aberto = true;
        if (!this.sujo) { this.aplicarDoServidor(r); return; }
        if (r.versao === v.versao) { this.salvarAgora(); return; }
        this.conflito.set({ versaoAtual: r.versao });
        this.estadoDeSalvamento.set('conflito');
      },
      error: (e: unknown) => {
        if (g !== this.geracao) return;
        const erro = e instanceof ErroDaApi ? e : new ErroDaApi('sem-conexao', 'Sem conexão com o servidor.');
        if (erro.transitorio) {
          this.estadoDeSalvamento.set('sem-conexao');
          this.agendarNovaTentativa();
          return;
        }
        // Projeto que o servidor não conhece mais: recria a partir da cópia local.
        this.vinculo = null;
        this.persistirVinculo();
        this.aberto = true;
        this.sujo = true;
        this.salvarAgora();
      },
    });
  }

  /**
   * Aparelho sem projeto vinculado: abre o mais recente do servidor. Só cria um a partir do local quando não há nenhum no
   * servidor ou quando já existe trabalho neste aparelho, que não pode se perder.
   */
  private abrirSemVinculo(): void {
    const criar = (): void => { this.aberto = true; this.sujo = true; this.salvarAgora(); };
    if (this.sujo || this.armazenamento.projeto()) { criar(); return; }
    const g = this.geracao;
    this.api.listar().pipe(switchMap(l => {
      const recente = l.reduce<ProjetoResumo | null>((m, p) => (!m || p.atualizadoEm > m.atualizadoEm ? p : m), null);
      return recente ? this.api.obter(recente.id) : of(null);
    })).subscribe({
      next: r => {
        if (g !== this.geracao) return;
        if (r && !this.sujo) this.aplicarDoServidor(r); else criar();
      },
      error: (e: unknown) => {
        if (g !== this.geracao) return;
        this.estadoDeSalvamento.set('sem-conexao');
        if (e instanceof ErroDaApi && !e.transitorio && e.codigo !== 'nao-encontrado') this.mensagemDoProjeto.set(e.mensagem);
        else this.agendarNovaTentativa();
      },
    });
  }

  /** Troca o projeto local pelo do servidor (abrir, criar, restaurar, conflito) e zera o histórico. */
  private aplicarDoServidor(r: ProjetoDoServidor): void {
    this.cancelarTemporizadores();
    this.emVoo = false;
    this.passados = [];
    this.futuros = [];
    this.ultimaChave = null;
    const p = carregarProjeto(r.dados);
    this.projeto.set(p);
    const lembrada = this.preferencias.tela().selecionadas[r.id], sel = p.objs.some(o => o.id === lembrada) ? lembrada : (r.dados as { sel?: string }).sel;
    this.selecionadaId.set(sel && p.objs.some(o => o.id === sel) ? sel : p.objs[0]?.id ?? null);
    this.atualizarContadores();
    this.enquadrar.update(n => n + 1);
    this.salvar();
    this.vinculo = { id: r.id, versao: r.versao };
    this.nomeDoProjeto.set(r.nome);
    this.sujo = false;
    this.aberto = true;
    this.conflito.set(null);
    this.estadoDeSalvamento.set('salvo');
    this.persistirVinculo();
    this.atualizarListas();
  }

  /** Conflito, saída 1: descarta a versão local e carrega a do servidor. */
  carregarVersaoDoServidor(): void {
    if (!this.vinculo) return;
    this.api.obter(this.vinculo.id).subscribe({
      next: r => { this.geracao++; this.aplicarDoServidor(r); this.mensagemDoProjeto.set('Versão do servidor carregada.'); },
      error: (e: ErroDaApi) => this.mensagemDoProjeto.set(e.mensagem),
    });
  }

  /** Conflito, saída 2: mantém a versão local e refaz o envio com a versão atual do servidor. */
  manterMinhaVersao(): void {
    const c = this.conflito();
    if (!c || !this.vinculo) return;
    this.vinculo = { ...this.vinculo, versao: c.versaoAtual };
    this.conflito.set(null);
    this.sujo = true;
    this.estadoDeSalvamento.set('salvando');
    this.persistirVinculo();
    this.salvarAgora();
  }

  renomear(nome: string): void {
    const n = nome.trim().slice(0, NOME_MAXIMO);
    if (!n || n === this.nomeDoProjeto()) return;
    this.nomeDoProjeto.set(n);
    this.marcarSujo();
  }

  /** O painel avisa quando a lista de projetos e de versões está à vista, para mantê-la em dia. */
  observarListas(visiveis: boolean): void {
    this.listasVisiveis = visiveis;
    if (visiveis) { this.atualizarListas(); if (this.ativo) this.catalogo.carregar(this.chavesDeCompra()); }
  }

  private atualizarListas(): void {
    if (!this.listasVisiveis || !this.ativo) return;
    this.carregarProjetos();
    this.carregarVersoes();
  }

  carregarProjetos(): void {
    this.carregandoProjetos.set(true);
    this.api.listar().subscribe({
      next: l => { this.projetosDoServidor.set(l); this.carregandoProjetos.set(false); this.erroDosProjetos.set(''); },
      error: (e: ErroDaApi) => { this.mensagemDoProjeto.set(e.mensagem); this.carregandoProjetos.set(false); this.erroDosProjetos.set(e.mensagem); },
    });
  }

  carregarVersoes(): void {
    const v = this.vinculo;
    if (!v) { this.versoesDoProjeto.set([]); return; }
    this.api.listarVersoes(v.id).subscribe({
      next: l => { if (this.vinculo?.id === v.id) this.versoesDoProjeto.set(l); },
      error: (e: ErroDaApi) => this.mensagemDoProjeto.set(e.mensagem),
    });
  }

  /** Antes de trocar de projeto, pergunta se há mudança que ainda não chegou ao servidor. */
  private trocarComCuidado(acao: () => void): void {
    if (!(this.sujo || this.emVoo)) { acao(); return; }
    this.pedirConfirmacao({
      titulo: 'Mudanças ainda não salvas',
      texto: 'As últimas mudanças deste projeto ainda não chegaram ao servidor e serão perdidas se você trocar agora. Trocar assim mesmo?',
      rotuloConfirmar: 'Trocar assim mesmo',
      aoConfirmar: acao,
    });
  }

  /** Abre um projeto do servidor; `aoAbrir` roda depois de carregado (ou já, se for o projeto aberto). */
  abrirProjeto(id: string, aoAbrir?: () => void): void {
    if (id === this.vinculo?.id) { aoAbrir?.(); return; }
    this.trocarComCuidado(() => this.api.obter(id).subscribe({
      next: r => { this.geracao++; this.aplicarDoServidor(r); this.mensagemDoProjeto.set(`Projeto "${r.nome}" aberto.`); aoAbrir?.(); },
      error: (e: ErroDaApi) => this.mensagemDoProjeto.set(e.mensagem),
    }));
  }

  /** Cria um projeto vazio no servidor e abre; `aoCriar` roda depois. */
  criarNovoProjeto(nome = 'Novo projeto', aoCriar?: () => void): void {
    const n = nome.trim().slice(0, NOME_MAXIMO) || 'Novo projeto';
    this.trocarComCuidado(() => {
      const vazio = carregarProjeto({ cfg: {}, objs: [], seq: 1 }) as unknown as DadosDoProjeto;
      this.api.criar(n, vazio).subscribe({
        next: r => { this.geracao++; this.aplicarDoServidor(r); this.mensagemDoProjeto.set('Projeto novo criado.'); aoCriar?.(); },
        error: (e: ErroDaApi) => this.mensagemDoProjeto.set(e.mensagem),
      });
    });
  }

  /** Cria uma ideia (projeto só com o nome, sem peças) e abre; `aoCriar` roda depois. */
  criarIdeia(nome: string, aoCriar?: () => void): void {
    const n = nome.trim().slice(0, NOME_MAXIMO);
    if (!n) return;
    this.trocarComCuidado(() => this.api.criarIdeia(n).subscribe({
      next: r => { this.geracao++; this.aplicarDoServidor(r); this.mensagemDoProjeto.set('Ideia criada.'); aoCriar?.(); },
      error: (e: ErroDaApi) => this.mensagemDoProjeto.set(e.mensagem),
    }));
  }

  /**
   * Renomeia qualquer projeto da lista (tela de projetos). O aberto segue o salvamento normal; outro é lido do
   * servidor e gravado com o nome novo, numa versão nova.
   */
  renomearProjeto(id: string, nome: string): void {
    const n = nome.trim().slice(0, NOME_MAXIMO);
    if (!n) return;
    const trocar = (l: ProjetoResumo[]) => l.map(p => (p.id === id ? { ...p, nome: n } : p));
    if (id === this.vinculo?.id) {
      this.renomear(n);
      this.projetosDoServidor.update(trocar);
      return;
    }
    this.api.obter(id).pipe(switchMap(r => this.api.atualizar(id, n, r.dados, r.versao))).subscribe({
      next: r => { this.projetosDoServidor.update(l => l.map(p => (p.id === id ? { ...p, nome: r.nome, versao: r.versao, atualizadoEm: r.atualizadoEm } : p))); this.mensagemDoProjeto.set(`Projeto renomeado para "${r.nome}".`); },
      error: (e: ErroDaApi) => this.mensagemDoProjeto.set(e.mensagem),
    });
  }

  /** Projeto da lista que está sendo clonado: enquanto isso, os botões de clonar esperam. */
  readonly clonando = signal<string | null>(null);

  /**
   * Clona um projeto da lista: as peças, as medidas, os status e as cotações vão para um projeto novo, na versão 1, sem o
   * histórico e com o caderno vazio. O aberto é copiado como está na tela, mesmo com mudança ainda não salva, e continua aberto.
   */
  clonarProjeto(id: string): void {
    if (this.clonando()) return;
    this.clonando.set(id);
    const origem = id === this.vinculo?.id ? of({ nome: this.nomeDoProjeto(), dados: this.dadosParaOServidor() }) : this.api.obter(id);
    let nome = '';
    origem.pipe(switchMap(o => {
      nome = o.nome;
      return this.api.criar(nomeDoClone(o.nome, this.projetosDoServidor().map(p => p.nome)), o.dados);
    })).subscribe({
      next: r => {
        this.clonando.set(null);
        this.projetosDoServidor.update(l => [{ id: r.id, nome: r.nome, versao: r.versao, atualizadoEm: r.atualizadoEm }, ...l]);
        this.mensagemDoProjeto.set(`Projeto "${nome}" clonado como "${r.nome}".`);
      },
      error: (e: ErroDaApi) => { this.clonando.set(null); this.mensagemDoProjeto.set(`Não deu para clonar o projeto: ${e.mensagem}`); },
    });
  }

  /**
   * Exclui um projeto do servidor, depois de confirmar. Se for o projeto aberto, abre o mais recente
   * dos que sobraram ou, se não sobrar nenhum, cria um projeto novo.
   */
  excluirProjeto(id: string): void {
    const nome = this.projetosDoServidor().find(p => p.id === id)?.nome ?? 'este projeto';
    this.pedirConfirmacao({
      titulo: 'Excluir projeto',
      texto: `O projeto "${nome}" com todas as versões e o caderno serão apagados do servidor. Isso não pode ser desfeito. Excluir?`,
      rotuloConfirmar: 'Excluir projeto',
      aoConfirmar: () => {
        const eraOAberto = id === this.vinculo?.id;
        if (eraOAberto) this.cancelarTemporizadores();
        this.api.excluir(id).subscribe({
          next: () => {
            const restantes = this.projetosDoServidor().filter(p => p.id !== id);
            this.projetosDoServidor.set(restantes);
            if (!eraOAberto) { this.mensagemDoProjeto.set(`Projeto "${nome}" excluído.`); return; }
            const proximo = restantes[0];
            const abrir = proximo ? this.api.obter(proximo.id) : this.api.criar('Novo projeto', carregarProjeto({ cfg: {}, objs: [], seq: 1 }) as unknown as DadosDoProjeto);
            abrir.subscribe({
              next: r => { this.geracao++; this.aplicarDoServidor(r); this.mensagemDoProjeto.set(`Projeto "${nome}" excluído.`); },
              error: (e: ErroDaApi) => this.mensagemDoProjeto.set(e.mensagem),
            });
          },
          error: (e: ErroDaApi) => {
            if (eraOAberto && this.sujo) this.agendarSalvar();
            this.mensagemDoProjeto.set(e.mensagem);
          },
        });
      },
    });
  }

  /** Restaura uma versão antiga: o servidor grava uma versão nova com aqueles dados. */
  restaurarVersao(versaoId: string): void {
    const v = this.vinculo;
    if (!v) return;
    if (this.sujo || this.emVoo) { this.mensagemDoProjeto.set('Espere o salvamento terminar antes de restaurar uma versão.'); return; }
    this.api.restaurarVersao(v.id, versaoId, v.versao).subscribe({
      next: r => { this.geracao++; this.aplicarDoServidor(r); this.mensagemDoProjeto.set('Versão restaurada.'); },
      error: (e: ErroDaApi) => {
        if (e.codigo === 'conflito-de-versao') {
          this.sujo = true;
          this.aoFalharEnvio(e);
        } else this.mensagemDoProjeto.set(e.mensagem);
      },
    });
  }

  // ---------------------------------------------------------------- teclado

  /** Atalhos do protótipo: Esc, Delete e Backspace, Ctrl+Z, Ctrl+Y e Ctrl+Shift+Z. Devolve true se tratou a tecla. */
  aoTeclar(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'preventDefault'> & { altKey?: boolean }, alvoEditavel = false): boolean {
    if (e.key === 'Escape' && this.menu()) { this.fecharMenu(); return true; }
    // Com o menu aberto, as teclas são do menu (setas andam pelos itens, não pela peça).
    if (this.menu()) return false;
    if (e.key === 'Escape' && this.escolha()) { this.encerrarEscolha(); return true; }
    if (e.key === 'Escape' && this.ajudaDeAtalhos()) { this.ajudaDeAtalhos.set(false); return true; }
    if (e.key === 'Escape' && !alvoEditavel && this.selecionadaId()) { this.selecionar(null); return true; }
    if (!alvoEditavel && !e.ctrlKey && !e.metaKey && this.atalhoSemCtrl(e)) return true;
    if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !alvoEditavel && this.selecionadaId()) {
      e.preventDefault();
      this.excluirSelecionada();
      return true;
    }
    if (!(e.ctrlKey || e.metaKey) || alvoEditavel) return false;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); this.desfazer(); return true; }
    if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); this.refazer(); return true; }
    if (k === 'd' && this.selecionadaId()) { e.preventDefault(); this.acaoDoEditor(this.selecionadaId()!, 'dup'); return true; }
    return false;
  }

  /**
   * Atalhos sem Ctrl: setas movem a peça (Shift = 1 cm, Alt = 25 cm, senão 5 cm), Page Up e Page Down sobem e
   * descem, R gira, F leva a câmera até a peça e "?" abre a lista de atalhos.
   */
  private atalhoSemCtrl(e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'> & { altKey?: boolean }): boolean {
    if (e.key === '?') { e.preventDefault(); this.ajudaDeAtalhos.set(!this.ajudaDeAtalhos()); return true; }
    const id = this.selecionadaId(), o = id ? this.base().objs.find(x => x.id === id) : undefined;
    if (!o) return false;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'f') { this.selecionarEFocar(o.id); return true; }
    if (k === 'r') { if (!giravel(o)) return false; this.acaoDoEditor(o.id, 'rot'); return true; }
    const iso = o.type === 'isopor';
    const SETAS: Record<string, string> = {
      ArrowLeft: '-x', ArrowRight: '+x', ArrowUp: iso ? '+y' : '-z', ArrowDown: iso ? '-y' : '+z', PageUp: '+y', PageDown: '-y',
    };
    const m = SETAS[e.key];
    if (!m || !movivelPorPasso(o)) return false;
    e.preventDefault();
    // Setas seguidas (tecla segurada) viram um passo só no desfazer.
    this.acaoDoEditor(o.id, m, e.shiftKey ? 1 : e.altKey ? 25 : 5, `setas:${o.id}`);
    return true;
  }
}
