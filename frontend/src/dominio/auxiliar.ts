import { carregarProjeto } from './carga';
import { TYPES } from './constantes';
import type { Projeto, TipoPeca } from './tipos';

/** Monta uma peça com os padrões do tipo (ajuda dos testes do domínio). */
export const peca = (id: string, type: TipoPeca, extra: Record<string, unknown> = {}): Record<string, unknown> =>
  ({ id, type, st: 1, rot: 0, x: 0, y: 0, z: 0, ...TYPES[type].d, ...extra });

/** Projeto carregado com o cômodo padrão (300 x 200 x 260 cm) e as peças dadas. */
export const projetoCom = (...pecas: Array<Record<string, unknown>>): Projeto =>
  carregarProjeto({ cfg: {}, seq: 100, objs: pecas });
