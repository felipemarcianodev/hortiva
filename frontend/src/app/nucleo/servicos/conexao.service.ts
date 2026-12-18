import { Injectable, signal } from '@angular/core';

/** Se o aparelho está com internet, segundo o navegador (eventos `online` e `offline`). */
@Injectable({ providedIn: 'root' })
export class ConexaoService {
  readonly online = signal(globalThis.navigator?.onLine !== false);

  constructor() {
    globalThis.addEventListener?.('online', () => this.online.set(true));
    globalThis.addEventListener?.('offline', () => this.online.set(false));
  }
}
