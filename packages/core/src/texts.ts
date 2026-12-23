/**
 * Every text kai-charts writes by itself (labels, table headers, accessible names), with its
 * es-VE default. Texts that carry numbers are functions. Change them app-wide with
 * `provideKaiCharts({ texts })` (Angular) or `<KaiChartsProvider config={{ texts }}>` (React);
 * a component input (`emptyText`, `exportLabel`, `totalLabel`, `partialLabel`, `targetLabel`…)
 * still wins over the global value.
 */
export interface KcTexts {
  // States and mirror tables
  /** Empty state of a chart without data. */
  emptyText: string;
  /** Announced while a chart is loading. */
  loadingText: string;
  /** Header of the category column of the mirror tables. */
  categoryHeader: string;
  /** Header of the value column and tooltip row (funnel, waterfall, maps). */
  valueHeader: string;
  /** First cell of a totals row. */
  totalLabel: string;
  /** A step or category without a value (funnel, waterfall). */
  missingText: string;
  // Partial periods, goals and bands
  partialLabel: string;
  /** Tooltip row name of a partial category (`Estado = Parcial`). */
  partialRowName: string;
  targetLabel: string;
  /** KPI: after the percentage of the goal (`90% de la meta`). */
  ofTarget: string;
  /** Data table: read by screen readers on the selected row (C18). */
  selectedRow: string;
  /** Scrollable axis (C20): aria-label of the ‹ › buttons. */
  scrollPrevious: string;
  scrollNext: string;
  /** Data table / charts: the action that drops the selection (Esc, second click). */
  clearSelection: string;
  /** KPI: after the excess over the goal (`+8% sobre la meta`). */
  overTarget: string;
  /** KPI accessible name: the trend in words. */
  trendUp: string;
  trendDown: string;
  trendFlat: string;
  /** Scatter: header of the x row in the tooltip (`Fecha`). */
  xHeader: string;
  /** Scatter: name of the size row (`Actas = 150`). */
  sizeHeader: string;
  /** Scatter: `y 3 más` for overlapping points. */
  moreNearby: (count: number) => string;
  /** Scatter: `Mediana Ciudadano = 30 min`. */
  medianLabel: (series: string, value: string) => string;
  /** Scatter: points not drawn on a log axis. */
  excludedLogNote: (count: number) => string;
  /** Gauge: said after a value above `max` (`112 %, Bueno, por encima del máximo`). */
  aboveMax: string;
  /** Gauge: said after a value below `min`. */
  belowMin: string;
  projectedLabel: string;
  /** Legend item of the projection (`forecastFrom`): `Proyección`. */
  projectionLabel: string;
  /** Header of the annotations column in the mirror table: `Nota`. */
  noteHeader: string;
  /** Heatmap: a cell under `minCount`: `n = 2 (poca muestra)`. */
  lowCount: (n: number) => string;
  /** Heatmap: an empty cell in the tooltip and aria label. */
  noData: string;
  /** Heatmap: aria suffix of the highlighted column: `Hoy`. */
  todayLabel: string;
  /** Heatmap row total per category: `1 descuadre`. */
  countOf: (n: number, category: string) => string;
  /** Tooltip row of a reference band (`Banda = 90 – 110`). */
  bandLabel: string;
  // Funnel
  stepHeader: string;
  fromStartHeader: string;
  fromPreviousHeader: string;
  detailHeader: string;
  /** Accessible name part: `46% del inicio`. */
  fromStartAria: (text: string) => string;
  /** Accessible name part: `−12% respecto del anterior`. */
  fromPreviousAria: (text: string) => string;
  // Waterfall
  cumulativeHeader: string;
  // Maps
  capitalHeader: string;
  municipalitiesHeader: string;
  municipalityHeader: string;
  stateUnavailable: string;
  /** Legend of the grey regions: `Sin datos: 19 de 26`. */
  mapEmpty: (empty: number, total: number) => string;
  // Ranking table
  rankingNameHeader: string;
  // Data table
  exportLabel: string;
  mixedCurrencyText: string;
  paginationLabel: string;
  previousPage: string;
  nextPage: string;
  /** Pager text: `1–20 de 200`. */
  pageRange: (from: number, to: number, total: number) => string;
  // Data table search
  /** Placeholder of the search box. */
  searchPlaceholder: string;
  /** Accessible name of the search box. */
  searchLabel: string;
  /** Announced after each search (`aria-live`): `11 resultados`. */
  searchResults: (count: number) => string;
  /** Body of a search without rows: `Sin resultados para "xyz"`. */
  noResults: (search: string) => string;
  /** Button that empties the search. */
  clearSearch: string;
  /** Totals row label while the search filters `'auto'` totals. */
  totalFiltered: string;
  /** Totals row label while a search runs over record totals (they do not change). */
  totalAll: string;
  /** Pager text during a search: `1–11 de 11 (de 61 filas)`. */
  pageRangeFiltered: (from: number, to: number, found: number, total: number) => string;
  // Calendar
  previousMonth: string;
  nextMonth: string;
  // Period picker
  periodLabel: string;
  previousPeriod: string;
  nextPeriod: string;
  fromLabel: string;
  toLabel: string;
  presetToday: string;
  presetYesterday: string;
  presetLast7: string;
  presetWeek: string;
  presetFortnight: string;
  presetMonth: string;
  presetQuarter: string;
  presetYear: string;
  presetLast30: string;
  presetLast90: string;
  presetCustom: string;
  invalidDate: string;
  endBeforeStart: string;
  rangeTooLong: (maxDays: number) => string;
  /** Label of an ISO week: `Sem 42`. */
  weekLabel: (week: number) => string;
  /** Label of a quarter: `T4 2026`. */
  quarterLabel: (quarter: number, year: number) => string;
  // Alert list
  alertsEmpty: string;
  /** Button that shows the rows hidden by `limit`: `Ver todas (3)`. */
  alertsShowAll: (count: number) => string;
  alertsShowLess: string;
  alertsCsv: string;
  /** Accessible text of the count badge: `1.234 casos` (`text` is the formatted count). */
  alertsCount: (count: number, text: string) => string;
  // Timetable
  timetableEmpty: string;
  /** Conflict line of the tooltip / `<title>`: `Choque con Matemática II`. */
  timetableConflict: (title: string) => string;
  /** Label of the now line. */
  timetableNow: string;
  timetableCsv: string;
  /** Duration of a block: `1 h 30 min`, `2 h`, `45 min`. */
  timetableDuration: (hours: number, minutes: number) => string;
  // Pensum grid
  pensumEmpty: string;
  /** Credits of a tile: `4 UC`. */
  pensumCredits: (count: number) => string;
  /** `2 intentos` (1 → `1 intento`). */
  pensumAttempts: (count: number) => string;
  /** Tooltip line with the prerequisite codes: `Requiere: MAT-21215, FIS-21114`. */
  pensumRequires: (codes: string) => string;
  /** Tooltip line with the dependent codes: `Habilita: MAT-21235`. */
  pensumUnlocks: (codes: string) => string;
  /** Column footer: `12 / 16 UC` (approved / of the semester). */
  pensumFooter: (approved: number, total: number) => string;
  pensumCsv: string;
  // Cohort matrix (heatmap preset)
  /** Row subtitle with the cohort size: `n = 128`. */
  cohortSize: (count: number) => string;
  /** Default period column label: `P0`, `P1`… */
  cohortPeriod: (index: number) => string;
}

