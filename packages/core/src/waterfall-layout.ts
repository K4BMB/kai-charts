import type { TooltipRow, TooltipState } from './bar-chart.js';
import { barPath, type AxisTick, type Line, type Rect, type ValueLabel } from './bar-layout.js';
import { seriesColor } from './palette.js';
import { niceDomain, scaleLinear } from './scale.js';
import {
  LINE_HEIGHT,
  clampLabelX,
  estimateTextWidth,
  fitBottomLabels,
  measureLabel,
  round2,
  splitLines,
  truncateAtWord,
  truncateLabel,
  visibleTickIndexes,
} from './text.js';
import { SIGN_COLORS, clamp } from './tone.js';
import type { ChartValue, ValueFormatter } from './types.js';

/** `vertical`: steps as columns (default); `horizontal`: steps as rows, for long step names. */
export type WaterfallOrientation = 'vertical' | 'horizontal';

/** Colors of a waterfall: steps that go up, steps that go down and total bars. */
export interface WaterfallColors {
  up?: string;
  down?: string;
  total?: string;
}

export interface WaterfallLayoutOptions {
  width: number;
  height: number;
  categories: readonly string[];
  /** One value per step: positive goes up, negative goes down; `null` = no data. */
  data: readonly ChartValue[];
  /** Steps drawn from zero in the total color (default: first and last). */
  totalIndexes?: readonly number[];
  format: ValueFormatter;
  /** Formatter of the value-axis ticks only (default `format`): compact amounts on the axis. */
  axisFormat?: ValueFormatter;
  /** Value label on every bar (default `true`). */
  showValues?: boolean;
  colors?: WaterfallColors;
  /** Label of a step without data (default `sin dato`). */
  missingText?: string;
  /** Label of the running total in tooltips and aria labels (default `Acumulado`). */
  cumulativeText?: string;
  fontSize?: number;
  /**
   * `horizontal`: one row per step from top to bottom, values along x and the full step names at
   * the left (in two lines when the row is ≥ 2.4 × the font size). Give it ~32 px per step.
   */
  orientation?: WaterfallOrientation;
}

/** `zero`: an intermediate step of exactly 0 (also `-0`), drawn as a neutral line. */
export type WaterfallStepKind = 'up' | 'down' | 'zero' | 'total' | 'missing';

export interface WaterfallStepView {
  key: string;
  index: number;
  category: string;
  kind: WaterfallStepKind;
  /** Value of the step (`null` when missing). */
  value: number | null;
  /** Running total after the step (unchanged by a missing step; `null` before any data). */
  cumulative: number | null;
  /** Formatted step value with its sign for up/down steps (`+120`, `-300`), plain for totals and `0`. */
  valueText: string;
  cumulativeText: string;
  /** Bar box and path (zero-size for a missing step). */
  x: number;
  y: number;
  w: number;
  h: number;
  d: string;
  color: string;
  ariaLabel: string;
}

export interface WaterfallConnector extends Line {
  /** Crosses one or more steps without data (drawn dashed). */
  gap: boolean;
}

export interface WaterfallLayout {
  width: number;
  height: number;
  plot: Rect;
  steps: WaterfallStepView[];
  connectors: WaterfallConnector[];
  gridLines: Line[];
  valueTicks: AxisTick[];
  categoryTicks: AxisTick[];
  axisLine: Line;
  valueLabels: ValueLabel[];
  /** `sin dato` labels of missing steps. */
  missingLabels: ValueLabel[];
  /** Present (`true`) only for `orientation: 'horizontal'`. */
  horizontal?: true;
}

const PAD = 10;
const TICK_GAP = 6;
const BAND_FILL = 0.6;
/** Thickness of the neutral line of a zero step, in px. */
const ZERO_LINE = 2;

export const WATERFALL_COLORS: Required<WaterfallColors> = {
  up: SIGN_COLORS.positive,
  down: SIGN_COLORS.negative,
  total: seriesColor(0),
};

/**
 * Waterfall (bridge) layout. Intermediate steps float: each starts where the running total
 * ended. Total steps start at zero and reset the running total. A `null` step draws no bar and
 * is labelled `sin dato`; the next steps continue from the last known position — zero is never
 * assumed and a missing total is never computed from the others.
 */
