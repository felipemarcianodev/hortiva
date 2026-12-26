import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { ChamadaDeAgente, TokenCriado, TokenDeAgente } from '../modelos/agente';
import { converterErro } from '../modelos/erro-da-api';

@Injectable({ providedIn: 'root' })
export class AgentesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/agentes';

  endereco(): Observable<{ endereco: string }> { return this.chamar(this.http.get<{ endereco: string }>(`${this.base}/endereco`)); }

  listar(): Observable<TokenDeAgente[]> { return this.chamar(this.http.get<TokenDeAgente[]>(`${this.base}/tokens`)); }

  criar(nome: string, escopo: number, validadeEmDias: number): Observable<TokenCriado> {
    return this.chamar(this.http.post<TokenCriado>(`${this.base}/tokens`, { nome, escopo, validadeEmDias }));
  }

  revogar(id: string): Observable<TokenDeAgente> { return this.chamar(this.http.post<TokenDeAgente>(`${this.base}/tokens/${id}/revogar`, null)); }

  chamadas(): Observable<ChamadaDeAgente[]> { return this.chamar(this.http.get<ChamadaDeAgente[]>(`${this.base}/chamadas`)); }

  private chamar<T>(o: Observable<T>): Observable<T> { return o.pipe(catchError(e => throwError(() => converterErro(e)))); }
}
