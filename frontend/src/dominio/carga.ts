import { example, TRACO_ANTIGO, TYPES } from './constantes';
import type { Cotacao, Projeto } from './tipos';

/**
 * Abre um JSON de projeto (do protótipo ou do Hortiva), aplicando as migrações do protótipo.
 * Nunca muta a entrada. Lança erro se `dados` não tiver a lista `objs`.
 */
export function carregarProjeto(dados: unknown): Projeto {
  if (!dados || typeof dados !== 'object' || !Array.isArray((dados as { objs?: unknown }).objs)) {
    throw new Error('Projeto inválido: o JSON precisa ter a lista "objs".');
  }
  const S: any = structuredClone(dados as object);
  S.cfg = { ...example().cfg, ...S.cfg };
  if (!S.quotes) {
    const c = S.cfg, pr: Record<string, any[]> = {};
    pr[`tabua|${c.th}x${c.tw}x${c.tt}`] = [c.tp, '', ''];
    pr[`caibro|${c.ch}x${c.cs}`] = [c.cp, '', ''];
    [20, 25, 32, 40, 50].forEach(d => pr['cano|' + d] = [c.pp, '', '']);
    pr['dobradica'] = [c.hp, '', ''];
    [1, 2, 3, 5].forEach(e => pr[`isopor|${e}|${c.ipw}x${c.iph}`] = [c.ipp, '', '']);
    S.quotes = { stores: ['Loja 1', 'Loja 2', 'Loja 3'], prices: pr, filter: '' } as Cotacao;
  }
  S.objs.forEach((o: any) => { if (!o.st) o.st = 1; if (o.type === 'bancada' && o.nprat === undefined) { o.nprat = o.prat ? 1 : 0; delete o.prat; } });
  S.objs = S.objs.filter((o: any) => !(o.type === 'isopor' && o.parede === 'frente'));
  S.objs.forEach((o: any) => {
    if (o.type === 'isopor' && o.parede === 'piso') o.parede = 'chao';
    if (o.type === 'jardim' && o.tipo === 'painel') o.tipo = 'ripasc';
    if (['caixa', 'bancada', 'estante'].includes(o.type) && o.dob === undefined) o.dob = (+o.hq || 0) > 0;
    if (o.type === 'jardim' && o.tipo !== 'pet' && !o.parede) {
      if (+o.rot === 90 && o.x <= 2) { o.parede = 'esq'; o.pos = o.z; }
      else if (+o.rot === 90) { o.parede = 'dir'; o.pos = o.z; }
      else { o.parede = 'fundo'; o.pos = o.x; }
      o.apoio = '';
    }
  });
  // Tanque salvo antes do campo de traço (Hortiva): continua no traço antigo, para o projeto não mudar sozinho.
  S.objs.forEach((o: any) => { if (o.type === 'tanque' && o.traco === undefined) o.traco = TRACO_ANTIGO; });
  S.objs.forEach((o: any) => {
    const d = (TYPES as Record<string, { d: Record<string, unknown> }>)[o.type]?.d;
    if (d) for (const k in d) if (o[k] === undefined) o[k] = (o.type === 'tambor' && k === 'vol') ? '' : d[k];
  });
  return S as Projeto;
}
