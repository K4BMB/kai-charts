import { AxisTick, Line, Rect, ResolvedSeries, ScrollLayout, ValueLabel } from './bar-layout.js';
import { niceDomain, scaleLinear } from './scale.js';
import {
  LINE_HEIGHT,
  clampLabelX,
  estimateTextWidth,
  fitBottomLabels,
  round2,
  truncateLabel,
  visibleTickIndexes,
  type LabelRotation,
} from './text.js';
import { ChartValue, LineDash, ValueFormatter } from './types.js';
import {
  PARTIAL_LABEL,
  PARTIAL_PATTERN,
  resolvePartialFrom,
  type PartialPattern,
} from './partial.js';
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

/** Text of the end labels of a line chart. */
/**
 * What the end labels say: the value, the series name or both (`Name · 963`). `auto` is `both`
 * unless the texts would take more than `END_LABEL_AUTO_SHARE` of the chart width; then `value`.
 */
export type EndLabelMode = 'value' | 'name' | 'both' | 'auto';

/** Widest share of the chart width that `endLabel: 'auto'` gives to `both` texts. */
export const END_LABEL_AUTO_SHARE = 0.3;

export interface LineLayoutOptions {
  /**
   * Minimum spacing per category, px (C20). When the categories do not fit in `width`, the layout
   * grows to `categoryCount × minBandPx` plus margins and reports `scroll`. Omitted = fit as always.
   */
  minBandPx?: number;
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
  /**
   * Print a label next to the last point of each series. Labels never overlap: they are spread
   * apart (at least `fontSize + 2` px between centres, in the order of the values, inside the
   * plot), a guide joins a label moved more than 4 px to its point, and the ones that do not fit
   * are left out starting from the lowest value (they stay in the tooltip and the table).
   */
  showEndValues?: boolean;
  /** What the end labels say: the value (default), the series name or both (`Name · 963`). */
  endLabel?: EndLabelMode;
  pointRadius?: number;
  /** Font size of the axis ticks, px (default 12; the renderers pass the measured one). */
  fontSize?: number;
  /** Font size of the value and end labels, px (default `fontSize`). */
  valueFontSize?: number;
  /**
   * Height of an end label's box as drawn, px (the renderers measure it). End labels are spread
   * at least this far apart, so their boxes never cross. Default `valueFontSize + 2`.
   */
  valueLineHeight?: number;
  /** Goals or limits drawn across the plot; the value axis always includes them. */
  referenceLines?: readonly ReferenceLine[];
  /** Series that acts as «expected» and its tolerance: a band around it. */
  reference?: ReferenceBand | null;
  /** N consecutive points of a series outside the band are joined by an alert segment. */
  consecutiveAlert?: number | null;
  /**
   * First partial category (e.g. today, still open): the stretch that reaches it is dashed and
   * its points are hollow. Values and axes do not change. `null` (default) = none.
   */
  partialFrom?: number | null;
  /** Text of the partial categories in aria labels and tooltips (default `Parcial`). */
  partialLabel?: string;
  /** Text of the projected points in aria labels and tooltips (default `Proyectado`). */
  forecastLabel?: string;
  /** Space reserved above the plot for annotation flags (px). */
  annotationRoom?: number;
  /** Bottom labels (R2): `auto` (default), `0` = never rotate, `35` / `45` = that angle. */
  labelRotation?: LabelRotation;
  /**
   * Default `labelAnchor` of the reference lines (R7): `end` (right edge, default) or `start`.
   * With `showEndValues`, an `end` label that would overlap an end label moves to `start`.
   */
  referenceLabelAnchor?: 'start' | 'end';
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
  /** In a projected category (`ChartSeries.forecastFrom`): hollow, `Proyectado` in the tooltip. */
  forecast: boolean;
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
  /** In a partial category (`partialFrom`): drawn hollow. */
  partial: boolean;
}

export interface LineSeriesShape {
  key: string;
  seriesIndex: number;
  name: string;
  color: string;
  /** Line path; gaps (`null` values) split it into several `M…` runs. Stops at the last
   * complete point when there are partial categories. */
  d: string;
  /** Dashed stretch from the last complete point through the partial ones (`null` = none). */
  partialD: string | null;
  /** Closed area path down to the baseline, or `null` when `area` is off. */
  areaD: string | null;
  points: LinePoint[];
  /** Stroke of the series (`ChartSeries.dash`, `solid` by default). */
  dash: LineDash;
  /** Dotted stretch from the last real point through the projected ones (`null` = none). */
  forecastD: string | null;
  /** Area under the projected stretch (fainter), `null` without `area` or forecast. */
  forecastAreaD: string | null;
  /** First projected category of the series (`null` = none). */
  forecastFrom: number | null;
}

