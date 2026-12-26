import { Injectable } from '@angular/core';
import type { CadernoDoProjeto } from '../modelos/caderno';
import type { Loja } from '../modelos/catalogo';

/** Chaves antigas do localStorage: só lidas na migração (e usadas como reserva quando o navegador não tem IndexedDB). */
export const CHAVE_DO_PROJETO = 'hortiva-projeto';
export const CHAVE_DO_SERVIDOR = 'hortiva-projeto-servidor';

const NOME_DO_BANCO = 'hortiva-local';
const VERSAO_DO_BANCO = 1;
const DADOS = 'dados';
const FILA = 'fila';

/** Vínculo da cópia local com o projeto do servidor: id, versão, nome e se há mudança ainda não enviada. */
export interface VinculoLocal { id: string; versao: number; nome?: string; pendente?: boolean }

/** Cópia do catálogo para a aba de cotações abrir sem rede: as lojas e os últimos preços lidos, por chave. */
export interface CatalogoLocal { lojas: Loja[]; precos: Record<string, Array<number | null>> }

/** Edição de preço feita sem rede: a célula (item e loja) e o último texto digitado nela. */
export interface PrecoNaFila { celula: string; item: { chave: string; nome: string; unidade: string }; loja: number; texto: string }

type ChaveDeDados = 'projeto' | 'vinculo' | 'catalogo' | 'cadernos';

/** Quantos cadernos, dos últimos abertos, ficam guardados para ler sem internet. */
const CADERNOS_GUARDADOS = 30;

const pedido = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });

