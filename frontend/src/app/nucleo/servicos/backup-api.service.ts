import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { Backup, SalvarBackup } from '../modelos/backup';
import { converterErro } from '../modelos/erro-da-api';

@Injectable({ providedIn: 'root' })
export class BackupApiService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/configuracoes/backup';

  obter(): Observable<Backup> { return this.chamar(this.http.get<Backup>(this.url)); }

  salvar(dados: SalvarBackup): Observable<Backup> { return this.chamar(this.http.put<Backup>(this.url, dados)); }

  testar(): Observable<Backup> { return this.chamar(this.http.post<Backup>(`${this.url}/teste`, null)); }

  executar(): Observable<Backup> { return this.chamar(this.http.post<Backup>(`${this.url}/executar`, null)); }

  private chamar<T>(o: Observable<T>): Observable<T> { return o.pipe(catchError(e => throwError(() => converterErro(e)))); }
}
