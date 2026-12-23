import { niceDomain, scaleLinear } from './scale.js';
import {
  LINE_HEIGHT,
  clampLabelX,
  estimateTextWidth,
  fitBottomLabels,
  round2,
  truncateAtWord,
  truncateLabel,
  visibleTickIndexes,
  wrapLabel,
  type LabelRotation,
} from './text.js';
import { SIGN_COLORS } from './tone.js';
import {
  PARTIAL_LABEL,
  PARTIAL_PATTERN,
  resolvePartialFrom,
  type PartialPattern,
} from './partial.js';
import {
  layoutReferenceLines,
  referenceValues,
  type ReferenceLine,
  type ReferenceLineView,
} from './reference.js';
import { BarFill, BarGradient, ChartValue, LineDash, ValueFormatter } from './types.js';

/** A series with its original index and resolved CSS color. */
export interface ResolvedSeries {
  index: number;
  name: string;
  color: string;
  data: readonly ChartValue[];
  /** Bars only: fill and gradient of this series (`ChartSeries.fill` / `gradient`). */
  fill?: BarFill;
  gradient?: BarGradient;
  /** Lines only: stroke of the series. */
  dash?: LineDash;
  /** Lines only: first projected category. */
  forecastFrom?: number;
}

export interface BarLayoutOptions {
  width: number;
  height: number;
  /**
   * Minimum band width per category, px (C20). Vertical charts only. When the categories do not fit
   * in `width`, the layout grows to `categoryCount × minBandPx` plus margins and reports `scroll`;
   * the renderer scrolls the categories and keeps the value axis fixed. Omitted = fit as always.
   */
  minBandPx?: number;
  horizontal: boolean;
  stacked: boolean;
  showValues: boolean;
  /**
   * Radius of the two corners at the far end of each bar (the end away from the baseline);
   * the base and, in stacks, every seam between segments stay square so a stack reads as one
   * bar. Stacked: only the outermost segment on each side is rounded. Clamped to the bar.
   */
  barRadius: number;
  categories: readonly string[];
  series: readonly ResolvedSeries[];
  format: ValueFormatter;
  /** Formatter of the value-axis ticks only (default `format`): compact amounts on the axis. */
  axisFormat?: ValueFormatter;
  /** Color each bar by the sign of its value (`--kc-positive` / `--kc-negative`). */
  colorBySign?: boolean;
  /** Font size of the axis ticks, px (default 12; the renderers pass the measured one). */
  fontSize?: number;
  /** Font size of the value labels, px (default `fontSize`). */
  valueFontSize?: number;
  /** Share of each category band occupied by bars, 0.1–1 (default 0.7). Thin bars: 0.25. */
  barWidth?: number;
  /**
   * Empty share of each category band, 0–0.9: the complement of `barWidth`, which it overrides
   * (`categoryGapRatio: 0.55` = `barWidth: 0.45`).
   */
  categoryGapRatio?: number;
  /**
   * Fixed thickness of each bar in px (of each stack when stacked); overrides `barWidth` and
   * `categoryGapRatio`. Capped so a group never overflows its category band.
   */
  barThicknessPx?: number;
  /** Lower bound of the thickness when it comes from the ratio, px (never wider than the band). */
  barMinThicknessPx?: number;
  /** Upper bound of the thickness when it comes from the ratio, px. */
  barMaxThicknessPx?: number;
  /** Space between the bars of one group (grouped bars), px. Default 20 % of a slot, ≤ 2 px. */
  barGapPx?: number;
  /** `gradient`: every bar from light to its full color; per series with `ChartSeries.fill`. */
  fill?: BarFill;
  /** Direction and opacities of the gradient (`along`, `0.35` → `1`). */
  gradient?: BarGradient;
  /** Hide ticks of the value axis and shrink its margin (grid lines are still computed). */
  showValueAxis?: boolean;
  /** Hide category labels and shrink their margin. */
  showCategoryAxis?: boolean;
  /** Goals or limits drawn across the plot; the value axis always includes them. */
  referenceLines?: readonly ReferenceLine[];
  /** Per-category marks on the value scale (e.g. a p90 over a median bar). */
  markers?: readonly BarMarker[];
  /**
   * First partial category (e.g. today, still open): from it to the end every bar is hatched.
   * Values, axes, goals and markers do not change. `null` (default) = none.
   */
  partialFrom?: number | null;
  /** Text of the partial categories in aria labels and tooltips (default `Parcial`). */
  partialLabel?: string;
  /** Space reserved for annotation flags (px): above the plot, or at its left when horizontal. */
  annotationRoom?: number;
  /**
   * Bottom labels of a vertical chart (R2): `auto` (default) rotates by `LABEL_ANGLE` when they
   * do not fit; `0` never rotates (two lines when possible, else one of every N); `35` / `45`
   * rotate by that angle when they do not fit.
   */
  labelRotation?: LabelRotation;
  /**
   * Horizontal charts (R1): width of the label column in px, or `'auto'` (default: the widest
   * label, at most 35 % of the chart width).
   */
  categoryLabelWidth?: number | 'auto';
  /**
   * Horizontal charts (R1): `1` = one line (cut at a word with `…`); `2` = split long labels in
   * two lines at a word when the band is tall enough for two. Default: two lines only when the
   * labels do not fit the automatic column and the band allows it (as before).
   */
  categoryLabelLines?: 1 | 2;
}

