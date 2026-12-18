import { Injectable, signal } from '@angular/core';
import { normalizarSelecao, SELECAO_PADRAO, type PreferenciasDeSelecao } from '../../paginas/simulador/cena/estados';

/** Chave das preferências da interface no navegador. Ficam fora do projeto: não entram no desfazer nem no servidor. */
export const CHAVE_DAS_PREFERENCIAS = 'hortiva-preferencias';

/** Preferências da interface (por enquanto, a aparência da seleção no 3D). */
@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  readonly selecao = signal<PreferenciasDeSelecao>(this.ler());

  alterarSelecao(parcial: Partial<PreferenciasDeSelecao>): void {
    this.selecao.set(normalizarSelecao({ ...this.selecao(), ...parcial }));
    this.gravar();
  }

  restaurarPadrao(): void {
    this.selecao.set({ ...SELECAO_PADRAO });
    this.gravar();
  }

  private ler(): PreferenciasDeSelecao {
    try {
      const t = globalThis.localStorage?.getItem(CHAVE_DAS_PREFERENCIAS);
      return normalizarSelecao(t ? JSON.parse(t)?.selecao : null);
    } catch {
      return { ...SELECAO_PADRAO };
    }
  }

  private gravar(): void {
    try { globalThis.localStorage?.setItem(CHAVE_DAS_PREFERENCIAS, JSON.stringify({ selecao: this.selecao() })); } catch { /* sem armazenamento: vale só nesta sessão */ }
  }
}
