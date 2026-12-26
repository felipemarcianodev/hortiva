import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./paginas/projetos/projetos').then((m) => m.Projetos) },
  { path: 'montagem', loadComponent: () => import('./paginas/simulador/simulador').then((m) => m.Simulador) },
  { path: 'caderno', loadComponent: () => import('./paginas/caderno/caderno').then((m) => m.Caderno) },
  { path: 'cotacoes', loadComponent: () => import('./paginas/cotacoes/cotacoes').then((m) => m.Cotacoes) },
  { path: 'configuracoes', loadComponent: () => import('./paginas/configuracoes/configuracoes').then((m) => m.Configuracoes) },
  { path: 'saude', loadComponent: () => import('./paginas/saude/saude').then((m) => m.Saude) },
  { path: '**', redirectTo: '' },
];
