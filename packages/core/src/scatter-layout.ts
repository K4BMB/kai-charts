import type { AxisTick, Line, Rect } from './bar-layout.js';
import { edgeTooltipPlacement, type TooltipRow, type TooltipState } from './bar-chart.js';
import { seriesColor } from './palette.js';
import { layoutReferenceLines, type ReferenceLine, type ReferenceLineView } from './reference.js';
import { niceDomain, scaleLinear } from './scale.js';
import { estimateTextWidth, round2 } from './text.js';
import type { ValueFormatter } from './types.js';

/** A point of a scatter series: `x` is a number or an ISO date (`xType: 'date'`). */
export interface ScatterPoint {
  x: number | string;
  y: number;
  /** Drives the radius (area-proportional); omit for a fixed radius. */
  size?: number;
  id?: string;
  /** Tooltip title instead of the formatted `x`. */
  label?: string;
  /** Key into `shapeBy` (§5): the point draws that shape instead of the series shape. */
  shapeKey?: string;
}

export type ScatterShape = 'circle' | 'square' | 'triangle' | 'diamond';
export const SCATTER_SHAPES: readonly ScatterShape[] = ['circle', 'square', 'triangle', 'diamond'];

export interface ScatterSeries {
  name: string;
  color?: string;
  /** Assigned in order (`SCATTER_SHAPES`) when omitted, so series differ without color. */
  shape?: ScatterShape;
  points: readonly ScatterPoint[];
}

export type ScatterScale = 'linear' | 'log';
export type ScatterXType = 'number' | 'date';

export interface ScatterLayoutOptions {
  width: number;
  height: number;
  series: readonly ScatterSeries[];
  /** Series hidden by name (legend toggles). */
  hiddenNames?: ReadonlySet<string>;
  xType?: ScatterXType;
  xScale?: ScatterScale;
  yScale?: ScatterScale;
  xTicks?: readonly number[];
  yTicks?: readonly number[];
  xDomain?: readonly [number, number];
  yDomain?: readonly [number, number];
  /**
   * Linear axes (R9): `true` forces zero into both domains (as `LineChart`); `false` fits the
   * data range with nice ticks and one tick step of padding at each end (a cloud of 10–20 is not
   * squashed over an empty 0–10 band). Omitted = the nice domain of the data as before (no
   * padding, zero only when the data reach it). `xDomain` / `yDomain` still win; log axes ignore it.
   */
  includeZero?: boolean;
  /**
   * Shape per `ScatterPoint.shapeKey` (§5): colour = series (cohort), shape = key (status). A
   * point whose key is missing keeps the series shape. Sets `shapeLegend` on the layout.
   */
  shapeBy?: Record<string, ScatterShape> | null;
  /** Formats x (numbers, or timestamps when `xType: 'date'`). */
  xFormat: ValueFormatter;
  yFormat: ValueFormatter;
  /** Formats `size` in the tooltip (default `yFormat`). */
  sizeFormat?: ValueFormatter;
  /** Minimum and maximum radius in px (default `[3, 12]`). */
  sizeRangePx?: readonly [number, number];
  showMedian?: boolean;
  referenceLines?: readonly ReferenceLine[];
  fontSize?: number;
  /** `Mediana Ciudadano = 30 min` */
  medianLabel?: (series: string, valueText: string) => string;
  /** `1 punto con valor 0 no se dibuja en escala logarítmica` */
  excludedNote?: (count: number) => string;
  /** Short date format for the x ticks when `xType: 'date'` (default: day and month). */
  dateFormat?: (timestamp: number) => string;
}

export interface ScatterPointShape {
  key: string;
  seriesIndex: number;
  pointIndex: number;
  series: string;
  shape: ScatterShape;
  color: string;
  x: number;
  y: number;
  r: number;
  /** Path of the marker (`null` for circles: draw `<circle>`). */
  d: string | null;
  /** Original values. */
  xValue: number;
  yValue: number;
  size: number | undefined;
  xText: string;
  yText: string;
  sizeText: string | null;
  ariaLabel: string;
  point: ScatterPoint;
}