/** The es-VE texts (what every component wrote before 0.16). */
export const KC_TEXTS: KcTexts = {
  emptyText: 'Sin datos',
  loadingText: 'Cargando…',
  categoryHeader: 'Categoría',
  valueHeader: 'Valor',
  totalLabel: 'Total',
  missingText: 'sin dato',
  partialLabel: 'Parcial',
  partialRowName: 'Estado',
  targetLabel: 'Meta',
  ofTarget: 'de la meta',
  selectedRow: 'Fila elegida',
  scrollPrevious: 'Ver anteriores',
  scrollNext: 'Ver siguientes',
  clearSelection: 'Quitar selección',
  overTarget: 'sobre la meta',
  trendUp: 'tendencia en alza',
  trendDown: 'tendencia a la baja',
  trendFlat: 'sin cambio',
  xHeader: 'X',
  sizeHeader: 'Tamaño',
  moreNearby: (count) => (count === 1 ? 'y 1 más' : `y ${count} más`),
  medianLabel: (series, value) => `Mediana ${series} = ${value}`,
  excludedLogNote: (count) =>
    count === 1
      ? '1 punto con valor ≤ 0 no se dibuja en escala logarítmica'
      : `${count} puntos con valor ≤ 0 no se dibujan en escala logarítmica`,
  aboveMax: 'por encima del máximo',
  belowMin: 'por debajo del mínimo',
  projectedLabel: 'Proyectado',
  projectionLabel: 'Proyección',
  noteHeader: 'Nota',
  lowCount: (n) => `n = ${n} (poca muestra)`,
  noData: 'Sin dato',
  todayLabel: 'Hoy',
  countOf: (n, category) => `${n} ${category.toLowerCase()}`,
  bandLabel: 'Banda',
  stepHeader: 'Paso',
  fromStartHeader: 'Del inicio',
  fromPreviousHeader: 'Del anterior',
  detailHeader: 'Detalle',
  fromStartAria: (text) => `${text} del inicio`,
  fromPreviousAria: (text) => `${text} respecto del anterior`,
  cumulativeHeader: 'Acumulado',
  capitalHeader: 'Capital',
  municipalitiesHeader: 'Municipios',
  municipalityHeader: 'Municipio',
  stateUnavailable: 'Estado no disponible',
  mapEmpty: (empty, total) => `Sin datos: ${empty} de ${total}`,
  rankingNameHeader: 'Estado / Unidad',
  exportLabel: 'Exportar CSV',
  mixedCurrencyText: 'Monedas mixtas',
  paginationLabel: 'Paginación',
  previousPage: 'Página anterior',
  nextPage: 'Página siguiente',
  pageRange: (from, to, total) => `${from}–${to} de ${total}`,
  searchPlaceholder: 'Buscar…',
  searchLabel: 'Buscar en la tabla',
  searchResults: (count) => (count === 1 ? '1 resultado' : `${count} resultados`),
  noResults: (search) => `Sin resultados para "${search}"`,
  clearSearch: 'Limpiar',
  totalFiltered: 'Total de lo encontrado',
  totalAll: 'Total de todas las filas',
  pageRangeFiltered: (from, to, found, total) => `${from}–${to} de ${found} (de ${total} filas)`,
  previousMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  periodLabel: 'Período',
  previousPeriod: 'Período anterior',
  nextPeriod: 'Período siguiente',
  fromLabel: 'Desde',
  toLabel: 'Hasta',
  presetToday: 'Hoy',
  presetYesterday: 'Ayer',
  presetLast7: 'Últimos 7 días',
  presetWeek: 'Semana',
  presetFortnight: 'Quincena',
  presetMonth: 'Mes',
  presetQuarter: 'Trimestre',
  presetYear: 'Año',
  presetLast30: 'Últimos 30 días',
  presetLast90: 'Últimos 90 días',
  presetCustom: 'Personalizado',
  invalidDate: 'Fecha inválida',
  endBeforeStart: 'La fecha final es anterior a la inicial',
  rangeTooLong: (maxDays) => `El rango no puede superar ${maxDays} días`,
  weekLabel: (week) => `Sem ${week}`,
  quarterLabel: (quarter, year) => `T${quarter} ${year}`,
  alertsEmpty: 'Sin alertas',
  alertsShowAll: (count) => `Ver todas (${count})`,
  alertsShowLess: 'Ver menos',
  alertsCsv: 'Descargar CSV',
  alertsCount: (count, text) => (count === 1 ? `${text} caso` : `${text} casos`),
  timetableEmpty: 'Sin clases',
  timetableConflict: (title) => `Choque con ${title}`,
  timetableNow: 'Ahora',
  timetableCsv: 'Descargar CSV',
  timetableDuration: (hours, minutes) =>
    hours > 0 ? (minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`) : `${minutes} min`,
  pensumEmpty: 'Sin materias',
  pensumCredits: (count) => `${count} UC`,
  pensumAttempts: (count) => (count === 1 ? '1 intento' : `${count} intentos`),
  pensumRequires: (codes) => `Requiere: ${codes}`,
  pensumUnlocks: (codes) => `Habilita: ${codes}`,
  pensumFooter: (approved, total) => `${approved} / ${total} UC`,
  pensumCsv: 'Descargar CSV',
  cohortSize: (count) => `n = ${count}`,
  cohortPeriod: (index) => `P${index}`,
};

/** `base` with the keys of `overrides` that are set (a partial dictionary changes only those). */
export function mergeTexts(base: KcTexts, overrides?: Partial<KcTexts> | null): KcTexts {
  if (!overrides) return base;
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined && value !== null) merged[key] = value;
  }
  return merged as unknown as KcTexts;
}
