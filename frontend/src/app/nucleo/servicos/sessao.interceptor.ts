import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { ErroDaApi } from '../modelos/erro-da-api';
import { SessaoService } from './sessao.service';

/** Só a API deste endereço recebe o token. A saúde não exige login. */
const pedeToken = (url: string): boolean => url.startsWith('/api/') && !url.includes('\\') && url !== '/api/health';

/** Põe o token nas chamadas da API. Sem sessão, a chamada nem sai: falha como passageira e quem chamou tenta de novo depois. */
export const sessaoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!pedeToken(req.url)) return next(req);
  const sessao = inject(SessaoService);
  return from(sessao.token()).pipe(switchMap(token => {
    if (!token) {
      return throwError(() => sessao.estado() === 'entrar'
        ? new ErroDaApi('nao-autenticado', 'Sua sessão terminou. Entre de novo para continuar.')
        : new ErroDaApi('sem-conexao', 'Sem conexão com o servidor.'));
    }
    return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(catchError((e: unknown) => {
      if (e instanceof HttpErrorResponse && e.status === 401) sessao.recusado();
      return throwError(() => e);
    }));
  }));
};
