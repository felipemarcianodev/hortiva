import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SaudeDaApi } from '../modelos/saude';

@Injectable({ providedIn: 'root' })
export class SaudeService {
  private readonly http = inject(HttpClient);

  consultar(): Observable<SaudeDaApi> {
    return this.http.get<SaudeDaApi>('/api/health');
  }
}