/** Marks aligned with the categories, on the same scale as the bars (`null` = no mark). */
export interface BarMarker {
  name: string;
  data: readonly ChartValue[];
  /** Default `--kc-marker` (the text color). */
  color?: string;
  /** `tick`: a line across the category; `diamond`: a small rhombus. Default `tick`. */
  shape?: 'tick' | 'diamond';
}

export interface BarMarkerView {
  key: string;
  markerIndex: number;
  categoryIndex: number;
  name: string;
  category: string;
  value: number;
  valueText: string;
  color: string;
  shape: 'tick' | 'diamond';
  /** Tick: the segment across the category group; diamond: its path. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  d: string;
  ariaLabel: string;
}

/** Default color of bar markers. */
export const MARKER_COLOR = 'var(--kc-marker, var(--kc-text, currentColor))';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Line {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type TextAnchor = 'start' | 'middle' | 'end';

export interface AxisTick {
  key: string;
  x: number;
  y: number;
  anchor: TextAnchor;
  /** Possibly truncated text. */
  label: string;
  /** Rotation in degrees around (x, y) when the labels do not fit their band (`LABEL_ANGLE`). */
  rotate?: number;
  /** The label split in lines (horizontal bar charts with long category names). */
  lines?: string[];
  /** Full text, used as `<title>`. */
  title: string;
}

export interface BarShape extends Rect {
  key: string;
  seriesIndex: number;
  categoryIndex: number;
  series: string;
  category: string;
  value: number;
  valueLabel: string;
  ariaLabel: string;
  color: string;
  /** Effective radius of the far-end corners (0 = square; inner stack segments are always 0). */
  radius: number;
  /** SVG path of the bar: `x/y/w/h` with the far-end corners rounded by `radius`. */
  d: string;
  /** In a partial category (`partialFrom`): drawn hatched with a thin border. */
  partial: boolean;
  /** Key of its gradient in `BarLayout.gradients` (absent for solid bars). */
  gradient?: string;
}

/**
 * A `<linearGradient>` to define once per chart (ids: chart prefix + `key`). Coordinates are
 * fractions of each bar's box (`objectBoundingBox`), from the start (`from` opacity) to the end.
 */
export interface BarGradientDef {
  key: string;
  color: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  from: number;
  to: number;
}

export interface ValueLabel {
  key: string;
  x: number;
  y: number;
  anchor: TextAnchor;
  text: string;
}

export interface BarLayout {
  width: number;
  height: number;
  horizontal: boolean;
  /** Set only when `minBandPx` made the drawing wider than the viewport (C20). */
  scroll?: ScrollLayout;
  plot: Rect;
  /** Center of every category band along the category axis (x, or y when horizontal). */
  categoryCenters: number[];
  bars: BarShape[];
  gridLines: Line[];
  valueTicks: AxisTick[];
  categoryTicks: AxisTick[];
  axisLine: Line;
  valueLabels: ValueLabel[];
  referenceLines: ReferenceLineView[];
  markers: BarMarkerView[];
  /** Resolved first partial category (`null` = none). */
  partialFrom: number | null;
  partialLabel: string;
  /** Hatch to define once in `<defs>` when some bar is partial, `null` otherwise. */
  partialPattern: PartialPattern | null;
  /** Gradients to define once in `<defs>` (empty with solid bars). */
  gradients: BarGradientDef[];
}

/**
 * Horizontal scroll of the category axis (C20). Present only when `minBandPx` is given and the
 * categories do not fit: the renderer draws the layout at `contentWidth` inside a scroller and keeps
 * the value axis (the first `axisWidth` px) fixed.
 */
export interface ScrollLayout {
  /** Total width of the drawing, px (`layout.width` equals it). */
  contentWidth: number;
  /** Width reserved to the value axis at the left (`plot.x`), px. */
  axisWidth: number;
  /** Width of the visible viewport that was requested, px. */
  viewportWidth: number;
}

const PAD = 10;
const TICK_GAP = 6;
/** Share of each category band occupied by bars (the rest is spacing). */
const BAND_FILL = 0.7;

/**
 * Pure layout for the bar chart: value domain, margins, scales and every shape to draw.
 * Keeping it outside the component makes it fast to unit test and reusable (no DOM needed).
 */
export function computeBarLayout(o: BarLayoutOptions): BarLayout {
  const layout = computeBarLayoutAt(o);
  const minBand = o.minBandPx;
  if (!minBand || !(minBand > 0) || o.horizontal || layout.categoryCenters.length === 0)
    return layout;
  const count = layout.categoryCenters.length;
  const right = layout.width - layout.plot.x - layout.plot.w;
  if (layout.plot.w / count >= minBand) return layout;
  // Does not fit: lay out at the width where every band is `minBandPx`, with the same margins.
  // With upright labels the left margin can only shrink, so the band never ends below the minimum.
  const contentWidth = Math.ceil(layout.plot.x + count * minBand + right);
  const wide = computeBarLayoutAt({ ...o, width: contentWidth });
  wide.scroll = { contentWidth, axisWidth: wide.plot.x, viewportWidth: o.width };
  return wide;
}

function computeBarLayoutAt(o: BarLayoutOptions): BarLayout {
  const fontSize = o.fontSize ?? 12;
  const valueFont = o.valueFontSize ?? fontSize;
  const { horizontal, stacked, categories, series, format } = o;
  const categoryCount = categories.length;
  const seriesCount = series.length;
  const showValueAxis = o.showValueAxis ?? true;
  const showCategoryAxis = o.showCategoryAxis ?? true;
  const bandFill = clamp(
    o.categoryGapRatio != null && Number.isFinite(o.categoryGapRatio)
      ? 1 - clamp(o.categoryGapRatio, 0, 0.9)
      : (o.barWidth ?? BAND_FILL),
    0.1,
    1,
  );
  const partialFrom = resolvePartialFrom(o.partialFrom, categoryCount);
  const partialLabel = o.partialLabel ?? PARTIAL_LABEL;

  // 1. Value domain (grouped: raw values; stacked: per-category positive and negative sums).
  let min = 0;
  let max = 0;
  let integer = true;
  const formattedValues: string[] = [];
  for (let ci = 0; ci < categoryCount; ci++) {
    let positive = 0;
    let negative = 0;
    for (const s of series) {
      const value = s.data[ci];
      if (!isFiniteValue(value)) continue;
      if (!Number.isInteger(value)) integer = false;
      formattedValues.push(format(value));
      if (stacked) {
        if (value >= 0) positive += value;
        else negative += value;
      } else {
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }
    if (stacked) {
      min = Math.min(min, negative);
      max = Math.max(max, positive);
    }
  }
  // Reference lines and markers share the scale of the bars.
  const extra = [
    ...referenceValues(o.referenceLines),
    ...(o.markers ?? []).flatMap((m) => m.data.filter(isFiniteValue)),
  ];
  for (const value of extra) {
    min = Math.min(min, value);
    max = Math.max(max, value);
    if (!Number.isInteger(value)) integer = false;
  }
  const valueAxisLength = horizontal ? o.width : o.height;
  const tickCount = clamp(Math.round(valueAxisLength / (horizontal ? 110 : 60)), 2, 8);
  const domain = niceDomain(min, max, tickCount, integer);
  const tickLabels = domain.ticks.map(o.axisFormat ?? format);

  // 2. Margins, estimated from label widths (SVG text cannot be measured before render).
  const tickLabelWidth = maxWidth(tickLabels, fontSize);
  const categoryLabelWidth = maxWidth(categories, fontSize);
  const valueLabelWidth = o.showValues ? maxWidth(formattedValues, valueFont) : 0;
  // Value labels of negative bars sit on the far side of the baseline: reserve room for them.
  const negativeLabelRoom = o.showValues && !stacked && min < 0;
  let left: number;
  let right: number;
  let top: number;
  let bottom = showCategoryAxis || horizontal ? fontSize + TICK_GAP + PAD : PAD;
  // Horizontal: names longer than the label column wrap into two lines when the band is tall
  // enough ("Sala Resolutoria" → "Sala" / "Resolutoria"); vertical: labels that do not fit their
  // band are rotated (fitBottomLabels).
  let wrapped: string[][] | null = null;
  let bottomFit = fitBottomLabels([], 1, fontSize);
  // R1: an explicit label column or line count switches the horizontal labels to word cuts.
  const explicitLabels =
    o.categoryLabelLines !== undefined || typeof o.categoryLabelWidth === 'number';
  if (horizontal) {
    if (!showValueAxis) bottom = PAD;
    let labelSpace =
      typeof o.categoryLabelWidth === 'number' && o.categoryLabelWidth > 0
        ? Math.min(o.categoryLabelWidth, Math.max(0, o.width - 2 * PAD))
        : Math.min(categoryLabelWidth, o.width * 0.35);
    const bandGuess = (o.height - PAD - bottom) / Math.max(1, categoryCount);
    const twoLines =
      o.categoryLabelLines === 2
        ? bandGuess >= fontSize * 2 * LINE_HEIGHT
        : o.categoryLabelLines !== 1 && bandGuess >= fontSize * 2.4;
    if (showCategoryAxis && categoryLabelWidth > labelSpace && twoLines) {
      wrapped = categories.map((c) => wrapLabel(c, labelSpace, fontSize, 2));
      labelSpace = Math.min(labelSpace, maxWidth(wrapped.flat(), fontSize));
    }
    left = showCategoryAxis ? labelSpace + TICK_GAP + 2 : PAD;
    if (negativeLabelRoom) left += valueLabelWidth + 4;
    // Annotation flags sit at the left edge of the plot in horizontal charts.
    if (o.annotationRoom) left += o.annotationRoom;
    right = PAD + (o.showValues ? valueLabelWidth + 4 : 0);
    top = PAD;
  } else {
    left = showValueAxis ? tickLabelWidth + TICK_GAP + 2 : PAD;
    right = PAD;
    top = PAD + (o.showValues ? valueFont + 4 : 0) + (o.annotationRoom ?? 0);
    if (showCategoryAxis) {
      const bandGuess = (o.width - left - right) / Math.max(1, categoryCount);
      bottomFit = fitBottomLabels(categories, bandGuess, fontSize, { rotation: o.labelRotation });
      if (bottomFit.rotate) {
        bottom = TICK_GAP + bottomFit.height + PAD;
        left = Math.max(left, bottomFit.reachLeft - bandGuess / 2 + 4);
      } else if (bottomFit.lines) {
        // `labelRotation: 0` with two straight lines: the second line needs its room.
        bottom = TICK_GAP + bottomFit.height + PAD;
      }
    }
    if (negativeLabelRoom) bottom += valueFont + 4;
  }
  const plot: Rect = {
    x: left,
    y: top,
    w: Math.max(1, o.width - left - right),
    h: Math.max(1, o.height - top - bottom),
  };

  // 3. Scales: values along one axis, category bands along the other.
  const toPx = horizontal
    ? scaleLinear(domain.min, domain.max, plot.x, plot.x + plot.w)
    : scaleLinear(domain.min, domain.max, plot.y + plot.h, plot.y);
  const zero = toPx(0);
  const bandOrigin = horizontal ? plot.y : plot.x;
  const band = (horizontal ? plot.h : plot.w) / Math.max(1, categoryCount);
  const { groupSize, slot, lead, thickness } = barGeometry(
    band,
    bandFill,
    stacked ? 1 : seriesCount,
    o,
  );
  const gradients = new Map<string, BarGradientDef>();

  // 4. Bars and value labels.
  const bars: BarShape[] = [];
  const valueLabels: ValueLabel[] = [];
  const labelOffset = valueFont / 2 + 3;
  for (let ci = 0; ci < categoryCount; ci++) {
    const category = categories[ci];
    const groupStart = bandOrigin + ci * band + (band - groupSize) / 2;
    let positive = 0;
    let negative = 0;
    let drawn = 0;
    const firstBar = bars.length;
    for (let si = 0; si < seriesCount; si++) {
      const s = series[si];
      const value = s.data[ci];
      if (!isFiniteValue(value)) continue;
      drawn++;
      let from: number;
      let to: number;
      if (stacked) {
        if (value >= 0) {
          from = positive;
          positive += value;
          to = positive;
        } else {
          to = negative;
          negative += value;
          from = negative;
        }
      } else {
        from = Math.min(0, value);
        to = Math.max(0, value);
      }
      const p0 = toPx(from);
      const p1 = toPx(to);
      const along = stacked ? groupStart : groupStart + si * slot + lead;
      const start = Math.min(p0, p1);
      const length = Math.abs(p1 - p0);
      const rect: Rect = horizontal
        ? { x: round2(start), y: round2(along), w: round2(length), h: round2(thickness) }
        : { x: round2(along), y: round2(start), w: round2(thickness), h: round2(length) };
      const valueLabel = format(value);
      const key = `${s.index}-${ci}`;
      const partial = partialFrom !== null && ci >= partialFrom;
      const label =
        seriesCount > 1 ? `${category}, ${s.name}: ${valueLabel}` : `${category}: ${valueLabel}`;
      const color = o.colorBySign
        ? value < 0
          ? SIGN_COLORS.negative
          : SIGN_COLORS.positive
        : s.color;
      const gradient = barGradient(s, o, value < 0, horizontal, color, gradients);
      bars.push({
        key,
        seriesIndex: s.index,
        categoryIndex: ci,
        series: s.name,
        category,
        value,
        valueLabel,
        ariaLabel: partial ? `${label} (${partialLabel})` : label,
        partial,
        color,
        radius: 0,
        d: '',
        ...rect,
        ...(gradient ? { gradient } : {}),
      });
      if (o.showValues && !stacked) {
        valueLabels.push(
          horizontal
            ? {
                key,
                x: round2(value >= 0 ? rect.x + rect.w + 4 : rect.x - 4),
                y: round2(rect.y + rect.h / 2),
                anchor: value >= 0 ? 'start' : 'end',
                text: valueLabel,
              }
            : {
                key,
                x: round2(rect.x + rect.w / 2),
                y: round2(value >= 0 ? rect.y - labelOffset : rect.y + rect.h + labelOffset),
                anchor: 'middle',
                text: valueLabel,
              },
        );
      }
    }
    if (o.showValues && stacked && drawn > 0) {
      const end = toPx(positive);
      const center = groupStart + groupSize / 2;
      const text = format(positive + negative);
      valueLabels.push(
        horizontal
          ? { key: `t-${ci}`, x: round2(end + 4), y: round2(center), anchor: 'start', text }
          : {
              key: `t-${ci}`,
              x: round2(center),
              y: round2(end - labelOffset),
              anchor: 'middle',
              text,
            },
      );
    }
    shapeBars(bars.slice(firstBar), o.barRadius, horizontal, stacked);
  }

  // 5. Axes: value ticks with grid lines, category ticks and the zero baseline. Tick labels that
  // would overlap along the axis keep one of every N (the grid keeps every line).
  const gridLines: Line[] = [];
  const tickSpacing =
    domain.ticks.length > 1 ? Math.abs(toPx(domain.ticks[1]) - toPx(domain.ticks[0])) : 0;
  const shownTicks = new Set(
    visibleTickIndexes(domain.ticks.length, tickSpacing, horizontal ? tickLabelWidth : fontSize),
  );
  const allValueTicks: AxisTick[] = domain.ticks.map((tick, i) => {
    const p = round2(toPx(tick));
    const label = tickLabels[i];
    if (horizontal) {
      gridLines.push({ key: `g${i}`, x1: p, y1: plot.y, x2: p, y2: round2(plot.y + plot.h) });
      return {
        key: `v${i}`,
        x: p,
        y: round2(plot.y + plot.h + TICK_GAP + fontSize / 2),
        anchor: 'middle',
        label,
        title: label,
      };
    }
    gridLines.push({ key: `g${i}`, x1: plot.x, y1: p, x2: round2(plot.x + plot.w), y2: p });
    return { key: `v${i}`, x: plot.x - TICK_GAP, y: p, anchor: 'end', label, title: label };
  });
  const valueTicks = allValueTicks.filter((_, i) => shownTicks.has(i));
  // Category labels move away from the baseline when negative value labels need the space.
  const categoryShift = negativeLabelRoom ? (horizontal ? valueLabelWidth + 4 : valueFont + 4) : 0;
  const thinned = !horizontal && showCategoryAxis && bottomFit.visible.length < categoryCount;
  const allCategoryTicks: AxisTick[] = categories.map((category, i) => {
    const center = round2(bandOrigin + i * band + band / 2);
    if (horizontal) {
      const lines = wrapped?.[i];
      const room = plot.x - TICK_GAP - categoryShift - 2;
      return {
        key: `c${i}`,
        x: round2(plot.x - TICK_GAP - categoryShift),
        y: center,
        anchor: 'end',
        label:
          lines && lines.length > 1
            ? lines.join(' ')
            : explicitLabels
              ? truncateAtWord(category, room, fontSize)
              : truncateLabel(category, room, fontSize),
        ...(lines && lines.length > 1 ? { lines } : {}),
        title: category,
      };
    }
    const y = plot.y + plot.h + TICK_GAP + categoryShift;
    const straightLines = !bottomFit.rotate ? bottomFit.lines?.[i] : undefined;
    if (bottomFit.lines && !bottomFit.rotate) {
      // `labelRotation: 0`: straight labels in up to two lines, centred on `y` by the renderers
      // (first `dy` = −0.6em per extra line); measured to fit their band, never cut.
      const extra = straightLines ? ((straightLines.length - 1) * LINE_HEIGHT * fontSize) / 2 : 0;
      return {
        key: `c${i}`,
        x: center,
        y: round2(y + fontSize / 2 + extra),
        anchor: 'middle',
        label: category,
        ...(straightLines ? { lines: straightLines } : {}),
        title: category,
      };
    }
    return bottomFit.rotate
      ? {
          key: `c${i}`,
          x: center,
          y: round2(y + (fontSize * 0.82) / 2),
          anchor: 'end',
          label: bottomFit.labels[i],
          rotate: bottomFit.rotate,
          title: category,
        }
      : {
          key: `c${i}`,
          x: thinned ? clampLabelX(center, estimateTextWidth(category, fontSize), o.width) : center,
          y: round2(y + fontSize / 2),
          anchor: 'middle',
          label: thinned ? category : truncateLabel(category, band - 4, fontSize),
          title: category,
        };
  });
  // Dense axes draw one label of every N (bottom: fitBottomLabels; left: by row height).
  const shownCategories = new Set(
    horizontal
      ? visibleTickIndexes(categoryCount, band, fontSize)
      : showCategoryAxis
        ? bottomFit.visible
        : categories.map((_, i) => i),
  );
  const categoryTicks = allCategoryTicks.filter((_, i) => shownCategories.has(i));
  const referenceLines = layoutReferenceLines(o.referenceLines, {
    plot,
    horizontal,
    toPx,
    format,
    width: o.width,
    fontSize,
  });
  // Markers: a tick across the category group (or a rhombus) at the value of the mark.
  const markers: BarMarkerView[] = [];
  (o.markers ?? []).forEach((marker, mi) => {
    const shape = marker.shape ?? 'tick';
    const color = marker.color ?? MARKER_COLOR;
    for (let ci = 0; ci < categoryCount; ci++) {
      const value = marker.data[ci];
      if (!isFiniteValue(value)) continue;
      const center = bandOrigin + ci * band + band / 2;
      const p = round2(toPx(value));
      const half = Math.max(4, groupSize / 2);
      const r = 5;
      const [cx, cy] = horizontal ? [p, round2(center)] : [round2(center), p];
      const valueText = format(value);
      markers.push({
        key: `m${mi}-${ci}`,
        markerIndex: mi,
        categoryIndex: ci,
        name: marker.name,
        category: categories[ci],
        value,
        valueText,
        color,
        shape,
        x1: horizontal ? p : round2(center - half),
        y1: horizontal ? round2(center - half) : p,
        x2: horizontal ? p : round2(center + half),
        y2: horizontal ? round2(center + half) : p,
        d: `M${cx} ${round2(cy - r)}L${round2(cx + r)} ${cy}L${cx} ${round2(cy + r)}L${round2(cx - r)} ${cy}Z`,
        ariaLabel: `${categories[ci]}, ${marker.name}: ${valueText}`,
      });
    }
  });
  const axisLine: Line = horizontal
    ? { key: 'axis', x1: round2(zero), y1: plot.y, x2: round2(zero), y2: round2(plot.y + plot.h) }
    : { key: 'axis', x1: plot.x, y1: round2(zero), x2: round2(plot.x + plot.w), y2: round2(zero) };

  return {
    width: o.width,
    height: o.height,
    horizontal,
    plot,
    categoryCenters: categories.map((_, i) => round2(bandOrigin + i * band + band / 2)),
    bars,
    gridLines,
    valueTicks: showValueAxis ? valueTicks : [],
    categoryTicks: showCategoryAxis ? categoryTicks : [],
    axisLine,
    valueLabels,
    referenceLines,
    markers,
    partialFrom,
    partialLabel,
    partialPattern: bars.some((b) => b.partial) ? PARTIAL_PATTERN : null,
    gradients: [...gradients.values()],
  };
}

/**
 * Thickness of the bars, distance between the starts of two bars of a group (`slot`), offset of
 * the first one (`lead`) and size of the group, centred in its band. Without the px options the
 * 0.14 geometry is kept expression by expression so nothing moves.
 */
function barGeometry(
  band: number,
  bandFill: number,
  n: number,
  o: BarLayoutOptions,
): { groupSize: number; slot: number; lead: number; thickness: number } {
  const fixed = positive(o.barThicknessPx);
  const gapPx = o.barGapPx != null && Number.isFinite(o.barGapPx) ? Math.max(0, o.barGapPx) : null;
  const min = positive(o.barMinThicknessPx);
  const max = positive(o.barMaxThicknessPx);
  if (fixed === null && gapPx === null && min === null && max === null) {
    const groupSize = band * bandFill;
    const slot = groupSize / Math.max(1, n);
    const gap = n <= 1 ? 0 : Math.min(2, slot * 0.2);
    return { groupSize, slot, lead: gap / 2, thickness: Math.max(1, slot - gap) };
  }
  const count = Math.max(1, n);
  const gap = n <= 1 ? 0 : (gapPx ?? Math.min(2, ((band * bandFill) / count) * 0.2));
  let thickness = fixed ?? (band * bandFill - (count - 1) * gap) / count;
  if (fixed === null) thickness = clamp(thickness, min ?? 1, max ?? Infinity);
  // Never wider than the band: the group would cover its neighbours.
  thickness = Math.max(1, Math.min(thickness, (band - (count - 1) * gap) / count));
  return {
    groupSize: count * thickness + (count - 1) * gap,
    slot: thickness + gap,
    lead: 0,
    thickness,
  };
}

/** A finite number above 0, or `null`. */
function positive(value: number | undefined): number | null {
  return value != null && Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Key of the gradient of a bar (registering its definition), or `undefined` for a solid bar.
 * `along` runs from the base of the bar to its end, so negative bars get their own mirror.
 */
function barGradient(
  s: ResolvedSeries,
  o: BarLayoutOptions,
  negative: boolean,
  horizontal: boolean,
  color: string,
  defs: Map<string, BarGradientDef>,
): string | undefined {
  if ((s.fill ?? o.fill ?? 'solid') !== 'gradient') return undefined;
  const g = { ...o.gradient, ...s.gradient };
  const across = g.direction === 'across';
  // Colored by sign, both signs of a series need their own color even across the bar.
  const tone = o.colorBySign ? (negative ? '-neg' : '-pos') : '';
  const key = `${s.index}-${across ? 'x' : negative ? 'n' : 'p'}${tone}`;
  if (!defs.has(key)) {
    // Fractions of the bar box: x1/y1 = start (light), x2/y2 = end (full color).
    const [x1, y1, x2, y2] = across
      ? horizontal
        ? [0, 0, 0, 1]
        : [0, 0, 1, 0]
      : horizontal
        ? negative
          ? [1, 0, 0, 0]
          : [0, 0, 1, 0]
        : negative
          ? [0, 0, 0, 1]
          : [0, 1, 0, 0];
    defs.set(key, {
      key,
      color,
      x1,
      y1,
      x2,
      y2,
      from: clamp(g.from ?? GRADIENT_FROM, 0, 1),
      to: clamp(g.to ?? GRADIENT_TO, 0, 1),
    });
  }
  return key;
}

/** Default opacities of a bar gradient (light start, full end). */
export const GRADIENT_FROM = 0.35;
export const GRADIENT_TO = 1;

/** Which end of a bar is away from the baseline. */
export type BarEnd = 'top' | 'bottom' | 'left' | 'right';

/**
 * Gives every bar of one category its path. Grouped: each bar is rounded at its far end.
 * Stacked: only the outermost positive and the outermost negative segment are rounded, at
 * their outer end; the seams between segments and the base on the baseline stay square, so the
 * stack reads as a single bar instead of a pile of pills.
 */
function shapeBars(group: BarShape[], radius: number, horizontal: boolean, stacked: boolean): void {
  const farEnd = (positive: boolean): BarEnd =>
    horizontal ? (positive ? 'right' : 'left') : positive ? 'top' : 'bottom';
  const rounded = new Set<BarShape>();
  if (stacked) {
    const positives = group.filter((b) => b.value > 0);
    const negatives = group.filter((b) => b.value < 0);
    if (positives.length) rounded.add(positives[positives.length - 1]);
    if (negatives.length) rounded.add(negatives[negatives.length - 1]);
  } else {
    for (const bar of group) rounded.add(bar);
  }
  for (const bar of group) {
    const end = farEnd(bar.value >= 0);
    bar.radius = rounded.has(bar) ? clampRadius(bar, radius, end) : 0;
    bar.d = barPath(bar, bar.radius, end);
  }
}

/** The radius cannot exceed half the bar thickness nor the bar length. */
function clampRadius(rect: Rect, radius: number, end: BarEnd): number {
  const vertical = end === 'top' || end === 'bottom';
  const thickness = vertical ? rect.w : rect.h;
  const length = vertical ? rect.h : rect.w;
  return round2(Math.max(0, Math.min(radius, thickness / 2, length)));
}

/**
 * Path of a rectangle whose two corners at `end` are rounded by `radius` (0 → plain rectangle).
 * Drawn clockwise; shared by both renderers so a bar is the same shape everywhere.
 */
export function barPath(rect: Rect, radius: number, end: BarEnd): string {
  const x0 = round2(rect.x);
  const y0 = round2(rect.y);
  const x1 = round2(rect.x + rect.w);
  const y1 = round2(rect.y + rect.h);
  const r = round2(radius);
  if (r <= 0) return `M${x0},${y0}H${x1}V${y1}H${x0}Z`;
  const arc = `A${r},${r} 0 0 1 `;
  switch (end) {
    case 'top':
      return `M${x0},${y1}V${round2(y0 + r)}${arc}${round2(x0 + r)},${y0}H${round2(x1 - r)}${arc}${x1},${round2(y0 + r)}V${y1}Z`;
    case 'bottom':
      return `M${x0},${y0}H${x1}V${round2(y1 - r)}${arc}${round2(x1 - r)},${y1}H${round2(x0 + r)}${arc}${x0},${round2(y1 - r)}Z`;
    case 'right':
      return `M${x0},${y0}H${round2(x1 - r)}${arc}${x1},${round2(y0 + r)}V${round2(y1 - r)}${arc}${round2(x1 - r)},${y1}H${x0}Z`;
    case 'left':
      return `M${round2(x0 + r)},${y0}H${x1}V${y1}H${round2(x0 + r)}${arc}${x0},${round2(y1 - r)}V${round2(y0 + r)}${arc}${round2(x0 + r)},${y0}Z`;
  }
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
