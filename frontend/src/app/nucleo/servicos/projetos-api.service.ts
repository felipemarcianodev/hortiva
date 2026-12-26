import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { DadosDoProjeto, ProjetoDoServidor, ProjetoResumo, VersaoResumo } from '../modelos/projeto';
import { converterErro } from '../modelos/erro-da-api';

/** Rotas de `/api/projetos` (contrato da Fase 5). */
@Injectable({ providedIn: 'root' })
export class ProjetosApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/projetos';

  listar(): Observable<ProjetoResumo[]> { return this.chamar(this.http.get<ProjetoResumo[]>(this.base)); }

  criar(nome: string, dados: DadosDoProjeto): Observable<ProjetoDoServidor> {
    return this.chamar(this.http.post<ProjetoDoServidor>(this.base, { nome, dados }));
  }

  /** Projeto só com o nome, sem montagem, na situação "ideia". */
  criarIdeia(nome: string): Observable<ProjetoDoServidor> { return this.chamar(this.http.post<ProjetoDoServidor>(`${this.base}/ideias`, { nome })); }

  obter(id: string): Observable<ProjetoDoServidor> { return this.chamar(this.http.get<ProjetoDoServidor>(`${this.base}/${id}`)); }

  atualizar(id: string, nome: string, dados: DadosDoProjeto, versao: number): Observable<ProjetoDoServidor> {
    return this.chamar(this.http.put<ProjetoDoServidor>(`${this.base}/${id}`, { nome, dados, versao }));
  }

  excluir(id: string): Observable<void> { return this.chamar(this.http.delete<void>(`${this.base}/${id}`)); }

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
