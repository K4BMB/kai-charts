/** Ids of the playground sandboxes, in picker order (see docs/contract.md, "Playground v2"). */
export const CHART_IDS = [
  'bar',
  'line',
  'ring',
  'kpi',
  'progress',
  'ranking',
  'table',
  'calendar',
  'map',
  'state',
  'datatable',
  'waterfall',
  'period',
  'funnel',
  'gauge',
  'scatter',
  'heatmap',
  'custom',
  'theme',
] as const;

export type ChartId = (typeof CHART_IDS)[number];

export interface ChartEntry {
  id: ChartId;
  label: string;
}

/** Picker entries: id → Spanish label. */
export const CHARTS: readonly ChartEntry[] = [
  { id: 'bar', label: 'Barras' },
  { id: 'line', label: 'Líneas' },
  { id: 'ring', label: 'Anillos' },
  { id: 'kpi', label: 'KPI' },
  { id: 'progress', label: 'Progreso' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'table', label: 'Tabla' },
  { id: 'calendar', label: 'Calendario' },
  { id: 'map', label: 'Mapa' },
  { id: 'state', label: 'Estado' },
  { id: 'datatable', label: 'Tabla contable' },
  { id: 'waterfall', label: 'Cascada' },
  { id: 'period', label: 'Período' },
  { id: 'funnel', label: 'Embudo' },
  { id: 'gauge', label: 'Medidor' },
  { id: 'scatter', label: 'Dispersión' },
  { id: 'heatmap', label: 'Matriz' },
  { id: 'custom', label: 'Personalizada' },
  { id: 'theme', label: 'Tema' },
];

/** Unknown or missing ids fall back to the bar sandbox. */
export function normalizeChartId(id: string | undefined): ChartId {
  return (CHART_IDS as readonly string[]).includes(id ?? '') ? (id as ChartId) : 'bar';
}
