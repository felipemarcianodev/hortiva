import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./paginas/simulador/simulador').then((m) => m.Simulador) },
  { path: 'saude', loadComponent: () => import('./paginas/inicio/inicio').then((m) => m.Inicio) },
  { path: '**', redirectTo: '' },
];
