import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { PALETA_PADRAO, PALETAS, ehPaleta, type Paleta } from '../modelos/aparencia';
import { SessaoService } from './sessao.service';

/** Cópia da paleta neste navegador: evita piscar ao abrir e vale sem internet. */
export const CHAVE_DA_APARENCIA = 'hortiva-aparencia';

/** `pendente`: escolha de `usuario` que ainda não chegou ao servidor. */
interface CopiaLocal { paleta: Paleta; usuario: string | null; pendente: boolean }

/** Paleta de cores escolhida, guardada nas preferências do usuário no servidor (molde do Planuz). */
@Injectable({ providedIn: 'root' })
export class AparenciaService {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(SessaoService);
  private copia = this.ler();
  private enviando = false;
  readonly paleta = signal<Paleta>(this.copia.paleta);

  constructor() {
    this.aplicar();
    effect(() => { if (this.sessao.estado() === 'conectado') untracked(() => this.sincronizar()); });
  }

  escolher(paleta: Paleta): void {
    this.guardar({ paleta, usuario: this.usuario(), pendente: true });
    if (this.sessao.estado() === 'conectado') this.enviar();
  }

  /** Ao entrar: sobe a escolha feita sem conexão por esta pessoa ou traz a que está no servidor. */
  private sincronizar(): void {
    if (this.copia.pendente && this.copia.usuario === this.usuario()) { this.enviar(); return; }
    const antes = this.copia;
    this.http.get<{ paleta: number }>('/api/preferencias').subscribe({
      // Escolheu outra enquanto a resposta vinha: vale a escolha.
      next: r => { if (ehPaleta(r.paleta) && this.copia === antes) this.guardar({ paleta: r.paleta, usuario: this.usuario(), pendente: false }); },
      error: () => { /* sem servidor: segue a cópia deste navegador */ },
    });
  }

  /** Um envio por vez, para a escolha antiga nunca chegar depois da nova. */
  private enviar(): void {
    if (this.enviando) return;
    this.enviando = true;
    const enviada = this.copia;
    this.http.put('/api/preferencias', { paleta: enviada.paleta }).subscribe({
      next: () => {
        this.enviando = false;
        if (this.copia === enviada) this.guardar({ ...enviada, pendente: false }); else this.enviar();
      },
      // Continua pendente e sobe na próxima escolha ou na próxima entrada.
      error: () => { this.enviando = false; },
    });
  }

  private usuario(): string | null { return this.sessao.usuario()?.id ?? null; }

  private guardar(copia: CopiaLocal): void {
    this.copia = copia;
    this.paleta.set(copia.paleta);
    this.aplicar();
    try { globalThis.localStorage?.setItem(CHAVE_DA_APARENCIA, JSON.stringify(copia)); } catch { /* sem armazenamento: vale a do servidor */ }
  }

  private aplicar(): void {
    document.documentElement.dataset['paleta'] = PALETAS.find(p => p.valor === this.copia.paleta)!.atributo;
  }

  private ler(): CopiaLocal {
    try {
      const c = JSON.parse(globalThis.localStorage?.getItem(CHAVE_DA_APARENCIA) ?? 'null') as Partial<CopiaLocal> | null;
      if (c && ehPaleta(c.paleta)) return { paleta: c.paleta, usuario: typeof c.usuario === 'string' ? c.usuario : null, pendente: c.pendente === true };
    } catch { /* cópia quebrada: vale o padrão */ }
    return { paleta: PALETA_PADRAO, usuario: null, pendente: false };
  }
}
