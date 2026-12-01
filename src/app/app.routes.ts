import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'tabs',
    loadComponent: () => import('./tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      {
        path: 'mapa',
        loadComponent: () => import('./mapa/mapa.page').then((m) => m.MapaPage),
      },
      {
        path: 'stromy',
        loadComponent: () => import('./stromy/stromy.page').then((m) => m.StromyPage),
      },
      {
        path: 'ukoly',
        loadComponent: () => import('./ukoly/ukoly.page').then((m) => m.UkolyPage),
      },
      {
        path: 'prehled',
        loadComponent: () => import('./prehled/prehled.page').then((m) => m.PrehledPage),
      },
      {
        path: '',
        redirectTo: 'mapa',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: 'o-aplikaci',
    loadComponent: () => import('./o-aplikaci/o-aplikaci.page').then((m) => m.OAplikaciPage),
  },
  {
    path: '',
    redirectTo: 'tabs/mapa',
    pathMatch: 'full',
  },
];
