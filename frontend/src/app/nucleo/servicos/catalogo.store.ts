import { Injectable, computed, inject, signal } from '@angular/core';
import { NUMERO_DE_LOJAS, type PrecosPorChave } from '../../../dominio';
import { ArmazenamentoLocal } from './armazenamento-local.service';
import { CatalogoApiService } from './catalogo-api.service';
import { type Loja, type PrecoDoItem } from '../modelos/catalogo';
import { ErroDaApi } from '../modelos/erro-da-api';

/** Espera depois da última digitação em uma célula (ou no nome de uma loja) antes de gravar no servidor. */
export const ESPERA_PARA_GRAVAR_MS = 800;
/** Intervalo entre as novas tentativas quando há preço guardado esperando a conexão. */
export const ESPERA_NOVA_TENTATIVA_MS = 10000;

const AVISO_SEM_CONEXAO = 'Sem conexão: os preços e as lojas mostrados são os últimos guardados neste aparelho.';

/** O item que o preço descreve: o catálogo guarda chave, nome e unidade da lista de compras. */
export interface ItemDoPreco { chave: string; nome: string; unidade: string }

interface Pendente { item: ItemDoPreco; loja: number; texto: string }

const chaveDaCelula = (chave: string, loja: number): string => `${chave}\u0000${loja}`;
const nomePadrao = (j: number): string => `Loja ${j + 1}`;
const numeroPositivo = (t: string): number | null => { const v = t.trim() === '' ? NaN : +t.replace(',', '.'); return v > 0 ? v : null; };

