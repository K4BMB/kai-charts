import { AxisTick, Line, Rect, ResolvedSeries, ValueLabel } from './bar-layout.js';
import { niceDomain, scaleLinear } from './scale.js';
import {
  clampLabelX,
  estimateTextWidth,
  fitBottomLabels,
  round2,
  truncateLabel,
  visibleTickIndexes,
} from './text.js';
import { ChartValue, ValueFormatter } from './types.js';
import {
  consecutiveRuns,
  layoutReferenceLines,
  referenceBandRanges,
  referenceValues,
  type BandRange,
  type ReferenceBand,
  type ReferenceLine,
  type ReferenceLineView,
} from './reference.js';

export type CurveType = 'linear' | 'smooth';

export interface LineLayoutOptions {
  width: number;
  height: number;
  categories: readonly string[];
  series: readonly ResolvedSeries[];
  format: ValueFormatter;
  /** Formatter of the value-axis ticks only (default `format`): compact amounts on the axis. */
  axisFormat?: ValueFormatter;
  /** `smooth` = monotone cubic (no overshoot between points). Default `linear`. */
  curve?: CurveType;
  /** Fill the area between each line and the baseline. */
  area?: boolean;
  /** Force the value axis to include zero (default). `false` zooms into the data range. */
  includeZero?: boolean;
  showValueAxis?: boolean;
  showCategoryAxis?: boolean;
  /** Print the last value of each series next to its last point. */
  showEndValues?: boolean;
  pointRadius?: number;
  fontSize?: number;
  /** Goals or limits drawn across the plot; the value axis always includes them. */
  referenceLines?: readonly ReferenceLine[];
  /** Series that acts as «expected» and its tolerance: a band around it. */
  reference?: ReferenceBand | null;
  /** N consecutive points of a series outside the band are joined by an alert segment. */
  consecutiveAlert?: number | null;
}

/** Band around the reference series (`ranges[i]` is `null` where the reference is missing). */
export interface LineBand {
  seriesIndex: number;
  color: string;
  /** Translucent area; `null` when no stretch of two or more points has a reference. */
  d: string | null;
  ranges: (BandRange | null)[];
}

/** Sustained alert: `from`…`to` (category indexes) of one series, all outside the band. */
export interface LineAlert {
  key: string;
  seriesIndex: number;
  from: number;
  to: number;
  d: string;
}

export interface LinePoint {
  key: string;
  seriesIndex: number;
  categoryIndex: number;
  series: string;
  category: string;
  value: number;
  valueLabel: string;
  ariaLabel: string;
  color: string;
  x: number;
  y: number;
  /** Outside the reference band (never for the reference series itself). */
  outside: boolean;
}

export interface LineSeriesShape {
  key: string;
  seriesIndex: number;
  name: string;
  color: string;
  /** Line path; gaps (`null` values) split it into several `M…` runs. */
  d: string;
  /** Closed area path down to the baseline, or `null` when `area` is off. */
  areaD: string | null;
  points: LinePoint[];
}

export interface LineLayout {
  width: number;
  height: number;
  plot: Rect;
  series: LineSeriesShape[];
  gridLines: Line[];
  valueTicks: AxisTick[];
  categoryTicks: AxisTick[];
  /** Baseline: zero when it is inside the domain, otherwise the bottom of the plot. */
  axisLine: Line;
  endLabels: ValueLabel[];
  baselineY: number;
  referenceLines: ReferenceLineView[];
  band: LineBand | null;
  /** Category indexes where some series is outside the band, ascending. */
  outsideIndexes: number[];
  alerts: LineAlert[];
}

const PAD = 10;
const TICK_GAP = 6;

