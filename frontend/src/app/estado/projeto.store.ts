import { Injectable, computed, signal } from '@angular/core';
import {
  acaoDoEditor, adicionarPeloBotao, alterarCampo, alterarConfig, alterarStatus, alterarTamanho, aplicarPatch, calcular, carregarProjeto,
  elegiveisDaEscolha, escolherPonta, escolherModoDaCotacao, example, executarAcaoDaSuperficie, executarAcaoDoMenuDaPeca, isoporNasTresParedes,
  kitDeAquaponia, mudaOComodo, placasNasParedes, textoDaEscolha, type Projeto, type ResultadoEdicao, type SuperficieTocada,
} from '../../dominio';
import type { EventoCena, ModoEscolha, OpcoesDaCena } from '../cena/eventos';

/** Chave do localStorage (a persistência no servidor só chega na Fase 5). */
export const CHAVE_DO_PROJETO = 'hortiva-projeto';
const LIMITE_DE_PASSOS = 150;
const JANELA_DE_AGRUPAMENTO_MS = 500;

export type AbaDoPainel = 'pecas' | 'comodo' | 'mat';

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

/**
 * Estado do simulador: o projeto, a seleção, o desfazer e o refazer (por instantâneos) e a persistência.
 * A cena 3D é só uma projeção deste estado (ADR-004).
 */
@Injectable({ providedIn: 'root' })
export class ProjetoStore {
  readonly projeto = signal<Projeto>(this.carregarInicial());
  readonly selecionadaId = signal<string | null>(null);
  readonly resultado = computed(() => calcular(this.projeto()));
  readonly avisos = computed(() => this.resultado().avisos);
  /** Projeto com as posições resolvidas (o `S` do protótipo depois de cada compute). */
  readonly normalizado = computed(() => this.resultado().projeto);

  readonly opcoes = signal<OpcoesDaCena>({ guias: true, soEmCotacao: false });
  readonly enquadrar = signal(0);
  readonly aba = signal<AbaDoPainel>('pecas');
  readonly mensagem = signal('');
  readonly menu = signal<MenuAberto | null>(null);
  readonly escolha = signal<{ pecaId: string; campo: 'de' | 'para'; texto: string } | null>(null);
  readonly confirmacao = signal<Confirmacao | null>(null);
  readonly mensagemDoProjeto = signal('');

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
  readonly json = computed(() => fotografar(this.normalizado()));

  private passados: string[] = [];
  private futuros: string[] = [];
  private ultimaChave: string | null = null;
  private ultimoInstante = 0;
  private abertoEm = 0;

  constructor() {
    const p = this.projeto();
    const salvo = (p as { sel?: string }).sel;
    this.selecionadaId.set(salvo && p.objs.some(o => o.id === salvo) ? salvo : p.objs[0]?.id ?? null);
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
      const texto = globalThis.localStorage?.getItem(CHAVE_DO_PROJETO);
      if (texto) {
        const d = JSON.parse(texto);
        if (d && Array.isArray(d.objs)) return carregarProjeto(d);
      }
    } catch { /* projeto salvo ilegível: começa do exemplo */ }
    return carregarProjeto(example());
  }

  private salvar(): void {
    try {
      globalThis.localStorage?.setItem(CHAVE_DO_PROJETO, JSON.stringify({ ...this.projeto(), sel: this.selecionadaId() ?? undefined }));
    } catch { /* sem espaço ou sem permissão: o projeto continua na memória */ }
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
    if (r.aviso) { this.mensagem.set(r.aviso); return; }
    if (!r.confirmar) this.registrar(r.projeto, chave);
    if (r.escolha) this.iniciarEscolha(r.escolha.pecaId, r.escolha.campo);
  }

  selecionar(id: string | null): void {
    this.selecionadaId.set(id);
    this.salvar();
  }

  adicionar(botao: string): void { this.aplicar(adicionarPeloBotao(this.base(), botao)); }

  /** Handler `input` do editor: um passo por campo, agrupando a digitação seguida. */
  alterarCampo(pecaId: string, campo: string, valor: string | boolean, tipo: 'number' | 'checkbox' | 'texto'): void {
    this.registrar(alterarCampo(this.base(), pecaId, campo, valor, tipo), `campo:${pecaId}:${campo}`);
  }

  alterarTamanho(pecaId: string, indice: string): void { this.registrar(alterarTamanho(this.base(), pecaId, indice)); }

  alterarStatus(pecaId: string, status: string): void { this.registrar(alterarStatus(this.base(), pecaId, status)); }

  alterarConfig(chave: string, texto: string): void {
    this.registrar(alterarConfig(this.base(), chave, texto), `cfg:${chave}`);
    if (mudaOComodo(chave)) this.enquadrar.update(n => n + 1);
  }

  acaoDoEditor(pecaId: string, m: string): void { this.aplicar(acaoDoEditor(this.base(), pecaId, m)); }

  excluirSelecionada(): void {
    const id = this.selecionadaId();
    if (id) this.acaoDoEditor(id, 'del');
  }

  kit(): void { this.registrar(kitDeAquaponia(this.base(), this.selecionadaId())); }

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

  escolherModoDaCotacao(modo: 'all' | 'st1' | 'none'): void { this.registrar(escolherModoDaCotacao(this.base(), modo)); }

  alternarOpcao(chave: keyof OpcoesDaCena): void { this.opcoes.update(o => ({ ...o, [chave]: !o[chave] })); }

  pedirEnquadrar(): void { this.enquadrar.update(n => n + 1); }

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
    switch (ev.tipo) {
      case 'selecionar': this.selecionar(ev.pecaId); break;
      case 'alterar': this.registrar(aplicarPatch(this.base(), ev.pecaId, ev.patch)); break;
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
      this.enquadrar.update(n => n + 1);
      this.mensagemDoProjeto.set('Projeto carregado.');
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
    this.enquadrar.update(n => n + 1);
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

  // ---------------------------------------------------------------- teclado

  /** Atalhos do protótipo: Esc, Delete e Backspace, Ctrl+Z, Ctrl+Y e Ctrl+Shift+Z. Devolve true se tratou a tecla. */
  aoTeclar(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'preventDefault'>, alvoEditavel = false): boolean {
    if (e.key === 'Escape' && this.menu()) { this.fecharMenu(); return true; }
    if (e.key === 'Escape' && this.escolha()) { this.encerrarEscolha(); return true; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !alvoEditavel && this.selecionadaId()) {
      e.preventDefault();
      this.excluirSelecionada();
      return true;
    }
    if (!(e.ctrlKey || e.metaKey) || alvoEditavel) return false;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); this.desfazer(); return true; }
    if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); this.refazer(); return true; }
    return false;
  }
}
