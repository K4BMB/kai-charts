import { BarLayout, BarShape, ResolvedSeries } from './bar-layout.js';
import { seriesColor } from './palette.js';
import { partialTooltipRow } from './partial.js';
import { ChartSeries, ValueFormatter } from './types.js';

/** Legend entry. `hidden` marks a series the user toggled off. */
export interface LegendItem {
  name: string;
  color: string;
  hidden?: boolean;
  /**
   * Swatch: a bar marker (`tick` or `diamond`), the partial categories (`hatch` for bars,
   * `dashed-hollow` for lines: dashed with a hollow dot, like the stroke), a `dashed`/`dotted`
   * series, the projection (`dotted-hollow`); a square otherwise.
   */
  shape?: 'tick' | 'diamond' | 'hatch' | 'dashed' | 'dotted' | 'dashed-hollow' | 'dotted-hollow';
  /** Informative entry (e.g. «Parcial»): drawn, but it does not toggle anything. */
  info?: boolean;
}

/** Where the legend goes: above or under the plot, or nowhere. */
export type LegendPosition = 'top' | 'bottom' | 'none';
/** How the legend items line up. */
export type LegendAlign = 'start' | 'center' | 'end';
/** Shape of the series swatches (marker, partial and goal swatches keep theirs). */
export type LegendMarker = 'square' | 'circle' | 'line';

export interface TooltipRow {
  name: string;
  value: string;
  /** Swatch color; omit for informational rows (e.g. a capital name). */
  color?: string;
  active?: boolean;
}

/** Tooltip anchored at `(x, y)` in px, relative to the chart plot wrapper. */
export interface TooltipState {
  x: number;
  y: number;
  placement: 'top' | 'right' | 'left';
  title: string;
  rows: TooltipRow[];
  /**
   * What the tooltip describes, as an index into the chart's input: the category (bars, lines,
   * annotation flags, heatmap column), the step (waterfall, funnel), the item (ring), the point
   * in its series (scatter), the datum in `data` or the marker in `markers` (maps).
   */
  index?: number;
}

/** What `tooltipRows` receives: the title, the library's rows and the index (`TooltipState.index`). */
export interface TooltipRowsContext {
  title: string;
  rows: TooltipRow[];
  index?: number;
}

/**
 * Consumer hook over the rows of a tooltip (`tooltipRows` input): returns the rows to show, in
 * the library's own look (`Nombre = valor`). Spread `context.rows` to add to them; `context.index`
 * says which category, step, item or point it is (two categories may share a title).
 */
export type TooltipRowsFn = (context: TooltipRowsContext) => TooltipRow[];

/** Consumer text of a legend item (`legendFormat` input): `Masivo · 99 %`. */
export type LegendFormatFn = (item: LegendItem, index: number) => string;

/** `state` with its rows replaced by `fn`, when there is one. Never returns `undefined` rows. */
export function applyTooltipRows(state: TooltipState, fn: TooltipRowsFn | undefined): TooltipState {
  if (!fn) return state;
  const rows = fn({ title: state.title, rows: state.rows, index: state.index });
  return { ...state, rows: Array.isArray(rows) ? rows : state.rows };
}

/** No categories, or every value of every series is `null`/`undefined`. Zeros are data. */
export function isEmptyData(
  categories: readonly string[],
  series: readonly ChartSeries[],
): boolean {
  return categories.length === 0 || !series.some((s) => s.data.some((value) => value != null));
}

/** Assigns palette colors and drops the series hidden through the legend. */
export function resolveSeries(
  series: readonly ChartSeries[],
  hiddenNames: ReadonlySet<string> = new Set(),
): ResolvedSeries[] {
  return series
    .map((s, index) => ({
      index,
      name: s.name,
      color: seriesColor(index, s.color),
      data: s.data,
      ...(s.fill ? { fill: s.fill } : {}),
      ...(s.gradient ? { gradient: s.gradient } : {}),
      ...(s.dash ? { dash: s.dash } : {}),
      ...(s.forecastFrom !== undefined ? { forecastFrom: s.forecastFrom } : {}),
    }))
    .filter((s) => !hiddenNames.has(s.name));
}

export function toLegendItems(
  series: readonly ChartSeries[],
  hiddenNames: ReadonlySet<string> = new Set(),
): LegendItem[] {
  return series.map((s, i) => ({
    name: s.name,
    color: seriesColor(i, s.color),
    hidden: hiddenNames.has(s.name),
    // A dashed or dotted series shows the same stroke in its swatch (lines only).
    ...(s.dash === 'dashed' ? { shape: 'dashed' as const } : {}),
    ...(s.dash === 'dotted' ? { shape: 'dotted' as const } : {}),
  }));
}

/** `'auto'` shows the legend only when there is something to tell apart (2+ series). */
export function isLegendVisible(mode: boolean | 'auto', seriesCount: number): boolean {
  return mode === 'auto' ? seriesCount > 1 : mode;
}

