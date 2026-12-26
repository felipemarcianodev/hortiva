import type { ProximoPasso } from './caderno';

/** Projeto do simulador como o servidor guarda: `dados` é o JSON do protótipo (cfg, seq, objs, quotes, sel?). */
export interface DadosDoProjeto {
  cfg?: unknown;
  seq?: number;
  objs: unknown[];
  quotes?: unknown;
  sel?: string;
  [chave: string]: unknown;
}

export interface ProjetoResumo { id: string; nome: string; versao: number; atualizadoEm: string; situacao?: number; proximoPasso?: ProximoPasso }
export interface ProjetoDoServidor { id: string; nome: string; versao: number; dados: DadosDoProjeto; criadoEm: string; atualizadoEm: string }
export interface VersaoResumo { id: string; versao: number; criadoEm: string }
