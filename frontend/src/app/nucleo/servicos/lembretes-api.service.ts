import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { converterErro } from '../modelos/erro-da-api';
import { ConfiguracaoDeEmail, LembretesDoProjeto, NovoLembrete, SalvarEmail } from '../modelos/lembrete';

@Injectable({ providedIn: 'root' })
export class LembretesApiService {
  private readonly http = inject(HttpClient);
  private readonly email = '/api/configuracoes/email';

  listar(projetoId: string): Observable<LembretesDoProjeto> { return this.chamar(this.http.get<LembretesDoProjeto>(this.url(projetoId))); }

  criar(projetoId: string, novo: NovoLembrete): Observable<LembretesDoProjeto> { return this.chamar(this.http.post<LembretesDoProjeto>(this.url(projetoId), novo)); }

  cancelar(projetoId: string, id: string): Observable<LembretesDoProjeto> {
    return this.chamar(this.http.post<LembretesDoProjeto>(`${this.url(projetoId)}/${id}/cancelar`, null));
  }

  tentarDeNovo(projetoId: string, id: string): Observable<LembretesDoProjeto> {
    return this.chamar(this.http.post<LembretesDoProjeto>(`${this.url(projetoId)}/${id}/tentar-de-novo`, null));
  }

  obterEmail(): Observable<ConfiguracaoDeEmail> { return this.chamar(this.http.get<ConfiguracaoDeEmail>(this.email)); }

  salvarEmail(dados: SalvarEmail): Observable<ConfiguracaoDeEmail> { return this.chamar(this.http.put<ConfiguracaoDeEmail>(this.email, dados)); }

  apagarEmail(): Observable<ConfiguracaoDeEmail> { return this.chamar(this.http.delete<ConfiguracaoDeEmail>(this.email)); }

  testarEmail(): Observable<{ enviadoPara: string }> { return this.chamar(this.http.post<{ enviadoPara: string }>(`${this.email}/teste`, null)); }

  private url(projetoId: string): string { return `/api/projetos/${projetoId}/lembretes`; }

  private chamar<T>(o: Observable<T>): Observable<T> { return o.pipe(catchError(e => throwError(() => converterErro(e)))); }
}