/**
 * Catálogo global de lojas e preços (compartilhado por todos os projetos): os preços e nomes vêm do servidor
 * e o que a pessoa digita vale na tela na hora e é gravado depois de 800 ms parados, célula por célula.
 * Se a gravação falha, o valor digitado continua na tela e o aviso oferece nova tentativa.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoStore {
  private readonly api = inject(CatalogoApiService);
  private readonly armazenamento = inject(ArmazenamentoLocal);

  readonly lojas = signal<Loja[]>([]);
  /** Preços vindos do servidor, por chave (índice = ordem da loja menos 1). */
  readonly precosDoServidor = signal<Record<string, Array<number | null>>>({});
  /** Texto digitado e ainda não confirmado pelo servidor, por célula. */
  private readonly digitados = signal<Record<string, Pendente>>(this.daFila());
  private readonly nomesDigitados = signal<Record<number, string>>({});
  readonly carregado = signal(false);
  readonly carregando = signal(false);
  /** Aviso de falha ao ler ou gravar (vazio quando está tudo certo). */
  readonly aviso = signal('');
  /** Sobe quando algo muda o catálogo por fora (importação de projeto): quem mostra os preços lê de novo. */
  readonly revisao = signal(0);

  private readonly temporizadores = new Map<string, ReturnType<typeof setTimeout>>();
  private geracao = 0;
  private ultimasChaves: readonly string[] = [];
  private temporizadorDeNovaTentativa: ReturnType<typeof setTimeout> | null = null;
  /** Os preços e as lojas na tela vieram da cópia guardada no aparelho, porque o servidor não respondeu. */
  readonly daCopiaLocal = signal(false);

  constructor() {
    // Quando a conexão volta, lê o catálogo de novo; ao chegarem as lojas, o que ficou na fila sobe.
    globalThis.addEventListener?.('online', () => { if (this.daCopiaLocal() || this.temPendencia()) this.carregar(this.ultimasChaves); });
  }

  /** Nomes das três lojas na tela: o que está sendo digitado, senão o do servidor, senão "Loja N". */
  readonly nomes = computed(() => {
    const dig = this.nomesDigitados(), lojas = this.lojas();
    return Array.from({ length: NUMERO_DE_LOJAS }, (_, j) => dig[j] ?? lojas.find(l => l.ordem === j + 1)?.nome ?? nomePadrao(j));
  });

  /** Preços valendo na tela: os do servidor com o que está sendo digitado por cima. */
  readonly precos = computed<PrecosPorChave>(() => {
    const r: Record<string, Array<number | null>> = {};
    for (const [k, v] of Object.entries(this.precosDoServidor())) r[k] = [...v];
    for (const p of Object.values(this.digitados())) {
      const a = (r[p.item.chave] ??= Array<number | null>(NUMERO_DE_LOJAS).fill(null));
      a[p.loja] = numeroPositivo(p.texto);
    }
    return r;
  });

  readonly temPendencia = computed(() => Object.keys(this.digitados()).length > 0 || Object.keys(this.nomesDigitados()).length > 0);

  /** Texto do campo de preço: o digitado ou, se não há, o valor do servidor. */
  textoDoPreco(chave: string, loja: number): string {
    const d = this.digitados()[chaveDaCelula(chave, loja)];
    if (d) return d.texto;
    const v = this.precosDoServidor()[chave]?.[loja];
    return v == null ? '' : String(v);
  }

  /** Texto do campo do nome da loja (o digitado ou o do servidor; o padrão aparece como "Loja N"). */
  textoDoNome(loja: number): string { return this.nomes()[loja]; }

  /** Pede ao servidor as lojas e os preços das chaves (a tela chama ao abrir a aba e quando as chaves mudam). */
  carregar(chaves: readonly string[]): void {
    const g = ++this.geracao;
    this.ultimasChaves = chaves;
    this.carregando.set(true);
    this.api.listarLojas().subscribe({
      next: lojas => {
        if (g !== this.geracao) return;
        this.lojas.set([...lojas].sort((a, b) => a.ordem - b.ordem));
        this.guardarCopia();
        if (this.temPendencia()) this.tentarDeNovo();
      },
      error: e => { if (g === this.geracao && !this.usarCopiaLocal(e)) this.falhar('Não foi possível ler as lojas do servidor.', e); },
    });
    if (!chaves.length) { this.carregando.set(false); this.carregado.set(true); return; }
    this.api.consultarPrecos([...chaves]).subscribe({
      next: lista => {
        if (g !== this.geracao) return;
        const novo: Record<string, Array<number | null>> = { ...this.precosDoServidor() };
        lista.forEach(p => { novo[p.chave] = this.tres(p); });
        this.precosDoServidor.set(novo);
        this.carregando.set(false);
        this.carregado.set(true);
        this.daCopiaLocal.set(false);
        this.guardarCopia();
        if (this.aviso().startsWith('Não foi possível ler') || (this.aviso() === AVISO_SEM_CONEXAO)) this.aviso.set('');
      },
      error: e => { if (g === this.geracao) { this.carregando.set(false); if (!this.usarCopiaLocal(e)) this.falhar('Não foi possível ler os preços do servidor. Os valores aparecem vazios até a conexão voltar.', e); } },
    });
  }

  /** Alguma coisa mudou o catálogo por fora (ex.: o servidor importou preços de um projeto): quem mostra os preços relê. */
  invalidar(): void { this.revisao.update(n => n + 1); }

  /** Handler `input` de uma célula de preço: vale na tela já e grava depois de 800 ms sem digitar. */
  digitarPreco(item: ItemDoPreco, loja: number, texto: string): void {
    const k = chaveDaCelula(item.chave, loja);
    this.digitados.update(d => ({ ...d, [k]: { item, loja, texto } }));
    this.agendar(k, () => this.gravarPreco(k));
  }

  /** Handler `input` do nome de uma loja (vazio volta ao nome padrão). */
  digitarNome(loja: number, texto: string): void {
    this.nomesDigitados.update(d => ({ ...d, [loja]: texto }));
    this.agendar(`loja${loja}`, () => this.gravarNome(loja));
  }

  /** Nova tentativa do que ficou sem gravar (botão do aviso). */
  tentarDeNovo(): void {
    this.aviso.set('');
    Object.keys(this.digitados()).forEach(k => this.gravarPreco(k));
    Object.keys(this.nomesDigitados()).forEach(j => this.gravarNome(+j));
  }

  private agendar(k: string, acao: () => void): void {
    const antigo = this.temporizadores.get(k);
    if (antigo) clearTimeout(antigo);
    this.temporizadores.set(k, setTimeout(() => { this.temporizadores.delete(k); acao(); }, ESPERA_PARA_GRAVAR_MS));
  }

  private gravarPreco(k: string): void {
    const p = this.digitados()[k], loja = p && this.lojas().find(l => l.ordem === p.loja + 1);
    if (!p) return;
    if (!loja) { this.falhar('As lojas ainda não vieram do servidor; o preço continua na tela.', new ErroDaApi('sem-conexao', '')); return; }
    this.api.gravarPreco({ chave: p.item.chave, nome: p.item.nome, unidade: p.item.unidade, lojaId: loja.id, valor: numeroPositivo(p.texto) }).subscribe({
      next: r => {
        const atual = this.digitados()[k];
        // se a pessoa digitou outra coisa no meio do envio, o texto novo segue pendente (e já tem o próprio temporizador)
        if (atual && atual.texto === p.texto) this.digitados.update(d => { const { [k]: _, ...resto } = d; return resto; });
        this.armazenamento.removerDaFila(k, p.texto);
        this.precosDoServidor.update(d => ({ ...d, [r.chave]: this.tres(r) }));
        this.guardarCopia();
        if (this.aviso().startsWith('Não foi possível gravar') || (!this.temPendencia() && this.aviso().startsWith('Sem conexão: o preço'))) this.aviso.set('');
      },
      error: e => {
        if (e instanceof ErroDaApi && e.transitorio) {
          // Sem rede: o último valor digitado da célula vai para a fila do aparelho e sobe quando a conexão voltar.
          this.armazenamento.enfileirarPreco({ celula: k, item: p.item, loja: p.loja, texto: p.texto });
          this.aviso.set(`Sem conexão: o preço de ${p.item.nome} ficou guardado neste aparelho e sobe quando a conexão voltar.`);
          this.agendarNovaTentativa();
        } else this.falhar(`Não foi possível gravar o preço de ${p.item.nome}. O valor continua na tela.`, e);
      },
    });
  }

  private gravarNome(j: number): void {
    const texto = this.nomesDigitados()[j], loja = this.lojas().find(l => l.ordem === j + 1);
    if (texto === undefined) return;
    if (!loja) { this.falhar('As lojas ainda não vieram do servidor; o nome continua na tela.', new ErroDaApi('sem-conexao', '')); return; }
    const nome = texto.trim().slice(0, 60) || nomePadrao(j);
    this.api.renomearLoja(loja.id, nome).subscribe({
      next: r => {
        if (this.nomesDigitados()[j] === texto) this.nomesDigitados.update(d => { const { [j]: _, ...resto } = d; return resto; });
        this.lojas.update(ls => ls.map(l => l.id === r.id ? r : l));
        if (this.aviso().startsWith('Não foi possível gravar')) this.aviso.set('');
      },
      error: e => this.falhar(`Não foi possível gravar o nome da loja ${j + 1}. O nome continua na tela.`, e),
    });
  }

  private daFila(): Record<string, Pendente> {
    return Object.fromEntries(this.armazenamento.fila().map(f => [f.celula, { item: f.item, loja: f.loja, texto: f.texto }]));
  }

  /** Guarda no aparelho as lojas e os últimos preços lidos, para a aba abrir sem rede. */
  private guardarCopia(): void {
    if (!this.lojas().length && !Object.keys(this.precosDoServidor()).length) return;
    this.armazenamento.gravarCatalogo({ lojas: this.lojas(), precos: this.precosDoServidor() });
  }

  /** Sem resposta do servidor: mostra o que o aparelho guardou. Devolve false se não deu (erro de outro tipo ou nada guardado). */
  private usarCopiaLocal(e: unknown): boolean {
    const copia = this.armazenamento.catalogo();
    if (!copia || !(e instanceof ErroDaApi && e.transitorio)) return false;
    if (!this.lojas().length) this.lojas.set(copia.lojas);
    this.precosDoServidor.update(d => ({ ...copia.precos, ...d }));
    this.carregando.set(false);
    this.carregado.set(true);
    this.daCopiaLocal.set(true);
    if (!this.aviso().startsWith('Sem conexão: o preço')) this.aviso.set(AVISO_SEM_CONEXAO);
    this.agendarNovaTentativa();
    return true;
  }

  private agendarNovaTentativa(): void {
    if (this.temporizadorDeNovaTentativa) clearTimeout(this.temporizadorDeNovaTentativa);
    this.temporizadorDeNovaTentativa = setTimeout(() => {
      this.temporizadorDeNovaTentativa = null;
      if (this.daCopiaLocal() || this.temPendencia()) this.carregar(this.ultimasChaves);
    }, ESPERA_NOVA_TENTATIVA_MS);
  }

  private falhar(texto: string, e: unknown): void {
    this.aviso.set(e instanceof ErroDaApi && !e.transitorio && e.mensagem ? `${texto} ${e.mensagem}` : texto);
  }

  private tres(p: PrecoDoItem): Array<number | null> {
    return Array.from({ length: NUMERO_DE_LOJAS }, (_, j) => p.valores?.[j] ?? null);
  }
}
