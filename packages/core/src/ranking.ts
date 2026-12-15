import { seriesColor } from './palette.js';
import { round2 } from './text.js';
import { clamp } from './tone.js';
import { ValueFormatter } from './types.js';

/** One entry of a ranking. */
export interface RankingItem {
  /** Stable id for events; defaults to the label. */
  id?: string;
  label: string;
  sublabel?: string;
  value: number;
  /** Any CSS color for the bar; defaults to the first palette color. */
  color?: string;
  /** Goal of the item: a thin mark over its bar (the scale includes it). */
  target?: number;
}

export type RankingSort = 'desc' | 'asc' | 'none';

/** How the rank of each row is drawn: in a circle (the first one filled), the number alone, or not at all. */
export type RankStyle = 'circle' | 'plain' | 'none';

/** Color of the value of each list row: the text color or the color of its row. */
export type ListValueColor = 'text' | 'row';

export interface RankingOptions {
  /** Keep only the first N rows after sorting (Top N). */
  limit?: number;
  /** `desc` by default; `none` keeps the presenter order. */
  sort?: RankingSort;
  /** Name of the goal in aria labels and the mark's title (default `Meta`). */
  targetLabel?: string;
}

export interface RankingRowView {
  rank: number;
  id: string;
  label: string;
  sublabel?: string;
  value: number;
  valueText: string;
  /** Bar width relative to the largest value (or goal), 0–100. */
  percent: number;
  color: string;
  ariaLabel: string;
  /** Position of the goal mark, 0–100 (absent without `target`). */
  targetPercent?: number;
  /** `Meta = 38` (absent without `target`). */
  targetText?: string;
}

/** Sorts, limits and resolves the rows of a ranking list. */
export function buildRankingRows(
  items: readonly RankingItem[],
  format: ValueFormatter,
  options: RankingOptions = {},
): RankingRowView[] {
  const sort = options.sort ?? 'desc';
  const sorted = [...items];
  if (sort !== 'none') {
    sorted.sort((a, b) => (sort === 'desc' ? b.value - a.value : a.value - b.value));
  }
  const rows = options.limit && options.limit > 0 ? sorted.slice(0, options.limit) : sorted;
  const targetLabel = options.targetLabel ?? 'Meta';
  // The scale includes the goals: a goal above every value measures the bars against it.
  const max = Math.max(0, ...rows.map((item) => Math.max(item.value, goalOf(item) ?? 0)));
  const share = (value: number) => (max > 0 ? round2(clamp((value / max) * 100, 0, 100)) : 0);
  return rows.map((item, i) => {
    const valueText = format(item.value);
    const target = goalOf(item);
    const targetValue = target === undefined ? undefined : format(target);
    return {
      rank: i + 1,
      id: item.id ?? item.label,
      label: item.label,
      sublabel: item.sublabel,
      value: item.value,
      valueText,
      percent: share(item.value),
      color: item.color ?? seriesColor(0),
      ariaLabel:
        targetValue === undefined
          ? `${i + 1}. ${item.label}: ${valueText}`
          : `${i + 1}. ${item.label}: ${valueText}; ${targetLabel.toLowerCase()} ${targetValue}`,
      ...(target === undefined
        ? {}
        : { targetPercent: share(target), targetText: `${targetLabel} = ${targetValue}` }),
    };
  });
}

/** A finite goal, or `undefined`. */
function goalOf(item: { target?: number }): number | undefined {
  return typeof item.target === 'number' && Number.isFinite(item.target) ? item.target : undefined;
}
