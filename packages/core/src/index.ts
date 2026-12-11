export * from './types.js';
export { KC_DEFAULTS, type KaiChartsDefaults } from './defaults.js';
export { KC_DEFAULT_PALETTE, KC_PALETTE_SIZE, seriesColor } from './palette.js';
export { createValueFormatter } from './format.js';
export { niceDomain, scaleLinear, tickStep, type NiceDomain } from './scale.js';
export {
  LABEL_ANGLE,
  estimateTextWidth,
  fitBottomLabels,
  round2,
  truncateLabel,
  visibleTickIndexes,
  wrapLabel,
  type BottomLabelFit,
} from './text.js';
export {
  barPath,
  computeBarLayout,
  type AxisTick,
  type BarEnd,
  type BarLayout,
  type BarLayoutOptions,
  type BarShape,
  type Line,
  type Rect,
  type ResolvedSeries,
  type TextAnchor,
  type ValueLabel,
} from './bar-layout.js';
export {
  barTooltip,
  categoryTooltip,
  isEmptyData,
  isLegendVisible,
  resolveSeries,
  toLegendItems,
  toggleHidden,
  type LegendItem,
  type TooltipRow,
  type TooltipState,
} from './bar-chart.js';
export {
  computeLineLayout,
  linePath,
  type CurveType,
  type LineLayout,
  type LineLayoutOptions,
  type LinePoint,
  type LineSeriesShape,
} from './line-layout.js';
export {
  computeRingLayout,
  type RingItem,
  type RingLayout,
  type RingLayoutOptions,
  type RingShape,
} from './ring-layout.js';
export { SIGN_COLORS, clamp, toneColor, type Tone } from './tone.js';
export { KC_TREND_FORMAT, describeTrend, type TrendDirection, type TrendView } from './trend.js';
export { buildProgressRows, type ProgressItem, type ProgressRowView } from './progress.js';
export {
  buildRankingRows,
  type RankingItem,
  type RankingOptions,
  type RankingRowView,
  type RankingSort,
} from './ranking.js';
export {
  VENEZUELA_MAP,
  VENEZUELA_STATES,
  VENEZUELA_VIEWBOX,
  buildMapModel,
  mapTooltipPlacement,
  mapTooltipRows,
  municipalityCount,
  normalizeRegionId,
  projectPoint,
  projectVenezuela,
  regionAnchor,
  resolveRegionId,
  type MapDatum,
  type MapLegend,
  type MapMarker,
  type MapMarkerView,
  type MapModel,
  type MapModelOptions,
  type MapProjection,
  type MapRegionGeometry,
  type MapRegionView,
  type RegionMapGeometry,
} from './venezuela-map.js';
export { STATE_MAPS, hasStateMap, loadStateMap, type StateMapInfo } from './state-map.js';
export {
  CNE_MUNICIPALITY_CODES,
  CNE_STATE_CODES,
  INE_MUNICIPALITY_CODES,
  INE_STATE_CODES,
  cleanRegionName,
  regionFromCode,
  type RegionCodeMatch,
  type RegionCodeScheme,
  type RegionLevel,
} from './region-codes.js';
export {
  buildMonthGrid,
  monthTitle,
  shiftMonth,
  weekdayLabels,
  type CalendarDayView,
  type CalendarDot,
  type CalendarEvent,
  type CalendarKind,
  type CalendarKindView,
  type MonthGrid,
  type MonthGridOptions,
} from './calendar.js';
export {
  buildTableModel,
  type TableCellView,
  type TableColumn,
  type TableHeaderView,
  type TableModel,
  type TableOptions,
  type TableRow,
  type TableRowView,
} from './ranking-table.js';
export {
  buildDataTableModel,
  dataTableCsv,
  formatDataTableCell,
  nextDataTableSort,
  sortDataTableRows,
  type DataTableAlign,
  type DataTableCellView,
  type DataTableColumn,
  type DataTableColumnType,
  type DataTableHeaderView,
  type DataTableModel,
  type DataTableOptions,
  type DataTablePageView,
  type DataTableRow,
  type DataTableRowView,
  type DataTableSort,
  type DataTableSortDirection,
} from './data-table.js';
export {
  WATERFALL_COLORS,
  computeWaterfallLayout,
  waterfallTooltipRows,
  type WaterfallColors,
  type WaterfallConnector,
  type WaterfallLayout,
  type WaterfallLayoutOptions,
  type WaterfallStepKind,
  type WaterfallStepView,
} from './waterfall-layout.js';
export {
  PERIOD_PRESETS,
  PERIOD_PRESET_LABELS,
  currentPeriod,
  detectPeriodPreset,
  isoWeek,
  parseIsoDate,
  periodDays,
  periodError,
  periodLabel,
  periodRange,
  shiftPeriod,
  toIsoDate,
  type PeriodChange,
  type PeriodOptions,
  type PeriodPreset,
  type PeriodValue,
} from './period.js';
export {
  computeFunnelLayout,
  funnelTooltipRows,
  type FunnelAlign,
  type FunnelDelta,
  type FunnelDeltaKind,
  type FunnelLayout,
  type FunnelLayoutOptions,
  type FunnelStep,
  type FunnelStepView,
} from './funnel-layout.js';