export interface LineLayout {
  width: number;
  height: number;
  /** Set only when `minBandPx` made the drawing wider than the viewport (C20). */
  scroll?: ScrollLayout;
  plot: Rect;
  /** Center x of every category. */
  categoryCenters: number[];
  series: LineSeriesShape[];
  gridLines: Line[];
  valueTicks: AxisTick[];
  categoryTicks: AxisTick[];
  /** Baseline: zero when it is inside the domain, otherwise the bottom of the plot. */
  axisLine: Line;
  endLabels: ValueLabel[];
  /** Guides from a point to its end label when the label was moved more than 4 px. */
  endGuides: Line[];
  baselineY: number;
  referenceLines: ReferenceLineView[];
  band: LineBand | null;
  /** Category indexes where some series is outside the band, ascending. */
  outsideIndexes: number[];
  alerts: LineAlert[];
  /** Resolved first partial category (`null` = none). */
  partialFrom: number | null;
  partialLabel: string;
  /**
   * Band behind the partial categories (R6): from halfway between the last complete category
   * and the first partial one to the right edge of the plot, the full plot height. Computed
   * whether or not the category axis is shown, so a chart with `showCategoryAxis: false` reads
   * the same cut as its paired bar chart. `null` without partial categories.
   */
  partialBand: Rect | null;
  /** Hatch of `partialBand` to define once in `<defs>`, `null` without partial categories. */
  partialPattern: PartialPattern | null;
}

const PAD = 10;
const TICK_GAP = 6;

/** Pure layout for the line chart (one or more series over shared categories). */
export function computeLineLayout(o: LineLayoutOptions): LineLayout {
  const layout = computeLineLayoutAt(o);
  const minBand = o.minBandPx;
  const count = layout.categoryCenters.length;
  if (!minBand || !(minBand > 0) || count === 0) return layout;
  const right = layout.width - layout.plot.x - layout.plot.w;
  if (layout.plot.w / count >= minBand) return layout;
  const contentWidth = Math.ceil(layout.plot.x + count * minBand + right);
  const wide = computeLineLayoutAt({ ...o, width: contentWidth });
  wide.scroll = { contentWidth, axisWidth: wide.plot.x, viewportWidth: o.width };
  return wide;
}

