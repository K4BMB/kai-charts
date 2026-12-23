import type { TooltipRow } from './bar-chart.js';
import type { Rect } from './bar-layout.js';
import { estimateTextWidth, round2 } from './text.js';
import type { ChartValue, ValueFormatter } from './types.js';

/** A target or limit drawn across the plot (a goal of 120 records per day). */
export interface ReferenceLine {
  value: number;
  label: string;
  /** Line and label color (default `--kc-reference`, red). */
  color?: string;
  /**
   * Where the label sits along the line (R7): `end` (default, the far end of the value axis) or
   * `start`. Line charts move an `end` label to `start` by themselves when it would overlap an
   * end label (`showEndValues`).
   */
  labelAnchor?: 'start' | 'end';
}

export interface ReferenceLineView {
  key: string;
  value: number;
  label: string;
  /** `Meta: 120` (label and formatted value). */
  text: string;
  color: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  textX: number;
  textY: number;
  /** `text-anchor` of the label: `end` at the right edge of the plot, `start` at its left. */
  anchor: 'start' | 'end';
}

/** Default color of reference lines: `--kc-reference`, falling back to the danger token. */
export const REFERENCE_COLOR = 'var(--kc-reference, var(--kc-danger, #dc2626))';

/** Values of the reference lines that can enter a value domain. */
export function referenceValues(lines: readonly ReferenceLine[] | undefined): number[] {
  return (lines ?? []).map((line) => line.value).filter((v) => Number.isFinite(v));
}

/**
 * Positions of the reference lines: across the whole plot, perpendicular to the value axis,
 * with `Label: value` at the far end (above the line; below it when there is no room above).
 * On a horizontal bar chart the line is vertical and its label sits at the top. Vertical lines
 * honour `labelAnchor` (per line, else `o.labelAnchor`, else `end`).
 */
export function layoutReferenceLines(
  lines: readonly ReferenceLine[] | undefined,
  o: {
    plot: Rect;
    horizontal: boolean;
    toPx: (value: number) => number;
    format: ValueFormatter;
    width: number;
    fontSize: number;
    /** Default `labelAnchor` of the lines that do not set one (`end`). */
    labelAnchor?: 'start' | 'end';
  },
): ReferenceLineView[] {
  return (lines ?? [])
    .filter((line) => Number.isFinite(line.value))
    .map((line, i) => {
      const p = round2(o.toPx(line.value));
      const text = `${line.label}: ${o.format(line.value)}`;
      const color = line.color ?? REFERENCE_COLOR;
      const base = { key: `r${i}`, value: line.value, label: line.label, text, color };
      if (o.horizontal) {
        const fitsRight = p + 4 + estimateTextWidth(text, o.fontSize) <= o.width;
        return {
          ...base,
          x1: p,
          y1: o.plot.y,
          x2: p,
          y2: round2(o.plot.y + o.plot.h),
          textX: round2(fitsRight ? p + 4 : p - 4),
          textY: round2(o.plot.y + o.fontSize / 2),
          anchor: fitsRight ? 'start' : 'end',
        };
      }
      const above = p - 4 - o.fontSize >= 0;
      const anchor = line.labelAnchor ?? o.labelAnchor ?? 'end';
      return {
        ...base,
        x1: o.plot.x,
        y1: p,
        x2: round2(o.plot.x + o.plot.w),
        y2: p,
        textX: anchor === 'start' ? o.plot.x : round2(o.plot.x + o.plot.w),
        textY: round2(above ? p - 4 - o.fontSize / 2 : p + 4 + o.fontSize / 2),
        anchor,
      };
    });
}

/** The series that acts as «expected» and its tolerance (line charts). */
export interface ReferenceBand {
  /** Index (position in `series`) or name of the reference series. */
  series: number | string;
  /** Tolerance as a share of the reference value (default 10 when no tolerance is given). */
  tolerancePercent?: number;
  /** Tolerance in units; with both, the larger one applies at each point. */
  toleranceAbs?: number;
}

export interface BandRange {
  lo: number;
  hi: number;
}

/** Band limits per category: reference ± tolerance (`null` where the reference has no value). */
export function referenceBandRanges(
  band: ReferenceBand,
  values: readonly ChartValue[],
): (BandRange | null)[] {
  const percent =
    band.tolerancePercent ??
    (band.toleranceAbs === undefined || band.toleranceAbs === null ? 10 : 0);
  const abs = band.toleranceAbs ?? 0;
  return values.map((value) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    const tolerance = Math.max(Math.abs(abs), (Math.abs(value) * Math.abs(percent)) / 100);
    return { lo: value - tolerance, hi: value + tolerance };
  });
}

/** Runs of at least `n` consecutive `true` flags, as `[first, last]` indexes. */
export function consecutiveRuns(flags: readonly boolean[], n: number): [number, number][] {
  const runs: [number, number][] = [];
  let start = -1;
  flags.forEach((flag, i) => {
    if (flag && start < 0) start = i;
    if (!flag && start >= 0) {
      if (i - start >= n) runs.push([start, i - 1]);
      start = -1;
    }
  });
  if (start >= 0 && flags.length - start >= n) runs.push([start, flags.length - 1]);
  return runs;
}

/** Tooltip row of the band at a category: `Banda = 90 – 110`. */
export function bandTooltipRow(
  range: BandRange | null | undefined,
  format: ValueFormatter,
  name = 'Banda',
): TooltipRow | null {
  return range ? { name, value: `${format(range.lo)} – ${format(range.hi)}` } : null;
}
