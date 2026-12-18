import { Injectable, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';

/** Avisa quando há uma versão nova do app pronta (service worker) e a ativa a pedido da pessoa. */
@Injectable({ providedIn: 'root' })
export class AtualizacaoAppService {
  private readonly sw = inject(SwUpdate);
  readonly disponivel = signal(false);

  constructor() {
    this.sw.versionUpdates.pipe(filter(e => e.type === 'VERSION_READY')).subscribe(() => this.disponivel.set(true));
  }

  /** Ativa a versão nova e recarrega a página. */
  async atualizar(): Promise<void> {
    try { await this.sw.activateUpdate(); } finally { globalThis.location?.reload(); }
  }
}