function computeLineLayoutAt(o: LineLayoutOptions): LineLayout {
  const fontSize = o.fontSize ?? 12;
  const valueFont = o.valueFontSize ?? fontSize;
  const pointRadius = o.pointRadius ?? 3;
  const showValueAxis = o.showValueAxis ?? true;
  const showCategoryAxis = o.showCategoryAxis ?? true;
  const includeZero = o.includeZero ?? true;
  const curve = o.curve ?? 'linear';
  const { categories, series, format } = o;
  const n = categories.length;
  const partialFrom = resolvePartialFrom(o.partialFrom, n);
  const partialLabel = o.partialLabel ?? PARTIAL_LABEL;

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
  const endMode = resolveEndLabelMode(o, series, format, valueFont);
  const endText = (name: string, value: string) =>
    endMode === 'name' ? name : endMode === 'both' ? `${name} · ${value}` : value;
  const forecastLabel = o.forecastLabel ?? 'Proyectado';
  const endLabelTexts = o.showEndValues
    ? series.map((s) => {
        const last = [...s.data].reverse().find(isFiniteValue);
        const projected =
          s.forecastFrom !== undefined && Number.isFinite(s.forecastFrom) && s.forecastFrom < n;
        return last === undefined
          ? ''
          : endText(s.name, format(last)) + (projected ? ` (${forecastLabel.toLowerCase()})` : '');
      })
    : [];
  let left = showValueAxis ? maxWidth(tickLabels, fontSize) + TICK_GAP + 2 : PAD;
  const right = PAD + (o.showEndValues ? maxWidth(endLabelTexts, valueFont) + pointRadius + 6 : 0);
  const top = PAD + pointRadius + (o.annotationRoom ?? 0);
  let bottom = showCategoryAxis ? fontSize + TICK_GAP + PAD : PAD + pointRadius;
  // Category labels wider than the point spacing are rotated (fitBottomLabels).
  const spacingGuess = n > 1 ? (o.width - left - right) / (n - 1) : o.width - left - right;
  const bottomFit = showCategoryAxis
    ? fitBottomLabels(categories, spacingGuess, fontSize, { rotation: o.labelRotation })
    : fitBottomLabels([], 1, fontSize);
  if (bottomFit.rotate) {
    bottom = TICK_GAP + bottomFit.height + PAD;
    left = Math.max(left, bottomFit.reachLeft + 4);
  } else if (bottomFit.lines) {
    // `labelRotation: 0` with two straight lines: the second line needs its room.
    bottom = TICK_GAP + bottomFit.height + PAD;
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
    const rawForecast = s.forecastFrom;
    const forecastFrom =
      rawForecast !== undefined && Number.isFinite(rawForecast) && rawForecast < n
        ? Math.max(0, Math.floor(rawForecast))
        : null;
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
      const partial = partialFrom !== null && i >= partialFrom;
      const forecast = forecastFrom !== null && i >= forecastFrom;
      const label =
        series.length > 1
          ? `${categories[i]}, ${s.name}: ${valueLabel}`
          : `${categories[i]}: ${valueLabel}`;
      const point: LinePoint = {
        key: `${s.index}-${i}`,
        seriesIndex: s.index,
        categoryIndex: i,
        series: s.name,
        category: categories[i],
        value,
        valueLabel,
        ariaLabel: forecast
          ? `${label} (${forecastLabel})`
          : partial
            ? `${label} (${partialLabel})`
            : label,
        partial,
        forecast,
        color: s.color,
        x: xFor(i),
        y: yFor(value),
        outside: !!range && (value < range.lo || value > range.hi),
      };
      points.push(point);
      run.push(point);
    }
    if (run.length) runs.push(run);
    // With partial categories each run splits at its last complete point: solid up to it, a
    // dashed stretch from it on (same curve, cut into two paths).
    // The forecast (`forecastFrom`) starts after the real points, the partial ones included.
    const solid: string[] = [];
    const dashed: string[] = [];
    const dotted: string[] = [];
    const forecastRuns: LinePoint[][] = [];
    const cut = (r: LinePoint[], segments: string[], from: number, to: number) =>
      `M${r[from].x} ${r[from].y}` + segments.slice(from, to - 1).join('');
    for (const r of runs) {
      const real = r.filter((p) => !p.forecast).length;
      const complete =
        partialFrom === null ? real : r.filter((p) => !p.partial && !p.forecast).length;
      if (complete === r.length) {
        solid.push(linePath(r, curve));
        continue;
      }
      const segments = lineSegments(r, curve);
      if (complete > 1) solid.push(cut(r, segments, 0, complete));
      if (real > complete) dashed.push(cut(r, segments, Math.max(0, complete - 1), real));
      if (r.length > real) {
        const start = Math.max(0, real - 1);
        dotted.push(cut(r, segments, start, r.length));
        forecastRuns.push(r.slice(start));
      }
    }
    const d = solid.join(' ');
    const partialD = dashed.length ? dashed.join(' ') : null;
    const forecastD = dotted.length ? dotted.join(' ') : null;
    const areaOf = (list: LinePoint[][]) =>
      list
        .filter((r) => r.length > 1)
        .map(
          (r) => `${linePath(r, curve)}L${r[r.length - 1].x} ${baselineY}L${r[0].x} ${baselineY}Z`,
        )
        .join(' ');
    const areaD = o.area
      ? areaOf(forecastFrom === null ? runs : runs.map((r) => r.filter((p) => !p.forecast)))
      : null;
    const forecastAreaD = o.area && forecastRuns.length ? areaOf(forecastRuns) : null;
    return {
      key: `s${s.index}`,
      seriesIndex: s.index,
      name: s.name,
      color: s.color,
      d,
      partialD,
      areaD,
      points,
      dash: s.dash ?? 'solid',
      forecastD,
      forecastAreaD,
      forecastFrom,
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
  const allCategoryTicks: AxisTick[] = categories.map((category, i) => {
    const straightLines = !bottomFit.rotate ? bottomFit.lines?.[i] : undefined;
    if (bottomFit.lines && !bottomFit.rotate) {
      // `labelRotation: 0`: straight labels in up to two lines, centred on `y` by the renderers
      // (first `dy` = −0.6em per extra line); measured to fit their band, never cut.
      const extra = straightLines ? ((straightLines.length - 1) * LINE_HEIGHT * fontSize) / 2 : 0;
      return {
        key: `c${i}`,
        x: xFor(i),
        y: round2(plot.y + plot.h + TICK_GAP + fontSize / 2 + extra),
        anchor: 'middle',
        label: category,
        ...(straightLines ? { lines: straightLines } : {}),
        title: category,
      };
    }
    return bottomFit.rotate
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
        };
  });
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
    labelAnchor: o.referenceLabelAnchor,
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
  const endLabels: ValueLabel[] = [];
  const endGuides: Line[] = [];
  if (o.showEndValues) {
    const ends = shapes.flatMap((s) => {
      const last = s.points[s.points.length - 1];
      return last ? [{ s, last }] : [];
    });
    const gap = Math.max(valueFont + 2, o.valueLineHeight ?? 0);
    const lo = plot.y;
    const hi = plot.y + plot.h;
    const capacity = Math.max(1, Math.floor((hi - lo) / gap) + 1);
    // The highest values win when not every label fits; then top to bottom.
    const kept = [...ends]
      .sort((a, b) => b.last.value - a.last.value || a.s.seriesIndex - b.s.seriesIndex)
      .slice(0, capacity)
      .sort((a, b) => a.last.y - b.last.y || a.s.seriesIndex - b.s.seriesIndex);
    const ys = spreadPositions(
      kept.map((k) => k.last.y),
      gap,
      lo,
      hi,
    );
    kept.forEach(({ s, last }, i) => {
      const y = round2(ys[i]);
      const x = round2(last.x + pointRadius + 4);
      // A projected last point says so: `Registrados · 2.144 (proyectado)` (C2.1).
      const suffix = last.forecast ? ` (${forecastLabel.toLowerCase()})` : '';
      endLabels.push({
        key: `e${s.seriesIndex}`,
        x,
        y,
        anchor: 'start',
        text: endText(s.name, last.valueLabel) + suffix,
      });
      if (Math.abs(y - last.y) > 4) {
        endGuides.push({
          key: `eg${s.seriesIndex}`,
          x1: round2(last.x + pointRadius),
          y1: last.y,
          x2: round2(x - 1),
          y2: y,
        });
      }
    });
    // Series order in the DOM, as before (positions are already resolved).
    endLabels.sort((a, b) => Number(a.key.slice(1)) - Number(b.key.slice(1)));
    // R7: a reference label anchored at the right edge that crosses an end label's box moves to
    // the left edge (`start`); only when the line did not ask for an anchor of its own.
    const explicit = new Set(
      (o.referenceLines ?? [])
        .filter((line) => Number.isFinite(line.value))
        .map((line, i) => (line.labelAnchor ? `r${i}` : null)),
    );
    const endBoxes = endLabels.map((e) => ({
      x1: e.x,
      x2: e.x + estimateTextWidth(e.text, valueFont),
      y1: e.y - gap / 2,
      y2: e.y + gap / 2,
    }));
    for (const ref of referenceLines) {
      if (ref.anchor !== 'end' || explicit.has(ref.key)) continue;
      const box = {
        x1: ref.textX - estimateTextWidth(ref.text, fontSize),
        x2: ref.textX,
        y1: ref.textY - fontSize / 2,
        y2: ref.textY + fontSize / 2,
      };
      const overlaps = endBoxes.some(
        (e) => box.x1 < e.x2 && e.x1 < box.x2 && box.y1 < e.y2 && e.y1 < box.y2,
      );
      if (overlaps) {
        ref.anchor = 'start';
        ref.textX = plot.x;
      }
    }
  }

  // R6: the band behind the partial categories, whether or not the category axis is drawn.
  let partialBand: Rect | null = null;
  if (partialFrom !== null) {
    const from = partialFrom > 0 ? (xFor(partialFrom - 1) + xFor(partialFrom)) / 2 : plot.x;
    partialBand = {
      x: round2(from),
      y: plot.y,
      w: round2(Math.max(0, plot.x + plot.w - from)),
      h: round2(plot.h),
    };
  }

  return {
    width: o.width,
    height: o.height,
    plot,
    categoryCenters: categories.map((_, i) => xFor(i)),
    series: shapes,
    gridLines,
    valueTicks: showValueAxis ? valueTicks : [],
    categoryTicks: showCategoryAxis ? categoryTicks : [],
    axisLine,
    endLabels,
    endGuides,
    baselineY,
    referenceLines,
    band: bandView,
    outsideIndexes,
    alerts,
    partialFrom,
    partialLabel,
    partialBand,
    partialPattern: partialBand ? PARTIAL_PATTERN : null,
  };
}