export interface ScatterSeriesView {
  key: string;
  index: number;
  name: string;
  color: string;
  shape: ScatterShape;
  /** Points drawn (excluded ones are not counted). */
  count: number;
  hidden: boolean;
}

export interface ScatterMedian {
  key: string;
  seriesIndex: number;
  value: number;
  valueText: string;
  text: string;
  color: string;
  y: number;
  x1: number;
  x2: number;
  textX: number;
  textY: number;
}

export interface ScatterExcluded {
  seriesIndex: number;
  pointIndex: number;
  point: ScatterPoint;
  /** `x` (non-positive on a log x axis) or `y`. */
  axis: 'x' | 'y';
}

export interface ScatterLayout {
  width: number;
  height: number;
  plot: Rect;
  points: ScatterPointShape[];
  series: ScatterSeriesView[];
  xTicks: AxisTick[];
  yTicks: AxisTick[];
  gridLines: Line[];
  axisLine: Line;
  medians: ScatterMedian[];
  referenceLines: ReferenceLineView[];
  /** Points with a non-positive value on a log axis (not drawn, still in the table). */
  excluded: ScatterExcluded[];
  /** Note under the chart (`null` when nothing was excluded). */
  excludedNote: string | null;
  xDomain: [number, number];
  yDomain: [number, number];
  xScale: ScatterScale;
  yScale: ScatterScale;
  /** Radius legend: min and max size with their radii (`null` without sizes). */
  sizeLegend: { min: number; max: number; minR: number; maxR: number } | null;
  /** Shape legend (`shapeBy` keys in their order), or `null` without `shapeBy`. */
  shapeLegend: { key: string; shape: ScatterShape }[] | null;
}

const PAD = 10;
const TICK_GAP = 6;
const DEFAULT_SIZE_RANGE: readonly [number, number] = [3, 12];
const MEDIAN_FORMAT = (series: string, value: string) => `Mediana ${series} = ${value}`;
const EXCLUDED_NOTE = (n: number) =>
  n === 1
    ? '1 punto con valor ≤ 0 no se dibuja en escala logarítmica'
    : `${n} puntos con valor ≤ 0 no se dibujan en escala logarítmica`;

