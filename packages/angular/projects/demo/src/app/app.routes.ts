import { Routes } from '@angular/router';
import { FIRST_PAGE } from './showcase/pages';
import { Showcase } from './showcase/showcase';

export const routes: Routes = [
  // `#/` and `#/vitrina` open the first page of the Vitrina.
  { path: '', redirectTo: `vitrina/${FIRST_PAGE}`, pathMatch: 'full' },
  { path: 'vitrina', redirectTo: `vitrina/${FIRST_PAGE}`, pathMatch: 'full' },
  // One route for every page (`:page` → the `page` input): the router reuses the Showcase
  // instance between pages, so the global toggles and the card states survive. An unknown page
  // shows the first one (`normalizePage`).
  { path: 'vitrina/:page', component: Showcase, title: 'kai-charts · demo Angular' },
  // `#/playground` keeps working: it opens the bar sandbox.
  { path: 'playground', redirectTo: 'playground/bar', pathMatch: 'full' },
  {
    path: 'playground/:chart',
    // Lazy: the nine sandboxes and their editors stay out of the initial bundle.
    loadComponent: () => import('./playground/playground').then((m) => m.Playground),
    title: 'kai-charts · playground Angular',
  },
  { path: '**', redirectTo: `vitrina/${FIRST_PAGE}` },
];