/**
 * Spreads ascending positions so that neighbours are at least `gap` apart inside `[lo, hi]`,
 * moving them as little as possible: overlapping labels form a cluster centred on the mean of
 * their wished positions. The order never changes.
 */
export function spreadPositions(
  desired: readonly number[],
  gap: number,
  lo: number,
  hi: number,
): number[] {
  type Cluster = { sum: number; count: number; start: number };
  const place = (c: Cluster) => {
    const ideal = c.sum / c.count - ((c.count - 1) * gap) / 2;
    c.start = Math.min(Math.max(ideal, lo), Math.max(lo, hi - (c.count - 1) * gap));
  };
  const clusters: Cluster[] = [];
  for (const d of desired) {
    const cluster: Cluster = { sum: d, count: 1, start: d };
    place(cluster);
    clusters.push(cluster);
    while (clusters.length > 1) {
      const b = clusters[clusters.length - 1];
      const a = clusters[clusters.length - 2];
      if (a.start + a.count * gap <= b.start + 1e-6) break;
      a.sum += b.sum;
      a.count += b.count;
      place(a);
      clusters.pop();
    }
  }
  return clusters.flatMap((c) => Array.from({ length: c.count }, (_, i) => c.start + i * gap));
}

/** True when a series projects (`forecastFrom` inside the categories): the legend says «Proyección». */
export function hasForecast(
  series: readonly { forecastFrom?: number }[],
  categoryCount: number,
): boolean {
  return series.some(
    (s) =>
      s.forecastFrom !== undefined &&
      Number.isFinite(s.forecastFrom) &&
      s.forecastFrom < categoryCount,
  );
}