/** Toggles a series name in the hidden set, returning a new set. */
export function toggleHidden(hidden: ReadonlySet<string>, name: string): Set<string> {
  const next = new Set(hidden);
  if (next.has(name)) next.delete(name);
  else next.add(name);
  return next;
}

/** Tooltip for a hovered/focused bar: every visible series of that category, the bar marked. */
export function barTooltip(
  layout: BarLayout,
  series: readonly ResolvedSeries[],
  bar: BarShape,
  format: ValueFormatter,
  partialRowName?: string,
): TooltipState {
  // The active row takes the bar color (it differs from the series color with colorBySign).
  const rows = [
    ...categoryRows(series, bar.categoryIndex, bar.seriesIndex, format).map((row) =>
      row.active ? { ...row, color: bar.color } : row,
    ),
    // Markers of the category (e.g. `p90 = 9,8 min`) follow the series.
    ...layout.markers
      .filter((m) => m.categoryIndex === bar.categoryIndex)
      .map((m) => ({ name: m.name, value: m.valueText, color: m.color })),
    // A partial category says so (`Estado = Parcial · corte 14:00`).
    ...(bar.partial ? [partialTooltipRow(layout.partialLabel, partialRowName)] : []),
  ];
  if (layout.horizontal) {
    const end = bar.x + bar.w;
    return {
      x: end,
      y: bar.y + bar.h / 2,
      placement: end > layout.width * 0.7 ? 'left' : 'right',
      title: bar.category,
      rows,
      index: bar.categoryIndex,
    };
  }
  // Near the left and right edges (first and last categories, e.g. a partial «today») the bubble
  // opens sideways so it stays inside the chart.
  const center = bar.x + bar.w / 2;
  const placement = edgeTooltipPlacement(center, layout.width);
  const x = placement === 'top' ? center : placement === 'left' ? bar.x : bar.x + bar.w;
  return { x, y: bar.y, placement, title: bar.category, rows, index: bar.categoryIndex };
}

/**
 * Tooltip placement for an anchor `x` px into a chart `width` px wide: sideways near the left and
 * right edges (the outer 20 %) so the bubble stays inside the chart, `top` elsewhere.
 */
export function edgeTooltipPlacement(x: number, width: number): 'top' | 'right' | 'left' {
  if (!(width > 0)) return 'top';
  if (x < width * 0.2) return 'right';
  if (x > width * 0.8) return 'left';
  return 'top';
}

/** Tooltip for a line-chart point (or any category-aligned shape): all series at that category. */
export function categoryTooltip(
  series: readonly ResolvedSeries[],
  categoryIndex: number,
  activeSeriesIndex: number,
  title: string,
  x: number,
  y: number,
  format: ValueFormatter,
  /** Chart width: near its edges the bubble opens sideways (`top` when omitted). */
  width?: number,
): TooltipState {
  return {
    x,
    y,
    placement: width === undefined ? 'top' : edgeTooltipPlacement(x, width),
    title,
    rows: categoryRows(series, categoryIndex, activeSeriesIndex, format),
    index: categoryIndex,
  };
}

/** Index of the category center nearest to `px` (`null` without centers). */
export function nearestCategoryIndex(centers: readonly number[], px: number): number | null {
  let best: number | null = null;
  let bestD = Infinity;
  centers.forEach((c, i) => {
    const d = Math.abs(c - px);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/**
 * `tooltipShared`: one tooltip for the whole category (every visible series, no active row),
 * anchored at the category center and the top of its shapes.
 */
export function sharedCategoryTooltip(
  series: readonly ResolvedSeries[],
  categoryIndex: number,
  title: string,
  x: number,
  y: number,
  format: ValueFormatter,
  width?: number,
): TooltipState {
  return categoryTooltip(series, categoryIndex, -1, title, x, y, format, width);
}

function categoryRows(
  series: readonly ResolvedSeries[],
  categoryIndex: number,
  activeSeriesIndex: number,
  format: ValueFormatter,
): TooltipRow[] {
  return series.map((s) => {
    const value = s.data[categoryIndex];
    return {
      name: s.name,
      value: value == null ? '—' : format(value),
      color: s.color,
      active: s.index === activeSeriesIndex,
    };
  });
}

/** Legend entries of bar markers (after the series); toggled by name like a series. */
export function toMarkerLegendItems(
  markers: readonly { name: string; color?: string; shape?: 'tick' | 'diamond' }[],
  hiddenNames: ReadonlySet<string> = new Set(),
): LegendItem[] {
  return markers.map((m) => ({
    name: m.name,
    color: m.color ?? 'var(--kc-marker, var(--kc-text, currentColor))',
    hidden: hiddenNames.has(m.name),
    shape: m.shape ?? 'tick',
  }));
}
