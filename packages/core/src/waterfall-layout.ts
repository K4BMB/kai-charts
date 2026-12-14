import type { TooltipRow } from './bar-chart.js';
import { barPath, type AxisTick, type Line, type Rect, type ValueLabel } from './bar-layout.js';
import { seriesColor } from './palette.js';
import { niceDomain, scaleLinear } from './scale.js';
import {
  LINE_HEIGHT,
  clampLabelX,
  estimateTextWidth,
  fitBottomLabels,
  round2,
  truncateLabel,
} from './text.js';
import { SIGN_COLORS, clamp } from './tone.js';
import type { ChartValue, ValueFormatter } from './types.js';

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
  const fontSize = o.fontSize ?? 12;
  const { categories, format } = o;
  const count = categories.length;
  const showValues = o.showValues ?? true;
  const colors = { ...WATERFALL_COLORS, ...o.colors };
  const missingText = o.missingText ?? 'sin dato';
  const cumulativeName = o.cumulativeText ?? 'Acumulado';
  const totals = new Set(
    (o.totalIndexes ?? (count > 1 ? [0, count - 1] : [0])).filter((i) => i >= 0 && i < count),
  );

  // 1. Running levels (domain units).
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

  // 2. Domain, margins and scales.
  let min = 0;
  let max = 0;
  let integer = true;
  for (const l of levels) {
    if (l.kind === 'missing') continue;
    min = Math.min(min, l.from, l.to);
    max = Math.max(max, l.from, l.to);
    if (!Number.isInteger(l.value)) integer = false;
  }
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
