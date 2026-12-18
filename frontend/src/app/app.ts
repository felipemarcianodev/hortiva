import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisoAtualizacaoComponent } from './compartilhado/componentes/aviso-atualizacao/aviso-atualizacao';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AvisoAtualizacaoComponent],
  template: '<router-outlet /><app-aviso-atualizacao />',
})
export class App {}
