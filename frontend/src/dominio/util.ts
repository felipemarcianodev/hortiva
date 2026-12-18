/** Formatação numérica pt-BR, igual ao protótipo (os textos dos avisos e das compras dependem dela). */
export const fmt = (v: unknown, d = 1): string =>
  (+(v as number)).toLocaleString('pt-BR', { maximumFractionDigits: d });

export const lista = (a: string[]): string =>
  a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ou ' + a.at(-1);
