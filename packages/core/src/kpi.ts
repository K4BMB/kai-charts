import { createValueFormatter } from './format.js';
import { linePath, type CurveType } from './line-layout.js';
import type { ChartValue } from './types.js';

/** Options of `computeSparkline`: the drawing box in px and the curve. */
export interface SparklineOptions {
  width?: number;
  height?: number;
  /** Space kept around the line so the dots are not clipped. */
  padding?: number;
  curve?: CurveType;
}

export interface SparklinePoint {
  x: number;
  y: number;
  index: number;
}

/** Tiny line without axes: a path with gaps for `null`, the points and the last one marked. */
export interface SparklineLayout {
  width: number;
  height: number;
  /** `M…` runs, one per stretch of consecutive values (empty when fewer than 2 values). */
  d: string;
  /** One closed path per run, from the line down to the bottom edge (`sparkArea`). */
  areas: string[];
  points: SparklinePoint[];
  /** The last real value (`null` without data). */
  last: SparklinePoint | null;
  min: number;
  max: number;
  empty: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const isFinite = (v: ChartValue): v is number => typeof v === 'number' && Number.isFinite(v);

/** Geometry of a KPI mini trend: `values` on an even x grid, scaled to the box. */
export function computeSparkline(
  values: readonly ChartValue[],
  options: SparklineOptions = {},
): SparklineLayout {
  const width = options.width ?? 100;
  const height = options.height ?? 28;
  const padding = options.padding ?? 3;
  const curve = options.curve ?? 'smooth';
  const present = values.filter(isFinite);
  if (present.length === 0) {
    return { width, height, d: '', areas: [], points: [], last: null, min: 0, max: 0, empty: true };
  }
  const min = Math.min(...present);
  const max = Math.max(...present);
  const span = max - min;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;
  const points: SparklinePoint[] = [];
  values.forEach((value, index) => {
    if (!isFinite(value)) return;
    const x = round2(padding + (values.length > 1 ? index * stepX : innerW / 2));
    const y = round2(
      padding + (span === 0 ? innerH / 2 : innerH - ((value - min) / span) * innerH),
    );
    points.push({ x, y, index });
  });
  // Split into runs of consecutive indexes: a gap (`null`) breaks the line.
  const runs: SparklinePoint[][] = [];
  for (const point of points) {
    const run = runs[runs.length - 1];
    if (run && point.index === run[run.length - 1].index + 1) run.push(point);
    else runs.push([point]);
  }
  const longRuns = runs.filter((run) => run.length > 1);
  const d = longRuns.map((run) => linePath(run, curve)).join('');
  const bottom = round2(height - padding);
  const areas = longRuns.map((run) => {
    const first = run[0];
    const last = run[run.length - 1];
    return `${linePath(run, curve)}L${last.x} ${bottom}L${first.x} ${bottom}Z`;
  });
  return {
    width,
    height,
    d,
    areas,
    points,
    last: points[points.length - 1],
    min,
    max,
    empty: false,
  };
}

/** Progress of a KPI against its goal, for the thin bar and its text. */
export interface KpiTargetView {
  /** `value / target` as it is (can exceed 1). */
  share: number;
  /** The bar length, 0–1. */
  ratio: number;
  /** `90%` or `+8%` (over the goal). */
  percentText: string;
  /** `90% de la meta` or `+8% sobre la meta`. */
  text: string;
  over: boolean;
}

/**
 * `value` against `target`: the bar stops at 100 %, the text turns into `+8% sobre la meta`
 * past it. `label` and `overLabel` are the words after the percentage.
 */
export function describeTarget(
  value: number,
  target: number,
  locale = 'es-VE',
  label = 'de la meta',
  overLabel = 'sobre la meta',
): KpiTargetView | null {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return null;
  const share = value / target;
  const over = share > 1;
  const percent = createValueFormatter(locale, { style: 'percent', maximumFractionDigits: 0 });
  const percentText = over ? `+${percent(share - 1)}` : percent(share);
  return {
    share: round2(share),
    ratio: Math.min(1, Math.max(0, share)),
    percentText,
    text: `${percentText} ${over ? overLabel : label}`,
    over,
  };
}