/** ISO date (`YYYY-MM-DD` or full ISO) or number → timestamp / number. */
export function scatterX(value: number | string, xType: ScatterXType): number {
  if (typeof value === 'number') return value;
  if (xType === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    const t = Date.parse(value);
    return Number.isNaN(t) ? NaN : t;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
}

/** Median of a non-empty list. */
export function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Powers of ten that cover `[min, max]` (both > 0). */
export function logTicks(min: number, max: number): number[] {
  const lo = Math.floor(Math.log10(min));
  const hi = Math.ceil(Math.log10(max));
  const ticks: number[] = [];
  for (let e = lo; e <= hi; e++) ticks.push(10 ** e);
  return ticks;
}

/** SVG path of a marker centered at (x, y) with "radius" r (same area feel as the circle). */
export function markerPath(shape: ScatterShape, x: number, y: number, r: number): string | null {
  const f = (n: number) => round2(n);
  switch (shape) {
    case 'square': {
      const s = r * 0.886; // same area as the circle
      return `M${f(x - s)} ${f(y - s)}h${f(2 * s)}v${f(2 * s)}h${f(-2 * s)}Z`;
    }
    case 'triangle': {
      const s = r * 1.3;
      return `M${f(x)} ${f(y - s)}L${f(x + s * 0.866)} ${f(y + s / 2)}L${f(x - s * 0.866)} ${f(y + s / 2)}Z`;
    }
    case 'diamond': {
      const s = r * 1.25;
      return `M${f(x)} ${f(y - s)}L${f(x + s)} ${f(y)}L${f(x)} ${f(y + s)}L${f(x - s)} ${f(y)}Z`;
    }
    default:
      return null;
  }
}

function domainOf(
  values: number[],
  scale: ScatterScale,
  fixed: readonly [number, number] | undefined,
  ticks: readonly number[] | undefined,
  count: number,
  includeZero?: boolean,
): { domain: [number, number]; ticks: number[] } {
  const positive = scale === 'log' ? values.filter((v) => v > 0) : values;
  const min = fixed?.[0] ?? (positive.length ? Math.min(...positive) : scale === 'log' ? 1 : 0);
  const max = fixed?.[1] ?? (positive.length ? Math.max(...positive) : scale === 'log' ? 10 : 1);
  if (scale === 'log') {
    const lo = fixed ? min : 10 ** Math.floor(Math.log10(Math.max(min, Number.MIN_VALUE)));
    const hi = fixed ? max : 10 ** Math.ceil(Math.log10(Math.max(max, lo * 10)));
    const t = ticks ? ticks.filter((v) => v > 0) : logTicks(lo, hi);
    return { domain: [lo, hi], ticks: t };
  }
  if (fixed) {
    const t = ticks ? [...ticks] : niceDomain(min, max, count, false, false).ticks;
    return { domain: [min, max], ticks: t.filter((v) => v >= min && v <= max) };
  }
  if (includeZero === false && positive.length) {
    // R9: the data range padded by one tick step at each end, then made nice again.
    const step = niceDomain(min, max, count, false, false).step;
    const nice = niceDomain(min - step, max + step, count, false, false);
    return { domain: [nice.min, nice.max], ticks: ticks ? [...ticks] : nice.ticks };
  }
  const nice = niceDomain(min, max, count, false, includeZero === true);
  return { domain: [nice.min, nice.max], ticks: ticks ? [...ticks] : nice.ticks };
}

function scaleOf(domain: [number, number], scale: ScatterScale, r0: number, r1: number) {
  if (scale === 'log') {
    const lin = scaleLinear(Math.log10(domain[0]), Math.log10(domain[1]), r0, r1);
    return (v: number) => lin(Math.log10(v));
  }
  return scaleLinear(domain[0], domain[1], r0, r1);
}

const DATE_FORMAT = (timestamp: number) =>
  new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(timestamp),
  );