/** Pure layout for the line chart (one or more series over shared categories). */
export function computeLineLayout(o: LineLayoutOptions): LineLayout {
  const fontSize = o.fontSize ?? 12;
  const pointRadius = o.pointRadius ?? 3;
  const showValueAxis = o.showValueAxis ?? true;
  const showCategoryAxis = o.showCategoryAxis ?? true;
  const includeZero = o.includeZero ?? true;
  const curve = o.curve ?? 'linear';
  const { categories, series, format } = o;
  const n = categories.length;

  // 1. Domain
  let min = Infinity;
  let max = -Infinity;
  let integer = true;
  for (const s of series) {
    for (const value of s.data) {
      if (!isFiniteValue(value)) continue;
      min = Math.min(min, value);
      max = Math.max(max, value);
      if (!Number.isInteger(value)) integer = false;
    }
  }
  // The band (reference ± tolerance) and the reference lines share the value scale.
  const refSeries = o.reference
    ? series.find((s) =>
        typeof o.reference!.series === 'number'
          ? s.index === o.reference!.series
          : s.name === o.reference!.series,
      )
    : undefined;
  const ranges = refSeries ? referenceBandRanges(o.reference!, refSeries.data) : [];
  const extra = [
    ...referenceValues(o.referenceLines),
    ...ranges.flatMap((r) => (r ? [r.lo, r.hi] : [])),
  ];
  for (const value of extra) {
    min = Math.min(min, value);
    max = Math.max(max, value);
    if (!Number.isInteger(value)) integer = false;
  }
  if (!Number.isFinite(min)) {
    min = 0;
    max = 0;
  }
  const tickCount = clamp(Math.round(o.height / 60), 2, 8);
  const domain = niceDomain(min, max, tickCount, integer, includeZero);
  const tickLabels = domain.ticks.map(o.axisFormat ?? format);

  // 2. Margins
  const endLabelTexts = o.showEndValues
    ? series.map((s) => {
        const last = [...s.data].reverse().find(isFiniteValue);
        return last === undefined ? '' : format(last);
      })
    : [];
  let left = showValueAxis ? maxWidth(tickLabels, fontSize) + TICK_GAP + 2 : PAD;
  const right = PAD + (o.showEndValues ? maxWidth(endLabelTexts, fontSize) + pointRadius + 6 : 0);
  const top = PAD + pointRadius;
  let bottom = showCategoryAxis ? fontSize + TICK_GAP + PAD : PAD + pointRadius;
  // Category labels wider than the point spacing are rotated (fitBottomLabels).
  const spacingGuess = n > 1 ? (o.width - left - right) / (n - 1) : o.width - left - right;
  const bottomFit = showCategoryAxis
    ? fitBottomLabels(categories, spacingGuess, fontSize)
    : fitBottomLabels([], 1, fontSize);
  if (bottomFit.rotate) {
    bottom = TICK_GAP + bottomFit.height + PAD;
    left = Math.max(left, bottomFit.reachLeft + 4);
  }
  const plot: Rect = {
    x: left,
    y: top,
    w: Math.max(1, o.width - left - right),
    h: Math.max(1, o.height - top - bottom),
  };

  // 3. Scales: point scale on x (first and last points inset so labels fit), linear on y.
  const inset =
    n > 1 && !bottomFit.rotate ? Math.min(plot.w * 0.06, maxWidth(categories, fontSize) / 2) : 0;
  const step = n > 1 ? (plot.w - 2 * inset) / (n - 1) : 0;
  const xFor = (i: number) => round2(n > 1 ? plot.x + inset + i * step : plot.x + plot.w / 2);
  const yScale = scaleLinear(domain.min, domain.max, plot.y + plot.h, plot.y);
  const yFor = (v: number) => round2(yScale(v));
  const baselineY = yFor(clamp(0, domain.min, domain.max));

  // 4. Series paths and points
  const shapes: LineSeriesShape[] = series.map((s) => {
    const points: LinePoint[] = [];
    const runs: LinePoint[][] = [];
    let run: LinePoint[] = [];
    for (let i = 0; i < n; i++) {
      const value = s.data[i];
      if (!isFiniteValue(value)) {
        if (run.length) runs.push(run);
        run = [];
        continue;
      }
      const valueLabel = format(value);
      const range = s === refSeries ? null : ranges[i];
      const point: LinePoint = {
        key: `${s.index}-${i}`,
        seriesIndex: s.index,
        categoryIndex: i,
        series: s.name,
        category: categories[i],
        value,
        valueLabel,
        ariaLabel:
          series.length > 1
            ? `${categories[i]}, ${s.name}: ${valueLabel}`
            : `${categories[i]}: ${valueLabel}`,
        color: s.color,
        x: xFor(i),
        y: yFor(value),
        outside: !!range && (value < range.lo || value > range.hi),
      };
      points.push(point);
      run.push(point);
    }
    if (run.length) runs.push(run);
    const d = runs.map((r) => linePath(r, curve)).join(' ');
    const areaD = o.area
      ? runs
          .filter((r) => r.length > 1)
          .map(
            (r) =>
              `${linePath(r, curve)}L${r[r.length - 1].x} ${baselineY}L${r[0].x} ${baselineY}Z`,
          )
          .join(' ')
      : null;
    return {
      key: `s${s.index}`,
      seriesIndex: s.index,
      name: s.name,
      color: s.color,
      d,
      areaD,
      points,
    };
  });

  // 5. Axes, grid and end labels
  const gridLines: Line[] = [];
  const tickSpacing =
    domain.ticks.length > 1 ? Math.abs(yFor(domain.ticks[1]) - yFor(domain.ticks[0])) : 0;
  const shownTicks = new Set(visibleTickIndexes(domain.ticks.length, tickSpacing, fontSize));
  const allValueTicks: AxisTick[] = domain.ticks.map((tick, i) => {
    const y = yFor(tick);
    gridLines.push({ key: `g${i}`, x1: plot.x, y1: y, x2: round2(plot.x + plot.w), y2: y });
    return {
      key: `v${i}`,
      x: plot.x - TICK_GAP,
      y,
      anchor: 'end',
      label: tickLabels[i],
      title: tickLabels[i],
    };
  });
  const valueTicks = allValueTicks.filter((_, i) => shownTicks.has(i));
  const band = n > 1 ? step : plot.w;
  const thinned = showCategoryAxis && bottomFit.visible.length < categories.length;
  const allCategoryTicks: AxisTick[] = categories.map((category, i) =>
    bottomFit.rotate
      ? {
          key: `c${i}`,
          x: xFor(i),
          y: round2(plot.y + plot.h + TICK_GAP + (fontSize * 0.82) / 2),
          anchor: 'end',
          label: bottomFit.labels[i],
          rotate: bottomFit.rotate,
          title: category,
        }
      : {
          key: `c${i}`,
          x: thinned
            ? clampLabelX(xFor(i), estimateTextWidth(category, fontSize), o.width)
            : xFor(i),
          y: round2(plot.y + plot.h + TICK_GAP + fontSize / 2),
          anchor: 'middle',
          label: thinned ? category : truncateLabel(category, band - 4, fontSize),
          title: category,
        },
  );
  // A dense axis (e.g. 90 days) draws one label of every N; tooltips keep every point.
  const shownCategories = new Set(bottomFit.visible);
  const categoryTicks = allCategoryTicks.filter((_, i) => shownCategories.has(i));
  // Reference lines, the band around the reference series and sustained alerts.
  const referenceLines = layoutReferenceLines(o.referenceLines, {
    plot,
    horizontal: false,
    toPx: yFor,
    format,
    width: o.width,
    fontSize,
  });
  let bandView: LineBand | null = null;
  if (refSeries) {
    const runs: number[][] = [];
    let current: number[] = [];
    ranges.forEach((r, i) => {
      if (r) current.push(i);
      else if (current.length) {
        runs.push(current);
        current = [];
      }
    });
    if (current.length) runs.push(current);
    const d = runs
      .filter((r) => r.length > 1)
      .map((r) => {
        const upper = r.map((i) => `${xFor(i)} ${yFor(ranges[i]!.hi)}`);
        const lower = [...r].reverse().map((i) => `${xFor(i)} ${yFor(ranges[i]!.lo)}`);
        return `M${upper.join('L')}L${lower.join('L')}Z`;
      })
      .join(' ');
    bandView = { seriesIndex: refSeries.index, color: refSeries.color, d: d || null, ranges };
  }
  const outside = new Set<number>();
  const alerts: LineAlert[] = [];
  const alertAfter = o.consecutiveAlert && o.consecutiveAlert > 0 ? o.consecutiveAlert : null;
  for (const shape of shapes) {
    const byCategory = new Map(shape.points.map((p) => [p.categoryIndex, p]));
    for (const p of shape.points) if (p.outside) outside.add(p.categoryIndex);
    if (!alertAfter) continue;
    const flags = categories.map((_, i) => byCategory.get(i)?.outside ?? false);
    for (const [from, to] of consecutiveRuns(flags, alertAfter)) {
      const run = shape.points.filter((p) => p.categoryIndex >= from && p.categoryIndex <= to);
      alerts.push({
        key: `a${shape.seriesIndex}-${from}`,
        seriesIndex: shape.seriesIndex,
        from,
        to,
        d: linePath(run, 'linear'),
      });
    }
  }
  const outsideIndexes = [...outside].sort((a, b) => a - b);

  const axisLine: Line = {
    key: 'axis',
    x1: plot.x,
    y1: baselineY,
    x2: round2(plot.x + plot.w),
    y2: baselineY,
  };
  const endLabels: ValueLabel[] = o.showEndValues
    ? shapes.flatMap((s) => {
        const last = s.points[s.points.length - 1];
        if (!last) return [];
        return [
          {
            key: `e${s.seriesIndex}`,
            x: round2(last.x + pointRadius + 4),
            y: last.y,
            anchor: 'start' as const,
            text: last.valueLabel,
          },
        ];
      })
    : [];

  return {
    width: o.width,
    height: o.height,
    plot,
    series: shapes,
    gridLines,
    valueTicks: showValueAxis ? valueTicks : [],
    categoryTicks: showCategoryAxis ? categoryTicks : [],
    axisLine,
    endLabels,
    baselineY,
    referenceLines,
    band: bandView,
    outsideIndexes,
    alerts,
  };
}

