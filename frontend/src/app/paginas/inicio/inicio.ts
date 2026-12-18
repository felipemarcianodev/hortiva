import { KeyValuePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { SaudeDaApi, SaudeService } from '../../core/saude.service';

type Estado = { tipo: 'carregando' } | { tipo: 'ok'; saude: SaudeDaApi } | { tipo: 'erro' };

@Component({
  selector: 'app-inicio',
  imports: [KeyValuePipe],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {
  private readonly saudeService = inject(SaudeService);
  protected readonly estado = signal<Estado>({ tipo: 'carregando' });

  constructor() {
    this.consultar();
  }

  protected consultar(): void {
    this.estado.set({ tipo: 'carregando' });
    this.saudeService.consultar().subscribe({
      next: (saude) => this.estado.set({ tipo: 'ok', saude }),
      error: () => this.estado.set({ tipo: 'erro' }),
    });
  }
}