/** Geometry of a scatter chart: points, axes, medians, references and excluded values. */
export function computeScatterLayout(o: ScatterLayoutOptions): ScatterLayout {
  const xType = o.xType ?? 'number';
  const xScale = o.xScale ?? 'linear';
  const yScale = o.yScale ?? 'linear';
  const fontSize = o.fontSize ?? 12;
  const hidden = o.hiddenNames ?? new Set<string>();
  const [minR, maxR] = o.sizeRangePx ?? DEFAULT_SIZE_RANGE;
  const excludedNote = o.excludedNote ?? EXCLUDED_NOTE;
  const medianLabel = o.medianLabel ?? MEDIAN_FORMAT;
  const dateFormat = o.dateFormat ?? DATE_FORMAT;
  const shapeBy = o.shapeBy ?? null;

  const seriesViews: ScatterSeriesView[] = o.series.map((s, index) => ({
    key: `s${index}`,
    index,
    name: s.name,
    color: seriesColor(index, s.color),
    shape: s.shape ?? SCATTER_SHAPES[index % SCATTER_SHAPES.length],
    count: 0,
    hidden: hidden.has(s.name),
  }));

  // 1. Parse and classify every point of the visible series.
  type Raw = { si: number; pi: number; x: number; y: number; size?: number; point: ScatterPoint };
  const raw: Raw[] = [];
  const excluded: ScatterExcluded[] = [];
  o.series.forEach((s, si) => {
    if (seriesViews[si].hidden) return;
    s.points.forEach((p, pi) => {
      const x = scatterX(p.x, xType);
      const y = p.y;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (yScale === 'log' && y <= 0) {
        excluded.push({ seriesIndex: si, pointIndex: pi, point: p, axis: 'y' });
        return;
      }
      if (xScale === 'log' && x <= 0) {
        excluded.push({ seriesIndex: si, pointIndex: pi, point: p, axis: 'x' });
        return;
      }
      raw.push({ si, pi, x, y, size: p.size, point: p });
    });
  });

  // 2. Domains and ticks.
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const xd = domainOf(
    xs,
    xScale,
    o.xDomain,
    o.xTicks,
    Math.max(3, Math.floor(o.width / 90)),
    o.includeZero,
  );
  const yd = domainOf(ys, yScale, o.yDomain, o.yTicks, 5, o.includeZero);
  const xTexts = xd.ticks.map((v) => (xType === 'date' ? dateFormat(v) : o.xFormat(v)));
  const yTexts = yd.ticks.map((v) => o.yFormat(v));
  const left = Math.max(...yTexts.map((t) => estimateTextWidth(t, fontSize)), 0) + TICK_GAP + 2;
  const bottom = fontSize + TICK_GAP + PAD;
  const plot: Rect = {
    x: round2(left),
    y: PAD + maxR,
    w: Math.max(1, o.width - left - PAD - maxR),
    h: Math.max(1, o.height - PAD - maxR - bottom),
  };
  const xOf = scaleOf(xd.domain, xScale, plot.x, plot.x + plot.w);
  const yOf = scaleOf(yd.domain, yScale, plot.y + plot.h, plot.y);

  // 3. Sizes: radius proportional to the square root of `size` (area), within the range.
  const sizes = raw.map((p) => p.size).filter((s): s is number => typeof s === 'number' && s > 0);
  const sMin = sizes.length ? Math.min(...sizes) : 0;
  const sMax = sizes.length ? Math.max(...sizes) : 0;
  const rOf = (size: number | undefined) => {
    if (typeof size !== 'number' || !(size > 0) || sMax === sMin) return sizes.length ? maxR : minR;
    const t = (Math.sqrt(size) - Math.sqrt(sMin)) / (Math.sqrt(sMax) - Math.sqrt(sMin));
    return round2(minR + t * (maxR - minR));
  };
  const sizeFormat = o.sizeFormat ?? o.yFormat;

  // 4. Points.
  const points: ScatterPointShape[] = raw.map((p) => {
    const view = seriesViews[p.si];
    view.count++;
    const x = round2(xOf(p.x));
    const y = round2(yOf(p.y));
    const r = rOf(p.size);
    const xText = p.point.label ?? (xType === 'date' ? dateFormat(p.x) : o.xFormat(p.x));
    const yText = o.yFormat(p.y);
    const sizeText = typeof p.size === 'number' ? sizeFormat(p.size) : null;
    const shape =
      (p.point.shapeKey !== undefined ? shapeBy?.[p.point.shapeKey] : undefined) ?? view.shape;
    return {
      key: `${p.si}-${p.pi}`,
      seriesIndex: p.si,
      pointIndex: p.pi,
      series: view.name,
      shape,
      color: view.color,
      x,
      y,
      r,
      d: markerPath(shape, x, y, r),
      xValue: p.x,
      yValue: p.y,
      size: p.size,
      xText,
      yText,
      sizeText,
      ariaLabel: `${view.name}, ${xText}: ${yText}${sizeText ? ` (${sizeText})` : ''}`,
      point: p.point,
    };
  });

  // 5. Axes.
  const xTicks: AxisTick[] = xd.ticks.map((v, i) => ({
    key: `x-${i}`,
    x: round2(xOf(v)),
    y: round2(plot.y + plot.h + TICK_GAP + fontSize),
    anchor: 'middle',
    label: xTexts[i],
    title: xTexts[i],
  }));
  const yTicks: AxisTick[] = yd.ticks.map((v, i) => ({
    key: `y-${i}`,
    x: round2(plot.x - TICK_GAP),
    y: round2(yOf(v)),
    anchor: 'end',
    label: yTexts[i],
    title: yTexts[i],
  }));
  const gridLines: Line[] = yd.ticks.map((v, i) => ({
    key: `g-${i}`,
    x1: plot.x,
    y1: round2(yOf(v)),
    x2: round2(plot.x + plot.w),
    y2: round2(yOf(v)),
  }));
  const axisLine: Line = {
    key: 'axis',
    x1: plot.x,
    y1: round2(plot.y + plot.h),
    x2: round2(plot.x + plot.w),
    y2: round2(plot.y + plot.h),
  };

  // 6. Medians per visible series (over the drawn points).
  const medians: ScatterMedian[] = [];
  if (o.showMedian) {
    for (const view of seriesViews) {
      const values = raw.filter((p) => p.si === view.index).map((p) => p.y);
      if (!values.length) continue;
      const value = median(values);
      const valueText = o.yFormat(value);
      const y = round2(yOf(value));
      medians.push({
        key: `m-${view.index}`,
        seriesIndex: view.index,
        value,
        valueText,
        text: medianLabel(view.name, valueText),
        color: view.color,
        y,
        x1: plot.x,
        x2: round2(plot.x + plot.w),
        textX: round2(plot.x + plot.w),
        textY: round2(y - 6),
      });
    }
  }

  const referenceLines = layoutReferenceLines(o.referenceLines, {
    plot,
    horizontal: false,
    toPx: (v) => (yScale === 'log' && v <= 0 ? plot.y + plot.h : round2(yOf(v))),
    format: o.yFormat,
    width: o.width,
    fontSize,
  });

  return {
    width: o.width,
    height: o.height,
    plot,
    points,
    series: seriesViews,
    xTicks,
    yTicks,
    gridLines,
    axisLine,
    medians,
    referenceLines,
    excluded,
    excludedNote: excluded.length ? excludedNote(excluded.length) : null,
    xDomain: xd.domain,
    yDomain: yd.domain,
    xScale,
    yScale,
    sizeLegend: sizes.length ? { min: sMin, max: sMax, minR: rOf(sMin), maxR: rOf(sMax) } : null,
    shapeLegend: shapeBy ? Object.entries(shapeBy).map(([key, shape]) => ({ key, shape })) : null,
  };
}

