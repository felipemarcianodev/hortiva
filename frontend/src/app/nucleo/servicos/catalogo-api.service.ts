import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import type { QuotesParaImportar } from '../../../dominio';
import { converterErro } from '../modelos/erro-da-api';
import { GravarPreco, Loja, PrecoDoItem, ResultadoDaImportacaoDePrecos } from '../modelos/catalogo';

/** Rotas de `/api/lojas` e `/api/precos` (catálogo global de lojas e preços, Fase 6). */
@Injectable({ providedIn: 'root' })
export class CatalogoApiService {
  private readonly http = inject(HttpClient);

  listarLojas(): Observable<Loja[]> { return this.chamar(this.http.get<Loja[]>('/api/lojas')); }

  renomearLoja(id: string, nome: string): Observable<Loja> {
    return this.chamar(this.http.put<Loja>(`/api/lojas/${id}`, { nome }));
  }

  /** Um `PrecoDoItem` por chave pedida, na mesma ordem. */
  consultarPrecos(chaves: string[]): Observable<PrecoDoItem[]> {
    return this.chamar(this.http.post<PrecoDoItem[]>('/api/precos/consulta', { chaves }));
  }

  gravarPreco(preco: GravarPreco): Observable<PrecoDoItem> {
    return this.chamar(this.http.put<PrecoDoItem>('/api/precos', preco));
  }

  /** Importa o `quotes` do protótipo: só preenche o que o catálogo ainda não tem e renomeia lojas de nome padrão. */
  importarPrecos(quotes: QuotesParaImportar): Observable<ResultadoDaImportacaoDePrecos> {
    return this.chamar(this.http.post<ResultadoDaImportacaoDePrecos>('/api/precos/importar', quotes));
  }

  private chamar<T>(o: Observable<T>): Observable<T> { return o.pipe(catchError(e => throwError(() => converterErro(e)))); }
}
