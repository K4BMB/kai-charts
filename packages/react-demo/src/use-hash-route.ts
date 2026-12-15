import { useSyncExternalStore } from 'react';
import { CHARTS, DEFAULT_CHART, isChartId, type ChartId } from './playground/charts';
import { DEFAULT_PAGE, SHOWCASE_PAGES, normalizePage, type ShowcasePageId } from './showcase-pages';

export type Route =
  { name: 'showcase'; page: ShowcasePageId } | { name: 'playground'; chart: ChartId };

// Routes are shared constants so `useSyncExternalStore` sees a stable snapshot per hash.
const SHOWCASE = Object.fromEntries(
  SHOWCASE_PAGES.map((page) => [page.id, { name: 'showcase', page: page.id }]),
) as Record<ShowcasePageId, Route>;
const PLAYGROUND = Object.fromEntries(
  CHARTS.map((chart) => [chart.id, { name: 'playground', chart: chart.id }]),
) as Record<ChartId, Route>;

/**
 * `#/vitrina/<page>` → that showcase page; `#/`, empty, `#/vitrina`, an unknown page or any other
 * unknown path → the first page (`indicadores`). `#/playground` → bar sandbox,
 * `#/playground/<chart>` → that sandbox (unknown ids fall back to `bar`).
 */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '').split('?')[0].replace(/\/$/, '');
  const [section, id = ''] = path.split('/');
  if (section === 'playground') return PLAYGROUND[isChartId(id) ? id : DEFAULT_CHART];
  return SHOWCASE[section === 'vitrina' ? normalizePage(id) : DEFAULT_PAGE];
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function snapshot(): Route {
  return parseRoute(window.location.hash);
}

function serverSnapshot(): Route {
  return SHOWCASE[DEFAULT_PAGE];
}

/** Tiny hash router: no dependency, works from any base path (GitHub Pages sub-folder). */
export function useHashRoute(): Route {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