export function computeWaterfallLayout(o: WaterfallLayoutOptions): WaterfallLayout {
  return o.orientation === 'horizontal' ? horizontalWaterfall(o) : verticalWaterfall(o);
}

/** A step in domain units: where its bar starts and ends and the running total after it. */
interface WaterfallLevel {
  index: number;
  category: string;
  kind: WaterfallStepKind;
  value: number | null;
  from: number;
  to: number;
  cumulative: number | null;
}

/** Running levels of the steps, their labels and the value domain (both orientations). */
function waterfallLevels(o: WaterfallLayoutOptions) {
  const { categories, format } = o;
  const count = categories.length;
  const missingText = o.missingText ?? 'sin dato';
  const totals = new Set(
    (o.totalIndexes ?? (count > 1 ? [0, count - 1] : [0])).filter((i) => i >= 0 && i < count),
  );
  let running = 0;
  let started = false;
  const levels = categories.map((category, index) => {
    const raw = o.data[index];
    // `-0` (e.g. `-missing` with nothing missing) is a plain zero: never «-0», never a drop.
    const value = typeof raw === 'number' && Number.isFinite(raw) ? (raw === 0 ? 0 : raw) : null;
    if (value === null) {
      return {
        index,
        category,
        kind: 'missing' as const,
        value,
        from: running,
        to: running,
        cumulative: started ? running : null,
      };
    }
    started = true;
    if (totals.has(index)) {
      running = value;
      return {
        index,
        category,
        kind: 'total' as const,
        value,
        from: 0,
        to: value,
        cumulative: value,
      };
    }
    const from = running;
    running += value;
    return {
      index,
      category,
      kind: value === 0 ? ('zero' as const) : value > 0 ? ('up' as const) : ('down' as const),
      value,
      from,
      to: running,
      cumulative: running,
    };
  });

  const signed = (value: number) => (value > 0 ? `+${format(value)}` : format(value));
  const texts = levels.map((l) =>
    l.value === null ? missingText : l.kind === 'total' ? format(l.value) : signed(l.value),
  );
  let min = 0;
  let max = 0;
  let integer = true;
  for (const l of levels) {
    if (l.kind === 'missing') continue;
    min = Math.min(min, l.from, l.to);
    max = Math.max(max, l.from, l.to);
    if (!Number.isInteger(l.value)) integer = false;
  }
  return { levels: levels as WaterfallLevel[], texts, min, max, integer, missingText };
}

