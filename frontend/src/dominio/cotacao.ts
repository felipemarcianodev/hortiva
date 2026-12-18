import type { Peca, Projeto } from './tipos';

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
  objs.forEach(o => { if ((o.type === 'bomba' && ids.has(o.em)) || (o.type === 'arco' && ids.has(o.host)) || (o.type === 'luz' && ids.has(o.sobre))) ids.add(o.id); });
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
