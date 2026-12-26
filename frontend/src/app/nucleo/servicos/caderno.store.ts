import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { CadernoDoProjeto, NovoRegistro } from '../modelos/caderno';
import { ErroDaApi } from '../modelos/erro-da-api';
import { ArmazenamentoLocal } from './armazenamento-local.service';
import { CadernoApiService } from './caderno-api.service';

/** Caderno do projeto aberto. Sem servidor, mostra a última cópia deste aparelho, só para leitura. */
@Injectable({ providedIn: 'root' })
export class CadernoStore {
  private readonly api = inject(CadernoApiService);
  private readonly local = inject(ArmazenamentoLocal);

  readonly caderno = signal<CadernoDoProjeto | null>(null);
  readonly carregando = signal(false);
  readonly gravando = signal(false);
  /** O que está na tela veio da cópia do aparelho, não do servidor. */
  readonly daCopia = signal(false);
  readonly erro = signal('');
  readonly podeGravar = computed(() => !!this.caderno() && !this.daCopia() && !this.gravando());

  private id: string | null = null;
  /** Cada pedido tem um número: resposta de leitura mais velha que a última gravação é ignorada. */
  private pedido = 0;

  carregar(id: string | null): void {
    if (id !== this.id) { this.caderno.set(null); this.daCopia.set(false); this.gravando.set(false); }
    this.id = id;
    this.erro.set('');
    const pedido = ++this.pedido;
    if (!id) { this.carregando.set(false); return; }
    this.carregando.set(true);
    this.api.obter(id).subscribe({
      next: c => { if (pedido === this.pedido) this.receber(c); },
      error: (e: ErroDaApi) => {
        if (pedido !== this.pedido) return;
        this.carregando.set(false);
        const copia = e.transitorio ? this.local.caderno(id) : null;
        if (copia) { this.caderno.set(copia); this.daCopia.set(true); } else this.erro.set(e.mensagem);
      },
    });
  }

  mudarSituacao(situacao: number): void { this.gravar(id => this.api.mudarSituacao(id, situacao)); }

  definirProximoPasso(texto: string, data: string | null, aoGravar?: () => void): void {
    this.gravar(id => this.api.definirProximoPasso(id, texto, data), aoGravar);
  }

  acrescentar(registro: NovoRegistro, aoGravar?: () => void): void { this.gravar(id => this.api.acrescentar(id, registro), aoGravar); }

  desfazer(registroId: string): void { this.gravar(id => this.api.desfazer(id, registroId)); }

  private gravar(chamada: (id: string) => Observable<CadernoDoProjeto>, aoGravar?: () => void): void {
    const id = this.id;
    if (!id || !this.podeGravar()) return;
    const pedido = ++this.pedido;
    this.gravando.set(true);
    this.erro.set('');
    chamada(id).subscribe({
      next: c => {
        if (pedido !== this.pedido) return;
        this.gravando.set(false);
        this.receber(c);
        aoGravar?.();
      },
      error: (e: ErroDaApi) => {
        if (pedido !== this.pedido) return;
        this.gravando.set(false);
        this.erro.set(e.mensagem);
      },
    });
  }

  private receber(c: CadernoDoProjeto): void {
    this.caderno.set(c);
    this.daCopia.set(false);
    this.carregando.set(false);
    this.local.gravarCaderno(c);
  }
}
