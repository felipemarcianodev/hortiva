import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

/** Projeto do simulador como o servidor guarda: `dados` é o JSON do protótipo (cfg, seq, objs, quotes, sel?). */
export interface DadosDoProjeto {
  cfg?: unknown;
  seq?: number;
  objs: unknown[];
  quotes?: unknown;
  sel?: string;
  [chave: string]: unknown;
}

export interface ProjetoResumo { id: string; nome: string; versao: number; atualizadoEm: string }
export interface ProjetoDoServidor { id: string; nome: string; versao: number; dados: DadosDoProjeto; criadoEm: string; atualizadoEm: string }
export interface VersaoResumo { id: string; versao: number; criadoEm: string }

/** Códigos de erro do contrato, mais os dois que só existem no cliente. */
export type CodigoDeErro =
  | 'validacao' | 'nao-encontrado' | 'conflito-de-versao' | 'contrato-invalido'
  | 'corpo-muito-grande' | 'sem-conexao' | 'erro-do-servidor';

/** Erro da API já convertido: `codigo` e `mensagem` em português e, no conflito, a `versaoAtual` do servidor. */
export class ErroDaApi extends Error {
  constructor(readonly codigo: CodigoDeErro, mensagem: string, readonly versaoAtual?: number, readonly status = 0) {
    super(mensagem);
    this.name = 'ErroDaApi';
  }

  get mensagem(): string { return this.message; }

  /** Falha de rede ou do servidor: vale tentar de novo mais tarde. */
  get transitorio(): boolean { return this.codigo === 'sem-conexao' || this.codigo === 'erro-do-servidor'; }
}

const CODIGOS_DO_CONTRATO = ['validacao', 'nao-encontrado', 'conflito-de-versao', 'contrato-invalido', 'corpo-muito-grande'];

export function converterErro(e: unknown): ErroDaApi {
  if (e instanceof ErroDaApi) return e;
  if (!(e instanceof HttpErrorResponse)) return new ErroDaApi('sem-conexao', 'Sem conexão com o servidor.');
  if (e.status === 0) return new ErroDaApi('sem-conexao', 'Sem conexão com o servidor.');
  const corpo = e.error as { codigo?: string; mensagem?: string; versaoAtual?: number } | null;
  if (corpo && typeof corpo === 'object' && corpo.codigo && CODIGOS_DO_CONTRATO.includes(corpo.codigo)) {
    return new ErroDaApi(corpo.codigo as CodigoDeErro, corpo.mensagem ?? 'Não foi possível concluir a operação.', corpo.versaoAtual, e.status);
  }
  if (e.status === 413) return new ErroDaApi('corpo-muito-grande', 'O projeto é grande demais para o servidor (limite de 5 MB).', undefined, 413);
  return new ErroDaApi('erro-do-servidor', 'O servidor não conseguiu responder agora.', undefined, e.status);
}

/** Rotas de `/api/projetos` (contrato da Fase 5). */
@Injectable({ providedIn: 'root' })
export class ProjetosApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/projetos';

  listar(): Observable<ProjetoResumo[]> { return this.chamar(this.http.get<ProjetoResumo[]>(this.base)); }

  criar(nome: string, dados: DadosDoProjeto): Observable<ProjetoDoServidor> {
    return this.chamar(this.http.post<ProjetoDoServidor>(this.base, { nome, dados }));
  }

  obter(id: string): Observable<ProjetoDoServidor> { return this.chamar(this.http.get<ProjetoDoServidor>(`${this.base}/${id}`)); }

  atualizar(id: string, nome: string, dados: DadosDoProjeto, versao: number): Observable<ProjetoDoServidor> {
    return this.chamar(this.http.put<ProjetoDoServidor>(`${this.base}/${id}`, { nome, dados, versao }));
  }

  importar(dados: DadosDoProjeto, nome?: string): Observable<ProjetoDoServidor> {
    return this.chamar(this.http.post<ProjetoDoServidor>(`${this.base}/importar`, nome ? { nome, dados } : { dados }));
  }

  listarVersoes(id: string): Observable<VersaoResumo[]> {
    return this.chamar(this.http.get<VersaoResumo[]>(`${this.base}/${id}/versoes`));
  }

  restaurarVersao(id: string, versaoId: string, versaoAtual: number): Observable<ProjetoDoServidor> {
    return this.chamar(this.http.post<ProjetoDoServidor>(`${this.base}/${id}/versoes/${versaoId}/restaurar`, { versao: versaoAtual }));
  }

  private chamar<T>(o: Observable<T>): Observable<T> { return o.pipe(catchError(e => throwError(() => converterErro(e)))); }
}
