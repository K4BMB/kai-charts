// Everything from the headless core (types, layouts, helpers) is re-exported so React apps
// only need to import from 'kai-charts-react'.
export * from 'kai-charts-core';
export { KaiChartsProvider, useKaiChartsConfig, type KaiChartsConfig } from './config';
export type { KaiChartsProviderConfig, KaiChartsProviderProps } from './config';
export { useContainerWidth } from './use-container-width';
export { Legend, type LegendProps } from './legend';
export { Tooltip, type TooltipProps } from './tooltip';
export {
  AnnotationList,
  Annotations,
  annotationTooltip,
  type AnnotationsProps,
} from './annotations';
export { ChartTable, type ChartTableProps } from './chart-table';
export { ChartState, type ChartStateProps } from './chart-state';
export { BarChart, type BarChartProps } from './bar-chart';
export { Trend, type TrendProps } from './trend';
export { KpiCard, type KpiCardProps } from './kpi-card';
export { ProgressList, type ProgressListProps } from './progress-list';
export { RankingList, type RankingListProps } from './ranking-list';
export { AlertList, type AlertListProps, type AlertSelectEvent } from './alert-list';
export { VenezuelaMap, type MapRegionClickEvent, type VenezuelaMapProps } from './venezuela-map';
export { StateMap, useStateMap, type StateMapProps, type StateMapStatus } from './state-map';
export { LineChart, type LineChartProps } from './line-chart';
export { RingChart, type RingChartProps } from './ring-chart';
export { GaugeChart, type GaugeChartProps } from './gauge-chart';
export { MonthCalendar, type MonthCalendarProps, type MonthChangeEvent } from './month-calendar';
export {
  RankingTable,
  type RankingTableProps,
  type SortChangeEvent,
  type SortDirection,
} from './ranking-table';
export type { VisibleRange } from './scroll-axis';
export {
  DataTable,
  type DataTableProps,
  type DataTableSortChangeEvent,
  type DataTableSelectionChange,
} from './data-table';
export {
  WaterfallChart,
  type WaterfallChartProps,
  type WaterfallStepEvent,
} from './waterfall-chart';
export { FunnelChart, type FunnelChartProps } from './funnel-chart';
export { ScatterChart, type ScatterChartProps, type ScatterPointEvent } from './scatter-chart';
export { Heatmap, type HeatmapProps, type HeatmapCellEvent } from './heatmap';
export { CohortMatrix, type CohortMatrixProps } from './cohort-matrix';
export {
  Timetable,
  COMPACT_BREAKPOINT_PX,
  type TimetableProps,
  type TimetableDensityProp,
  type TimetableEventClickEvent,
} from './timetable';
export { PensumGrid, type PensumGridProps, type PensumSubjectClickEvent } from './pensum-grid';
export type {
  RenderCell,
  RenderCenter,
  RenderEmpty,
  RenderHeader,
  RenderLegendItem,
  RenderTooltip,
} from './templates';
export { PeriodPicker, type PeriodPickerProps } from './period-picker';

// Component styles. Vite extracts them to `dist/kai-charts-react.css`; consumers import
// 'kai-charts-react/styles.css' once (tokens are optional: 'kai-charts-core/styles/tokens.css').
import './styles.css';