function verticalWaterfall(o: WaterfallLayoutOptions): WaterfallLayout {
  const fontSize = o.fontSize ?? 12;
  const { categories, format } = o;
  const count = categories.length;
  const showValues = o.showValues ?? true;
  const colors = { ...WATERFALL_COLORS, ...o.colors };
  const cumulativeName = o.cumulativeText ?? 'Acumulado';
  const { levels, texts, min, max, integer, missingText } = waterfallLevels(o);

  // 2. Domain, margins and scales.
  const tickCount = clamp(Math.round(o.height / 60), 2, 8);
  const domain = niceDomain(min, max, tickCount, integer);
  const tickLabels = domain.ticks.map(o.axisFormat ?? format);
  let left = Math.max(...tickLabels.map((t) => estimateTextWidth(t, fontSize)), 0) + TICK_GAP + 2;
  const labelRoom = showValues ? fontSize + 4 : 0;
  const top = PAD + labelRoom;
  // Step names wider than their band are split in two lines first, then rotated (in up to two
  // lines), never cut in the middle of a word (fitBottomLabels `wrap`).
  const bandGuess = (o.width - left - PAD) / Math.max(1, count);
  const bottomFit = fitBottomLabels(categories, bandGuess, fontSize, { wrap: true });
  if (bottomFit.rotate) left = Math.max(left, bottomFit.reachLeft - bandGuess / 2 + 4);
  const bottom = bottomFit.height + TICK_GAP + PAD + (min < 0 ? labelRoom : 0);
  const plot: Rect = {
    x: left,
    y: top,
    w: Math.max(1, o.width - left - PAD),
    h: Math.max(1, o.height - top - bottom),
  };
  const toY = scaleLinear(domain.min, domain.max, plot.y + plot.h, plot.y);
  const band = plot.w / Math.max(1, count);
  const thickness = Math.max(1, band * BAND_FILL);

  // 3. Bars, labels and connectors.
  const labelOffset = fontSize / 2 + 3;
  const steps: WaterfallStepView[] = [];
  const valueLabels: ValueLabel[] = [];
  const missingLabels: ValueLabel[] = [];
  for (const l of levels) {
    const center = plot.x + l.index * band + band / 2;
    const x = round2(center - thickness / 2);
    const key = `s${l.index}`;
    const valueText = texts[l.index];
    const cumulativeText = l.cumulative === null ? missingText : format(l.cumulative);
    if (l.kind === 'missing') {
      steps.push({
        key,
        index: l.index,
        category: l.category,
        kind: 'missing',
        value: null,
        cumulative: l.cumulative,
        valueText,
        cumulativeText,
        x,
        y: round2(toY(l.from)),
        w: 0,
        h: 0,
        d: '',
        color: 'transparent',
        ariaLabel: `${l.category}: ${missingText}`,
      });
      missingLabels.push({
        key,
        x: round2(center),
        y: round2(toY(l.from) - labelOffset),
        anchor: 'middle',
        text: missingText,
      });
      continue;
    }
    const y0 = toY(Math.max(l.from, l.to));
    const y1 = toY(Math.min(l.from, l.to));
    // A zero step is a thin neutral line (total color) at the running level.
    const rect: Rect =
      l.kind === 'zero'
        ? { x, y: round2(y0 - ZERO_LINE / 2), w: round2(thickness), h: ZERO_LINE }
        : { x, y: round2(y0), w: round2(thickness), h: round2(Math.max(1, y1 - y0)) };
    const color = l.kind === 'zero' ? colors.total : colors[l.kind];
    steps.push({
      key,
      index: l.index,
      category: l.category,
      kind: l.kind,
      value: l.value,
      cumulative: l.cumulative,
      valueText,
      cumulativeText,
      ...rect,
      d: barPath(rect, 0, 'top'),
      color,
      ariaLabel:
        l.kind === 'total'
          ? `${l.category}: ${valueText}`
          : `${l.category}: ${valueText} (${cumulativeName.toLowerCase()} ${cumulativeText})`,
    });
    if (showValues) {
      const below = l.kind === 'down' || (l.kind === 'total' && l.value! < 0);
      valueLabels.push({
        key,
        x: round2(center),
        y: round2(below ? rect.y + rect.h + labelOffset : rect.y - labelOffset),
        anchor: 'middle',
        text: valueText,
      });
    }
  }
  const connectors: WaterfallConnector[] = [];
  let previous: WaterfallStepView | undefined;
  for (const step of steps) {
    if (step.kind === 'missing') continue;
    if (previous) {
      const level = round2(toY(previous.cumulative!));
      connectors.push({
        key: `c${previous.index}-${step.index}`,
        x1: round2(previous.x + previous.w),
        y1: level,
        x2: step.x,
        y2: level,
        gap: step.index - previous.index > 1,
      });
    }
    previous = step;
  }

  // 4. Axes.
  const gridLines: Line[] = [];
  const valueTicks: AxisTick[] = domain.ticks.map((tick, i) => {
    const y = round2(toY(tick));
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
  const axisBottom = plot.y + plot.h + TICK_GAP + (min < 0 ? labelRoom : 0);
  const thinned = bottomFit.visible.length < count;
  const allCategoryTicks: AxisTick[] = categories.map((category, i) => {
    const lines = bottomFit.lines?.[i];
    // Lines are centred on `y` by the renderers (first `dy` = −0.6em per extra line).
    const extra = lines ? ((lines.length - 1) * LINE_HEIGHT * fontSize) / 2 : 0;
    // Wrapped straight labels were measured to fit their band: never cut them.
    if (bottomFit.lines && !bottomFit.rotate) {
      return {
        key: `c${i}`,
        x: round2(plot.x + i * band + band / 2),
        y: round2(axisBottom + fontSize / 2 + extra),
        anchor: 'middle',
        label: category,
        ...(lines ? { lines } : {}),
        title: category,
      };
    }
    return bottomFit.rotate
      ? {
          key: `c${i}`,
          x: round2(plot.x + i * band + band / 2),
          y: round2(axisBottom + (fontSize * 0.82) / 2 + extra * 0.82),
          anchor: 'end',
          label: bottomFit.labels[i],
          ...(lines ? { lines } : {}),
          rotate: bottomFit.rotate,
          title: category,
        }
      : {
          key: `c${i}`,
          x: thinned
            ? clampLabelX(
                plot.x + i * band + band / 2,
                estimateTextWidth(category, fontSize),
                o.width,
              )
            : round2(plot.x + i * band + band / 2),
          y: round2(axisBottom + fontSize / 2),
          anchor: 'middle',
          label: thinned ? category : truncateLabel(category, band - 4, fontSize),
          title: category,
        };
  });
  const shownCategories = new Set(bottomFit.visible);
  const categoryTicks = allCategoryTicks.filter((_, i) => shownCategories.has(i));
  const zero = round2(toY(0));
  return {
    width: o.width,
    height: o.height,
    plot,
    steps,
    connectors,
    gridLines,
    valueTicks,
    categoryTicks,
    axisLine: { key: 'axis', x1: plot.x, y1: zero, x2: round2(plot.x + plot.w), y2: zero },
    valueLabels,
    missingLabels,
  };
}

/**
 * Horizontal waterfall: one row per step from top to bottom, values along x (axis at the bottom),
 * the step names at the left in up to two lines (never rotated), vertical connectors at the
 * running total between consecutive rows and every value at the right end of its bar.
 */
function horizontalWaterfall(o: WaterfallLayoutOptions): WaterfallLayout {
  const fontSize = o.fontSize ?? 12;
  const { categories } = o;
  const count = categories.length;
  const showValues = o.showValues ?? true;
  const colors = { ...WATERFALL_COLORS, ...o.colors };
  const cumulativeName = o.cumulativeText ?? 'Acumulado';
  const { levels, texts, min, max, integer, missingText } = waterfallLevels(o);
  const widest = (labels: readonly string[]) =>
    labels.reduce((w, label) => Math.max(w, estimateTextWidth(label, fontSize)), 0);

  // Domain and margins: names at the left, value axis at the bottom, values at the right.
  const tickCount = clamp(Math.round(o.width / 110), 2, 8);
  const domain = niceDomain(min, max, tickCount, integer);
  const tickLabels = domain.ticks.map(o.axisFormat ?? o.format);
  const rightTexts = [
    ...(showValues ? texts : []),
    ...(levels.some((l) => l.kind === 'missing') ? [missingText] : []),
  ];
  const right = PAD + (rightTexts.length ? widest(rightTexts) + 4 : 0);
  const bottom = fontSize + TICK_GAP + PAD;
  // Names: whole on one line, else in two balanced lines when the row is tall enough, else cut
  // at a word (measured like the vertical waterfall's split names: `measureLabel`).
  const measured = (labels: readonly string[]) =>
    labels.reduce((w, label) => Math.max(w, measureLabel(label, fontSize)), 0);
  const room = Math.min(measured(categories), o.width * 0.35);
  const bandGuess = (o.height - PAD - bottom) / Math.max(1, count);
  const names = categories.map((c) => {
    if (measureLabel(c, fontSize) <= room) return [c];
    if (bandGuess < fontSize * 2.4) return [truncateAtWord(c, room, fontSize)];
    return splitLines(c, room, fontSize, 2) ?? firstLineThenCut(c, room, fontSize);
  });
  const labelSpace = Math.min(room, measured(names.flat()));
  const plot: Rect = {
    x: labelSpace + TICK_GAP + 2,
    y: PAD,
    w: Math.max(1, o.width - labelSpace - TICK_GAP - 2 - right),
    h: Math.max(1, o.height - PAD - bottom),
  };
  const toX = scaleLinear(domain.min, domain.max, plot.x, plot.x + plot.w);
  const band = plot.h / Math.max(1, count);
  const thickness = Math.max(1, band * BAND_FILL);

  const steps: WaterfallStepView[] = [];
  const valueLabels: ValueLabel[] = [];
  const missingLabels: ValueLabel[] = [];
  for (const l of levels) {
    const center = plot.y + l.index * band + band / 2;
    const y = round2(center - thickness / 2);
    const key = `s${l.index}`;
    const valueText = texts[l.index];
    const cumulativeText = l.cumulative === null ? missingText : o.format(l.cumulative);
    if (l.kind === 'missing') {
      const level = round2(toX(l.from));
      steps.push({
        key,
        index: l.index,
        category: l.category,
        kind: 'missing',
        value: null,
        cumulative: l.cumulative,
        valueText,
        cumulativeText,
        x: level,
        y,
        w: 0,
        h: 0,
        d: '',
        color: 'transparent',
        ariaLabel: `${l.category}: ${missingText}`,
      });
      missingLabels.push({
        key,
        x: round2(level + 4),
        y: round2(center),
        anchor: 'start',
        text: missingText,
      });
      continue;
    }
    const x0 = toX(Math.min(l.from, l.to));
    const x1 = toX(Math.max(l.from, l.to));
    // A zero step is a thin neutral line (total color) at the running level.
    const rect: Rect =
      l.kind === 'zero'
        ? { x: round2(x0 - ZERO_LINE / 2), y, w: ZERO_LINE, h: round2(thickness) }
        : { x: round2(x0), y, w: round2(Math.max(1, x1 - x0)), h: round2(thickness) };
    steps.push({
      key,
      index: l.index,
      category: l.category,
      kind: l.kind,
      value: l.value,
      cumulative: l.cumulative,
      valueText,
      cumulativeText,
      ...rect,
      d: barPath(rect, 0, 'right'),
      color: l.kind === 'zero' ? colors.total : colors[l.kind as 'up' | 'down' | 'total'],
      ariaLabel:
        l.kind === 'total'
          ? `${l.category}: ${valueText}`
          : `${l.category}: ${valueText} (${cumulativeName.toLowerCase()} ${cumulativeText})`,
    });
    if (showValues) {
      valueLabels.push({
        key,
        x: round2(rect.x + rect.w + 4),
        y: round2(center),
        anchor: 'start',
        text: valueText,
      });
    }
  }
  const connectors: WaterfallConnector[] = [];
  let previous: WaterfallStepView | undefined;
  for (const step of steps) {
    if (step.kind === 'missing') continue;
    if (previous) {
      const level = round2(toX(previous.cumulative!));
      connectors.push({
        key: `c${previous.index}-${step.index}`,
        x1: level,
        y1: round2(previous.y + previous.h),
        x2: level,
        y2: step.y,
        gap: step.index - previous.index > 1,
      });
    }
    previous = step;
  }

  // Axes: value ticks at the bottom (thinned when they would overlap), names at the left.
  const gridLines: Line[] = [];
  const tickSpacing =
    domain.ticks.length > 1 ? Math.abs(toX(domain.ticks[1]) - toX(domain.ticks[0])) : 0;
  const shownTicks = new Set(
    visibleTickIndexes(domain.ticks.length, tickSpacing, widest(tickLabels)),
  );
  const valueTicks: AxisTick[] = [];
  domain.ticks.forEach((tick, i) => {
    const x = round2(toX(tick));
    gridLines.push({ key: `g${i}`, x1: x, y1: plot.y, x2: x, y2: round2(plot.y + plot.h) });
    if (!shownTicks.has(i)) return;
    valueTicks.push({
      key: `v${i}`,
      x,
      y: round2(plot.y + plot.h + TICK_GAP + fontSize / 2),
      anchor: 'middle',
      label: tickLabels[i],
      title: tickLabels[i],
    });
  });
  const shownRows = new Set(visibleTickIndexes(count, band, fontSize));
  const categoryTicks: AxisTick[] = [];
  categories.forEach((category, i) => {
    if (!shownRows.has(i)) return;
    const lines = names[i];
    categoryTicks.push({
      key: `c${i}`,
      x: round2(plot.x - TICK_GAP),
      y: round2(plot.y + i * band + band / 2),
      anchor: 'end',
      label: lines.join(' '),
      ...(lines.length > 1 ? { lines } : {}),
      title: category,
    });
  });
  const zero = round2(toX(0));
  return {
    width: o.width,
    height: o.height,
    plot,
    steps,
    connectors,
    gridLines,
    valueTicks,
    categoryTicks,
    axisLine: { key: 'axis', x1: zero, y1: plot.y, x2: zero, y2: round2(plot.y + plot.h) },
    valueLabels,
    missingLabels,
    horizontal: true,
  };
}

/**
 * Tooltip of a step, in both orientations: above the bar (vertical) or at its end (horizontal,
 * opening to the left past 70 % of the width); a step without data anchors at its `sin dato`.
 */
export function waterfallTooltip(
  layout: WaterfallLayout,
  step: WaterfallStepView,
  valueName = 'Valor',
  cumulativeName = 'Acumulado',
): TooltipState {
  const rows = waterfallTooltipRows(step, valueName, cumulativeName);
  const missing = layout.missingLabels.find((m) => m.key === step.key);
  const base = { title: step.category, rows, index: step.index };
  if (layout.horizontal) {
    // At the bar end (or the «sin dato»), to its right; to its left when the box does not fit on
    // the right; above the row, centred on the end but kept inside the chart, when it fits on
    // neither side (a long name on a phone).
    const end = missing && step.kind === 'missing' ? missing.x : round2(step.x + step.w);
    const middle = missing && step.kind === 'missing' ? missing.y : round2(step.y + step.h / 2);
    const box = tooltipWidthGuess(step.category, rows);
    if (end + TOOLTIP_GAP + box <= layout.width) {
      return { ...base, x: end, y: middle, placement: 'right' };
    }
    if (end - TOOLTIP_GAP - box >= 0) return { ...base, x: end, y: middle, placement: 'left' };
    const half = box / 2;
    const x =
      box >= layout.width ? layout.width / 2 : Math.min(Math.max(end, half), layout.width - half);
    return { ...base, x: round2(x), y: round2(Math.min(step.y, middle)), placement: 'top' };
  }
  if (step.kind === 'missing' && missing) {
    return { ...base, x: missing.x, y: missing.y, placement: 'top' };
  }
  return { ...base, x: round2(step.x + step.w / 2), y: step.y, placement: 'top' };
}

/** Gap between an anchor and a side tooltip (`translate(8px, …)` in tooltip.css). */
const TOOLTIP_GAP = 8;

/**
 * Width a tooltip box will take (12 px text, bold title, 10 px side padding, `min-width: 120px`),
 * to choose a side where it fits. Measured like the labels (`measureLabel`), rounded up.
 */
function tooltipWidthGuess(title: string, rows: readonly TooltipRow[]): number {
  const rowWidth = rows.reduce(
    (w, row) =>
      Math.max(
        w,
        (row.color ? 14 : 0) + measureLabel(row.name, 12) + 6 + measureLabel(`= ${row.value}`, 12),
      ),
    0,
  );
  return Math.ceil(Math.max(120, measureLabel(title, 12) * 1.06 + 20, rowWidth + 20));
}

/**
 * Two lines when the name does not fit two whole lines (a phone): the first with the words that
 * fit, the rest cut at a word on the second. One cut line when not even the first word fits.
 */
function firstLineThenCut(text: string, room: number, fontSize: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  let first = '';
  let used = 0;
  for (const word of words) {
    const candidate = first ? `${first} ${word}` : word;
    if (measureLabel(candidate, fontSize) > room) break;
    first = candidate;
    used++;
  }
  if (!first || used >= words.length) return [truncateAtWord(text, room, fontSize)];
  return [first, truncateAtWord(words.slice(used).join(' '), room, fontSize)];
}

/** Tooltip rows of a step: its value (with sign) and the running total after it. */
export function waterfallTooltipRows(
  step: WaterfallStepView,
  valueName = 'Valor',
  cumulativeName = 'Acumulado',
): TooltipRow[] {
  const rows: TooltipRow[] = [
    {
      name: valueName,
      value: step.valueText,
      ...(step.kind === 'missing' ? {} : { color: step.color }),
    },
  ];
  if (step.kind !== 'total' && step.kind !== 'missing') {
    rows.push({ name: cumulativeName, value: step.cumulativeText });
  }
  return rows;
}