export interface ScatterHit {
  point: ScatterPointShape;
  /** Other points within 4 px of the hit (`y 3 más`). */
  others: number;
}

/** Nearest drawn point to (px, py) within `radius` px, with the count of neighbours under 4 px. */
export function nearestScatterPoint(
  layout: ScatterLayout,
  px: number,
  py: number,
  radius = 12,
): ScatterHit | null {
  let best: ScatterPointShape | null = null;
  let bestD = radius * radius;
  for (const p of layout.points) {
    const dx = p.x - px;
    const dy = p.y - py;
    const d = dx * dx + dy * dy;
    if (d <= bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return null;
  const b = best;
  let others = 0;
  for (const p of layout.points) {
    if (p === b) continue;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    if (dx * dx + dy * dy <= 16) others++;
  }
  return { point: b, others };
}

/** Tooltip of a point: series, x, y and size rows; `y N más` when neighbours overlap. */
export function scatterTooltip(
  layout: ScatterLayout,
  hit: ScatterHit,
  texts: { xHeader: string; valueHeader: string; sizeHeader: string; more: (n: number) => string },
): TooltipState {
  const p = hit.point;
  const rows: TooltipRow[] = [
    { name: texts.xHeader, value: p.xText, active: false },
    { name: texts.valueHeader, value: p.yText, color: p.color, active: true },
  ];
  if (p.sizeText !== null) rows.push({ name: texts.sizeHeader, value: p.sizeText, active: false });
  if (hit.others > 0) rows.push({ name: texts.more(hit.others), value: '', active: false });
  return {
    x: p.x,
    y: p.y - p.r,
    placement: edgeTooltipPlacement(p.x, layout.width),
    title: p.series,
    rows,
    index: p.pointIndex,
  };
}