const abrirBanco = (nome: string): Promise<IDBDatabase> => new Promise((ok, erro) => {
  const r = indexedDB.open(nome, VERSAO_DO_BANCO);
  r.onupgradeneeded = () => {
    r.result.createObjectStore(DADOS);
    r.result.createObjectStore(FILA, { keyPath: 'celula' });
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => erro(r.error);
  r.onblocked = () => erro(new Error('banco bloqueado'));
});

/** Abre o banco de antes do login, que era um só. Nulo se ele não existe: abrir não pode criar um vazio. */
const abrirBancoAntigo = (): Promise<IDBDatabase | null> => new Promise(ok => {
  const r = indexedDB.open(NOME_DO_BANCO);
  r.onupgradeneeded = () => r.transaction?.abort();
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ok(null);
});

const lerTudo = async (loja: IDBObjectStore): Promise<Array<[IDBValidKey, unknown]>> => {
  const [chaves, valores] = await Promise.all([pedido(loja.getAllKeys()), pedido(loja.getAll())]);
  return chaves.map((c, i) => [c, valores[i]]);
};

const lerJson = (chave: string): unknown => {
  try { const t = globalThis.localStorage?.getItem(chave); return t ? JSON.parse(t) : null; } catch { return null; }
};

/**
 * Cópia local do que o aparelho precisa para trabalhar sem internet: o projeto, o vínculo com o servidor,
 * o catálogo de preços e a fila de preços digitados sem rede. Guarda tudo no IndexedDB.
 *
 * A leitura é feita uma vez, em `abrir()` (antes de o app subir); depois disso as leituras são síncronas, a partir da memória,
 * e as gravações vão para o banco em segundo plano, juntando as que chegam em sequência. Quando o navegador não tem
 * IndexedDB, o projeto e o vínculo continuam nas chaves antigas do localStorage.
 */
@Injectable({ providedIn: 'root' })
export class ArmazenamentoLocal {
  private usaBanco = typeof indexedDB !== 'undefined';
  private banco: IDBDatabase | null = null;
  private abertura: Promise<void> | null = null;
  /** Separa por usuário também as chaves do localStorage, usadas quando não há IndexedDB. */
  private sufixo = '';

  private projetoLocal: unknown = null;
  private vinculoLocal: VinculoLocal | null = null;
  private catalogoLocal: CatalogoLocal | null = null;
  /** Do aberto há mais tempo para o mais recente. */
  private cadernosLocais: CadernoDoProjeto[] = [];
  private readonly filaLocal = new Map<string, PrecoNaFila>();

  private readonly dadosPendentes = new Map<ChaveDeDados, unknown>();
  private readonly filaPendente = new Map<string, PrecoNaFila | null>();
  private descarregando: Promise<void> | null = null;

  constructor() {
    if (!this.usaBanco) this.lerDoLocalStorage();
  }

  /**
   * Lê o banco do usuário (e migra o que ainda está no localStorage na primeira abertura). Cada usuário tem o seu, para um não
   * ver nem enviar o que é do outro. Pode ser chamada mais de uma vez: vale o usuário da primeira.
   */
  abrir(usuario?: string): Promise<void> { return this.abertura ??= this.fazerAbertura(usuario); }

  /** Quem entra primeiro leva a cópia de antes do login: até ali o Hortiva tinha uma pessoa só. O antigo é esvaziado só depois de copiado, e não apagado: apagar esperaria outra aba que ainda o tivesse aberto. */
  private async adotarBancoAntigo(banco: IDBDatabase): Promise<void> {
    const leitura = banco.transaction([DADOS, FILA], 'readonly');
    const [dados, fila] = await Promise.all([pedido(leitura.objectStore(DADOS).count()), pedido(leitura.objectStore(FILA).count())]);
    if (dados + fila > 0) return;
    const antigo = await abrirBancoAntigo();
    if (!antigo) return;
    const origem = antigo.transaction([DADOS, FILA], 'readonly');
    const [dadosAntigos, filaAntiga] = await Promise.all([lerTudo(origem.objectStore(DADOS)), lerTudo(origem.objectStore(FILA))]);
    const tx = banco.transaction([DADOS, FILA], 'readwrite');
    dadosAntigos.forEach(([k, v]) => tx.objectStore(DADOS).put(v, k));
    filaAntiga.forEach(([, v]) => tx.objectStore(FILA).put(v));
    await new Promise<void>((ok, erro) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => erro(tx.error); });
    const limpeza = antigo.transaction([DADOS, FILA], 'readwrite');
    limpeza.objectStore(DADOS).clear();
    limpeza.objectStore(FILA).clear();
    antigo.close();
  }

  private async fazerAbertura(usuario?: string): Promise<void> {
    if (usuario) this.sufixo = `-${usuario}`;
    if (!this.usaBanco) { this.lerDoLocalStorage(); return; }
    try {
      this.banco = await abrirBanco(usuario ? `${NOME_DO_BANCO}-${usuario}` : NOME_DO_BANCO);
      if (usuario) await this.adotarBancoAntigo(this.banco);
      const tx = this.banco.transaction([DADOS, FILA], 'readonly');
      const [projeto, vinculo, catalogo, cadernos, fila] = await Promise.all([
        pedido(tx.objectStore(DADOS).get('projeto')), pedido(tx.objectStore(DADOS).get('vinculo')),
        pedido(tx.objectStore(DADOS).get('catalogo')), pedido(tx.objectStore(DADOS).get('cadernos')),
        pedido(tx.objectStore(FILA).getAll()),
      ]);
      this.projetoLocal = projeto ?? null;
      this.vinculoLocal = (vinculo as VinculoLocal | undefined) ?? null;
      this.catalogoLocal = (catalogo as CatalogoLocal | undefined) ?? null;
      this.cadernosLocais = Array.isArray(cadernos) ? cadernos as CadernoDoProjeto[] : [];
      (fila as PrecoNaFila[]).forEach(p => this.filaLocal.set(p.celula, p));
      await this.migrarDoLocalStorage();
    } catch {
      // IndexedDB indisponível (modo privativo de alguns navegadores, por exemplo): volta às chaves antigas.
      this.usaBanco = false;
      this.banco = null;
      this.lerDoLocalStorage();
    }
  }

  /** O que já estava no localStorage (versão anterior do app) sobe para o banco; as chaves antigas só saem depois de gravadas. */
  private async migrarDoLocalStorage(): Promise<void> {
    const antigoProjeto = lerJson(CHAVE_DO_PROJETO), antigoVinculo = lerJson(CHAVE_DO_SERVIDOR) as VinculoLocal | null;
    if (antigoProjeto == null && antigoVinculo == null) return;
    if (this.projetoLocal == null && antigoProjeto != null) this.gravarProjeto(antigoProjeto);
    if (this.vinculoLocal == null && antigoVinculo && typeof antigoVinculo.id === 'string') this.gravarVinculo(antigoVinculo);
    await this.descarregar();
    try {
      globalThis.localStorage?.removeItem(CHAVE_DO_PROJETO);
      globalThis.localStorage?.removeItem(CHAVE_DO_SERVIDOR);
    } catch { /* sem permissão: as chaves antigas ficam, o banco passa na frente */ }
  }

  /** Como no banco: quem entra primeiro leva a cópia de antes do login. */
  private adotarChavesAntigas(): void {
    try {
      const ls = globalThis.localStorage, chaves = [CHAVE_DO_PROJETO, CHAVE_DO_SERVIDOR];
      if (chaves.some(c => ls.getItem(c + this.sufixo) != null)) return;
      for (const c of chaves) {
        const antigo = ls.getItem(c);
        if (antigo != null) { ls.setItem(c + this.sufixo, antigo); ls.removeItem(c); }
      }
    } catch { /* sem espaço ou sem permissão: as chaves antigas ficam como estão */ }
  }

  private lerDoLocalStorage(): void {
    if (this.sufixo) this.adotarChavesAntigas();
    this.projetoLocal = lerJson(CHAVE_DO_PROJETO + this.sufixo);
    const v = lerJson(CHAVE_DO_SERVIDOR + this.sufixo) as VinculoLocal | null;
    this.vinculoLocal = v && typeof v.id === 'string' ? v : null;
  }

  // ---------------------------------------------------------------- projeto e vínculo

  projeto(): unknown { return this.projetoLocal; }

  gravarProjeto(dados: unknown): void {
    this.projetoLocal = dados;
    this.gravarDado('projeto', dados);
  }

  vinculo(): VinculoLocal | null { return this.vinculoLocal; }

  gravarVinculo(v: VinculoLocal | null): void {
    this.vinculoLocal = v;
    this.gravarDado('vinculo', v);
  }

  // ---------------------------------------------------------------- catálogo e fila de preços

  catalogo(): CatalogoLocal | null { return this.catalogoLocal; }

  gravarCatalogo(c: CatalogoLocal): void {
    this.catalogoLocal = c;
    this.gravarDado('catalogo', c);
  }

  caderno(projetoId: string): CadernoDoProjeto | null { return this.cadernosLocais.find(c => c.projetoId === projetoId) ?? null; }

  gravarCaderno(c: CadernoDoProjeto): void {
    this.cadernosLocais = [...this.cadernosLocais.filter(x => x.projetoId !== c.projetoId), c].slice(-CADERNOS_GUARDADOS);
    this.gravarDado('cadernos', this.cadernosLocais);
  }

  /** Preços digitados que o servidor ainda não recebeu (a última digitação de cada célula). */
  fila(): PrecoNaFila[] { return [...this.filaLocal.values()]; }

  /** Põe o preço na fila; se a célula já está nela, o valor novo substitui o antigo (o último digitado vence). */
  enfileirarPreco(p: PrecoNaFila): void {
    this.filaLocal.set(p.celula, p);
    this.filaPendente.set(p.celula, p);
    this.agendarDescarga();
  }

  /** Tira a célula da fila, mas só se o texto ainda for o que foi enviado (digitação nova no meio do envio continua na fila). */
  removerDaFila(celula: string, textoEnviado?: string): void {
    const atual = this.filaLocal.get(celula);
    if (!atual || (textoEnviado !== undefined && atual.texto !== textoEnviado)) return;
    this.filaLocal.delete(celula);
    this.filaPendente.set(celula, null);
    this.agendarDescarga();
  }

  // ---------------------------------------------------------------- gravação

  private gravarDado(chave: ChaveDeDados, valor: unknown): void {
    if (!this.usaBanco) { this.gravarNoLocalStorage(chave, valor); return; }
    this.dadosPendentes.set(chave, valor);
    this.agendarDescarga();
  }

  private gravarNoLocalStorage(chave: ChaveDeDados, valor: unknown): void {
    const base = chave === 'projeto' ? CHAVE_DO_PROJETO : chave === 'vinculo' ? CHAVE_DO_SERVIDOR : null;
    if (!base) return; // catálogo, cadernos e fila só existem na memória sem IndexedDB
    const nome = base + this.sufixo;
    try {
      if (valor == null) globalThis.localStorage?.removeItem(nome);
      else globalThis.localStorage?.setItem(nome, JSON.stringify(valor));
    } catch { /* sem espaço ou sem permissão: o dado continua na memória */ }
  }

  private agendarDescarga(): void {
    if (!this.usaBanco || !this.banco) return;
    void this.descarregar();
  }

  /** Grava no banco tudo que está pendente, numa transação só; o que chegar durante a gravação entra na volta seguinte. */
  descarregar(): Promise<void> {
    if (this.descarregando) return this.descarregando;
    this.descarregando = (async () => {
      await Promise.resolve(); // deixa as gravações do mesmo instante se juntarem
      try {
        while (this.banco && (this.dadosPendentes.size || this.filaPendente.size)) {
          const dados = [...this.dadosPendentes], fila = [...this.filaPendente];
          this.dadosPendentes.clear();
          this.filaPendente.clear();
          const tx = this.banco.transaction([DADOS, FILA], 'readwrite');
          for (const [k, v] of dados) { if (v == null) tx.objectStore(DADOS).delete(k); else tx.objectStore(DADOS).put(v, k); }
          for (const [c, p] of fila) { if (p) tx.objectStore(FILA).put(p); else tx.objectStore(FILA).delete(c); }
          await new Promise<void>((ok, erro) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => erro(tx.error); });
        }
      } catch { /* disco cheio ou banco fechado: os dados seguem na memória e a próxima gravação tenta de novo */ }
      finally { this.descarregando = null; }
    })();
    return this.descarregando;
  }
}
