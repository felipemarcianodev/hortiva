import { ficaNaAgua } from './aquario';
import { calcular } from './calcular';
import { itensDeCompra } from './compras';
import { STATUS } from './constantes';
import type { ItemDeCompra, Peca, Projeto } from './tipos';

/** Peças que entram na cotação, conforme o modo escolhido (= qBase). */
export function pecasDaCotacao(projeto: Projeto): Peca[] {
  const q = projeto.quotes;
  if (q.mode === 'st1') return projeto.objs.filter(o => o.type !== 'cano' && +o.st === 1);
  if (q.mode === 'custom') return projeto.objs.filter(o => (q.ids || []).includes(o.id));
  return projeto.objs.filter(o => o.type !== 'cano');
}

/** Peças da cotação mais as que dependem delas: bomba, arco, luz, canos, chuveiros e timers (= subset). */
export function subconjuntoDaCotacao(projeto: Projeto): Peca[] {
  const q = projeto.quotes, objs = projeto.objs;
  if (q.mode !== 'st1' && q.mode !== 'custom') return objs;
  const ids = new Set(pecasDaCotacao(projeto).map(o => o.id));
  objs.forEach(o => { if (((o.type === 'bomba' || ficaNaAgua(o)) && ids.has(o.em)) || (o.type === 'arco' && ids.has(o.host)) || (o.type === 'luz' && ids.has(o.sobre))) ids.add(o.id); });
  objs.forEach(o => { if (o.type === 'cano' && (ids.has(o.de) || ids.has(o.para))) ids.add(o.id); });
  objs.forEach(o => { if (['chuveiro', 'timer'].includes(o.type) && ids.has(o.cano)) ids.add(o.id); });
  return objs.filter(o => ids.has(o.id));
}

/** Preços das três lojas para a chave; vazio ou não positivo vira null. */
export const priceOf = (projeto: Projeto, k: string): Array<number | null> =>
  (projeto.quotes.prices[k] || ['', '', '']).map(v => v === '' || v == null || !(+v > 0) ? null : +v);

/** Menor preço entre as lojas, ou null se nenhuma tem preço. */
export const best = (projeto: Projeto, k: string): number | null => {
  const p = priceOf(projeto, k).filter((v): v is number => v != null);
  return p.length ? Math.min(...p) : null;
};

/** Quantidade de lojas da cotação (sempre três, como no protótipo). */
export const NUMERO_DE_LOJAS = 3;

/** Preços do catálogo por chave do item: um valor por loja, na ordem das lojas (null = sem preço). */
export type PrecosPorChave = Record<string, ReadonlyArray<number | string | null | undefined>>;

const positivo = (v: unknown): number | null => v === '' || v == null || !(+(v as number) > 0) ? null : +(v as number);

/** Preço positivo ou null, igual ao priceOf do protótipo, a partir dos preços do catálogo. */
export const precosDoItem = (precos: PrecosPorChave, chave: string): Array<number | null> =>
  Array.from({ length: NUMERO_DE_LOJAS }, (_, j) => positivo(precos[chave]?.[j]));

export interface LinhaDaCotacao {
  item: ItemDeCompra;
  /** Preço unitário em cada loja (null = sem preço). */
  precos: Array<number | null>;
  /** Menor preço unitário entre as lojas, ou null. */
  melhor: number | null;
  /** Menor preço vezes a quantidade, ou null (a coluna "Melhor total"). */
  melhorTotal: number | null;
}

export interface ResumoDaCotacao {
  /** Título da aba conforme o modo ("Cotações: todas as peças" etc.). */
  titulo: string;
  linhas: LinhaDaCotacao[];
  /** Total de cada loja: soma de preço vezes quantidade dos itens que ela cotou. */
  totais: number[];
  /** Quantos itens cada loja cotou. */
  cotados: number[];
  totalDeItens: number;
  /** Total comprando cada item onde é mais barato. */
  melhorTotal: number;
  /** Índice da loja mais barata para comprar tudo junto (só entre as que têm todos os preços), ou null. */
  lojaMaisBarata: number | null;
  /** Quantas peças há em cada um dos 8 status (todas as peças do projeto). */
  porStatus: number[];
}

