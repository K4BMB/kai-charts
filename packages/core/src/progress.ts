import { round2 } from './text.js';
import { Tone, clamp, toneColor } from './tone.js';
import { ValueFormatter } from './types.js';

/** One row of a progress list. */
export interface ProgressItem {
  label: string;
  value: number;
  /** Row maximum; defaults to the list `max` or the largest value in the list. */
  max?: number;
  /** Traffic-light tone, decided by the presenter (thresholds are business rules). */
  tone?: Tone;
  /** Any CSS color; overrides the tone color. */
  color?: string;
  /** Secondary line under the bar, e.g. `Desatendida · 280 trámites`. */
  caption?: string;
  /** Preformatted value; otherwise the chart formatter is applied. */
  valueText?: string;
  /** Goal of the row: a thin mark over the bar (the scale includes it). */
  target?: number;
  /** Value expected at the close: a lighter stretch from `value` to it (ignored if ≤ `value`). */
  projected?: number;
  /** Name of this row's goal (`Esperado al corte`); overrides the list-level `targetLabel`. */
  targetLabel?: string;
}

/** Names of the goal and the projection in aria labels and titles. */
export interface ProgressOptions {
  /** Default `Meta`. */
  targetLabel?: string;
  /** Default `Proyectado`. */
  projectedLabel?: string;
}

export interface ProgressRowView {
  label: string;
  value: number;
  max: number;
  /** Bar width, 0–100. */
  percent: number;
  valueText: string;
  color: string;
  tone: Tone;
  caption?: string;
  ariaLabel: string;
  /** Position of the goal mark, 0–100 (absent without `target`). */
  targetPercent?: number;
  /** `Meta = 1.330` (absent without `target`). */
  targetText?: string;
  /** End of the projected stretch, 0–100 (absent without a `projected` above `value`). */
  projectedPercent?: number;
  /** Width of the projected stretch (`projectedPercent - percent`), drawn from `percent`. */
  projectedWidth?: number;
  /** `Proyectado = 1.326`. */
  projectedText?: string;
}

/** Resolves widths, colors and texts of a progress list. Negative values render as 0 %. */
export function buildProgressRows(
  items: readonly ProgressItem[],
  format: ValueFormatter,
  max?: number,
  options: ProgressOptions = {},
): ProgressRowView[] {
  const targetLabel = options.targetLabel ?? 'Meta';
  const projectedLabel = options.projectedLabel ?? 'Proyectado';
  // The scale includes goals and projections: a goal above the maximum measures the bar
  // against it.
  const listMax =
    max ??
    Math.max(
      0,
      ...items.map((item) =>
        Math.max(item.max ?? item.value, finite(item.target) ?? 0, projectionOf(item) ?? 0),
      ),
    );
  return items.map((item) => {
    const rowTargetLabel = item.targetLabel || targetLabel;
    const target = finite(item.target);
    const projected = projectionOf(item);
    const rowMax = Math.max(item.max ?? listMax, target ?? -Infinity, projected ?? -Infinity);
    const share = (value: number) =>
      rowMax > 0 ? round2(clamp((value / rowMax) * 100, 0, 100)) : 0;
    const percent = share(item.value);
    const valueText = item.valueText ?? format(item.value);
    const tone = item.tone ?? 'neutral';
    const extras: string[] = [];
    if (target !== undefined) extras.push(`${rowTargetLabel.toLowerCase()} ${format(target)}`);
    if (projected !== undefined)
      extras.push(`${projectedLabel.toLowerCase()} ${format(projected)}`);
    return {
      label: item.label,
      value: item.value,
      max: rowMax,
      percent,
      valueText,
      color: toneColor(tone, item.color),
      tone,
      caption: item.caption,
      ariaLabel: [`${item.label}: ${valueText}`, ...extras].join('; '),
      ...(target === undefined
        ? {}
        : { targetPercent: share(target), targetText: `${rowTargetLabel} = ${format(target)}` }),
      ...(projected === undefined
        ? {}
        : {
            projectedPercent: share(projected),
            projectedWidth: round2(share(projected) - percent),
            projectedText: `${projectedLabel} = ${format(projected)}`,
          }),
    };
  });
}

function finite(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** `projected` only counts above `value` (there is nothing left to show otherwise). */
function projectionOf(item: ProgressItem): number | undefined {
  const projected = finite(item.projected);
  return projected !== undefined && projected > item.value ? projected : undefined;
}
