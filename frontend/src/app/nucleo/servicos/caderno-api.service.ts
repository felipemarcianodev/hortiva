import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { CadernoDoProjeto, NovoRegistro } from '../modelos/caderno';
import { converterErro } from '../modelos/erro-da-api';

/** Rotas do caderno. Toda gravação devolve o caderno inteiro, já atualizado. */
@Injectable({ providedIn: 'root' })
export class CadernoApiService {
  private readonly http = inject(HttpClient);

  obter(id: string): Observable<CadernoDoProjeto> { return this.chamar(this.http.get<CadernoDoProjeto>(this.url(id))); }

  mudarSituacao(id: string, situacao: number): Observable<CadernoDoProjeto> {
    return this.chamar(this.http.put<CadernoDoProjeto>(this.url(id, '/situacao'), { situacao }));
  }

  definirProximoPasso(id: string, texto: string, data: string | null): Observable<CadernoDoProjeto> {
    return this.chamar(this.http.put<CadernoDoProjeto>(this.url(id, '/proximo-passo'), { texto, data }));
  }

  acrescentar(id: string, registro: NovoRegistro): Observable<CadernoDoProjeto> {
    return this.chamar(this.http.post<CadernoDoProjeto>(this.url(id, '/registros'), registro));
  }

  desfazer(id: string, registroId: string): Observable<CadernoDoProjeto> {
    return this.chamar(this.http.post<CadernoDoProjeto>(this.url(id, `/registros/${registroId}/desfazer`), null));
  }

  private url(id: string, resto = ''): string { return `/api/projetos/${id}/caderno${resto}`; }

  private chamar<T>(o: Observable<T>): Observable<T> { return o.pipe(catchError(e => throwError(() => converterErro(e)))); }
}
