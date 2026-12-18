import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./paginas/simulador/simulador').then((m) => m.Simulador) },
  { path: 'cotacoes', loadComponent: () => import('./paginas/cotacoes/cotacoes').then((m) => m.Cotacoes) },
  { path: 'saude', loadComponent: () => import('./paginas/inicio/inicio').then((m) => m.Inicio) },
  { path: '**', redirectTo: '' },
];