/** SVG path through the points: straight segments or a monotone cubic spline. */
export function linePath(points: readonly { x: number; y: number }[], curve: CurveType): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  if (rest.length === 0 || curve === 'linear') {
    return `M${first.x} ${first.y}` + rest.map((p) => `L${p.x} ${p.y}`).join('');
  }
  const slopes = monotoneSlopes(points);
  let d = `M${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) / 3;
    d += `C${round2(p0.x + dx)} ${round2(p0.y + slopes[i] * dx)} ${round2(p1.x - dx)} ${round2(
      p1.y - slopes[i + 1] * dx,
    )} ${p1.x} ${p1.y}`;
  }
  return d;
}

/** Fritsch–Carlson tangents: the curve never overshoots the data between two points. */
function monotoneSlopes(points: readonly { x: number; y: number }[]): number[] {
  const n = points.length;
  const secants: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1].x - points[i].x || 1e-9;
    secants.push((points[i + 1].y - points[i].y) / dx);
  }
  const m: number[] = new Array(n).fill(0);
  m[0] = secants[0];
  m[n - 1] = secants[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = secants[i - 1] * secants[i] <= 0 ? 0 : (secants[i - 1] + secants[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (secants[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / secants[i];
    const b = m[i + 1] / secants[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * secants[i];
      m[i + 1] = t * b * secants[i];
    }
  }
  return m;
}

function isFiniteValue(value: ChartValue): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function maxWidth(texts: readonly string[], fontSize: number): number {
  let width = 0;
  for (const text of texts) width = Math.max(width, estimateTextWidth(text, fontSize));
  return width;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
