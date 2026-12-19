import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./paginas/projetos/projetos').then((m) => m.Projetos) },
  { path: 'montagem', loadComponent: () => import('./paginas/simulador/simulador').then((m) => m.Simulador) },
  { path: 'cotacoes', loadComponent: () => import('./paginas/cotacoes/cotacoes').then((m) => m.Cotacoes) },
  { path: 'saude', loadComponent: () => import('./paginas/saude/saude').then((m) => m.Saude) },
  { path: '**', redirectTo: '' },
];
