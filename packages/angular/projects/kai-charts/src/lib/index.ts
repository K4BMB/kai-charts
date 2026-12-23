// Everything from the headless core (types, layouts, helpers) is re-exported so Angular apps
// only need to import from 'kai-charts'.
export * from 'kai-charts-core';
export {
  KC_CONFIG,
  KC_DEFAULT_CONFIG,
  KC_THEME_PAIR,
  provideKaiCharts,
  type KaiChartsConfig,
  type KaiChartsProvideConfig,
} from './core/config';
export { KcThemed } from './core/themed';
export { type ItemClickEvent } from './core/events';
export { observeWidth } from './core/resize';
export { KcLegend } from './core/legend';
export { KcTooltip } from './core/tooltip';
export { KcAnnotationList, KcAnnotations, annotationTooltip } from './core/annotations';
export { KcChartTable } from './core/chart-table';
export { KcChartState } from './core/chart-state';
export { KcTrendChip } from './core/trend-chip';
export { KcBarChart } from './bar-chart/bar-chart';
export { KcFooter, KcIcon, KcKpiCard } from './kpi-card/kpi-card';
export { KcProgressList } from './progress-list/progress-list';
export { KcRankingList } from './ranking-list/ranking-list';
export { KcVenezuelaMap, type MapRegionClickEvent } from './venezuela-map/venezuela-map';
export { KcStateMap } from './state-map/state-map';
export { KcLineChart } from './line-chart/line-chart';
export { KcRingChart } from './ring-chart/ring-chart';
export { KcGaugeChart } from './gauge-chart/gauge-chart';
export { KcMonthCalendar, type MonthChangeEvent } from './month-calendar/month-calendar';
export { KcRankingTable, type SortChangeEvent } from './ranking-table/ranking-table';
export {
  KcDataTable,
  type DataTableSortChangeEvent,
  type DataTableSelectionChange,
} from './data-table/data-table';
export { KcWaterfallChart, type WaterfallStepEvent } from './waterfall-chart/waterfall-chart';
export {
  KcAlertList,
  KcAlertIconTpl,
  type AlertSelectEvent,
  type KcAlertIconContext,
  type KcAlertLinkContext,
} from './alert-list/alert-list';
export { KcFunnelChart } from './funnel-chart/funnel-chart';
export { KcScatterChart, type ScatterPointEvent } from './scatter-chart/scatter-chart';
export { KcHeatmap, type HeatmapCellEvent } from './heatmap/heatmap';
export { KcCohortMatrix } from './cohort-matrix/cohort-matrix';
export {
  KcTimetable,
  TIMETABLE_COMPACT_WIDTH,
  TIMETABLE_TABLE_HEADERS,
  type TimetableDensityInput,
  type TimetableEventClick,
} from './timetable/timetable';
export {
  KcPensumGrid,
  type PensumStatusStylesInput,
  type PensumSubjectClick,
} from './pensum-grid/pensum-grid';
export {
  KcCellTpl,
  KcCenterTpl,
  KcEmptyTpl,
  KcHeaderTpl,
  KcLegendItemTpl,
  KcToolbarTpl,
  KcTooltipTpl,
  type KcCellContext,
  type KcCenterContext,
  type KcEmptyContext,
  type KcHeaderContext,
  type KcLegendItemContext,
  type KcTooltipContext,
} from './core/templates';
export { KcPeriodPicker } from './period-picker/period-picker';
export type { VisibleRange } from './core/scroll';