/** Tooltip row name of a projected point: `Proyectado` alone, `Nombre · Proyectado` with several series. */
export function forecastRowName(name: string, forecastLabel: string, seriesCount: number): string {
  return seriesCount > 1 ? `${name} · ${forecastLabel}` : forecastLabel;
}

/** SVG path through the points: straight segments or a monotone cubic spline. */
export function linePath(points: readonly { x: number; y: number }[], curve: CurveType): string {
  if (points.length === 0) return '';
  return `M${points[0].x} ${points[0].y}` + lineSegments(points, curve).join('');
}

/**
 * The commands after the first `M` of `linePath`, one per pair of neighbours (`L…` or `C…`), so
 * a path can be cut at a point without changing the curve.
 */
export function lineSegments(
  points: readonly { x: number; y: number }[],
  curve: CurveType,
): string[] {
  if (points.length < 2) return [];
  if (curve === 'linear') return points.slice(1).map((p) => `L${p.x} ${p.y}`);
  const slopes = monotoneSlopes(points);
  const segments: string[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) / 3;
    segments.push(
      `C${round2(p0.x + dx)} ${round2(p0.y + slopes[i] * dx)} ${round2(p1.x - dx)} ${round2(
        p1.y - slopes[i + 1] * dx,
      )} ${p1.x} ${p1.y}`,
    );
  }
  return segments;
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

/**
 * The effective end-label mode: `auto` becomes `both` when the widest `Name · value` text fits in
 * `END_LABEL_AUTO_SHARE` of the chart width, `value` otherwise (the name stays in the legend and
 * the tooltip).
 */
export function resolveEndLabelMode(
  o: Pick<LineLayoutOptions, 'endLabel' | 'width'>,
  series: readonly { name: string; data: readonly ChartValue[] }[],
  format: ValueFormatter,
  fontSize: number,
): Exclude<EndLabelMode, 'auto'> {
  const mode = o.endLabel ?? 'value';
  if (mode !== 'auto') return mode;
  const widest = Math.max(
    0,
    ...series.map((s) => {
      const last = [...s.data].reverse().find(isFiniteValue);
      return last === undefined ? 0 : estimateTextWidth(`${s.name} · ${format(last)}`, fontSize);
    }),
  );
  return widest <= o.width * END_LABEL_AUTO_SHARE ? 'both' : 'value';
}