/** Título da aba conforme o modo e a quantidade de peças escolhidas (= #qhead do protótipo). */
function tituloDaCotacao(projeto: Projeto): string {
  const modo = projeto.quotes.mode;
  if (modo === 'st1') return 'Cotações: peças em cotação';
  if (modo === 'custom') { const n = pecasDaCotacao(projeto).length; return `Cotações: ${n} ${n === 1 ? 'peça escolhida' : 'peças escolhidas'}`; }
  return 'Cotações: todas as peças';
}

/**
 * Números da aba Cotações e status (= renderQuotes do protótipo): itens do subconjunto escolhido, melhor preço
 * de cada item, total e itens cotados por loja, melhor total, loja mais barata e contagem por status.
 * Os preços vêm do catálogo (`precos`); o `lojas` só diz quantas lojas existem (o nome fica com a tela).
 */
export function resumoDaCotacao(projeto: Projeto, precos: PrecosPorChave, _lojas: readonly string[] = []): ResumoDaCotacao {
  const itens = itensDeCompra(calcular(projeto, subconjuntoDaCotacao(projeto).map(o => o.id)));
  const totais = Array<number>(NUMERO_DE_LOJAS).fill(0), cotados = Array<number>(NUMERO_DE_LOJAS).fill(0);
  let melhorTotal = 0;
  const linhas = itens.map<LinhaDaCotacao>(item => {
    const p = precosDoItem(precos, item.key), validos = p.filter((v): v is number => v != null);
    const melhor = validos.length ? Math.min(...validos) : null;
    p.forEach((v, j) => { if (v != null) { totais[j] += v * item.qty; cotados[j]++; } });
    if (melhor != null) melhorTotal += melhor * item.qty;
    return { item, precos: p, melhor, melhorTotal: melhor != null ? melhor * item.qty : null };
  });
  const completas = [0, 1, 2].filter(j => itens.length > 0 && cotados[j] === itens.length).sort((a, b) => totais[a] - totais[b]);
  const porStatus = STATUS.map(() => 0);
  projeto.objs.forEach(o => { const i = (+o.st || 1) - 1; if (i >= 0 && i < porStatus.length) porStatus[i]++; });
  return { titulo: tituloDaCotacao(projeto), linhas, totais, cotados, totalDeItens: itens.length, melhorTotal, lojaMaisBarata: completas[0] ?? null, porStatus };
}

/** Quotes do formato do protótipo que o servidor aceita em `POST /api/precos/importar`. */
export interface QuotesParaImportar {
  stores: string[];
  prices: Record<string, Array<number | string>>;
}

const nomePadraoDaLoja = (j: number): string => `Loja ${j + 1}`;

/**
 * Monta o `quotes` do protótipo para exportar: nomes das lojas do catálogo e, para cada chave de item do projeto,
 * os três preços (`""` onde não há preço), para o protótipo abrir o JSON com os preços.
 */
export function precosParaExportar(chaves: readonly string[], lojas: readonly string[], precos: PrecosPorChave): QuotesParaImportar {
  const stores = Array.from({ length: NUMERO_DE_LOJAS }, (_, j) => (lojas[j] ?? '').trim() || nomePadraoDaLoja(j));
  const prices: Record<string, Array<number | string>> = {};
  chaves.forEach(k => { prices[k] = precosDoItem(precos, k).map(v => v ?? ''); });
  return { stores, prices };
}

/**
 * Lê o `quotes` de um JSON do protótipo (ou null se não há nada a importar). Nomes ausentes viram "Loja N";
 * preço que não é número positivo vira `""`; chave sem nenhum preço é descartada.
 */
export function quotesParaImportar(quotes: unknown): QuotesParaImportar | null {
  if (!quotes || typeof quotes !== 'object') return null;
  const q = quotes as { stores?: unknown; prices?: unknown };
  const nomes = Array.isArray(q.stores) ? q.stores : [];
  const stores = Array.from({ length: NUMERO_DE_LOJAS }, (_, j) => typeof nomes[j] === 'string' && nomes[j].trim() ? nomes[j].trim() : nomePadraoDaLoja(j));
  const prices: Record<string, Array<number | string>> = {};
  if (q.prices && typeof q.prices === 'object' && !Array.isArray(q.prices)) {
    for (const [chave, v] of Object.entries(q.prices as Record<string, unknown>)) {
      const arr = Array.isArray(v) ? v : [];
      const tres = Array.from({ length: NUMERO_DE_LOJAS }, (_, j) => positivo(arr[j]) ?? '');
      if (tres.some(x => x !== '')) prices[chave] = tres;
    }
  }
  return { stores, prices };
}
