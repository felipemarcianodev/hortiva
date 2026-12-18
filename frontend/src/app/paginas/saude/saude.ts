import { KeyValuePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { SaudeService } from '../../nucleo/servicos/saude.service';
import { SaudeDaApi } from '../../nucleo/modelos/saude';

type Estado = { tipo: 'carregando' } | { tipo: 'ok'; saude: SaudeDaApi } | { tipo: 'erro' };

@Component({
  selector: 'app-saude',
  imports: [KeyValuePipe],
  templateUrl: './saude.html',
  styleUrl: './saude.scss',
})
export class Saude {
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
