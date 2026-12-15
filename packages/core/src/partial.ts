import type { LegendItem, TooltipRow } from './bar-chart.js';

/** Default text of the partial categories (legend, tooltip and mirror table). */
export const PARTIAL_LABEL = 'Parcial';

/**
 * Hatch of partial bars: a pattern of `size` px rotated by `angle`, whose stripes (`stripe` px,
 * class `kc-partial-pattern__stripe`, the surface color) cross the bar color. One `<pattern>` per
 * chart; the renderers give it a unique id.
 */
export const PARTIAL_PATTERN = { size: 6, stripe: 3, angle: 45 } as const;
export type PartialPattern = typeof PARTIAL_PATTERN;

/** `partialFrom` as a valid category index (`null` when unset, not finite or past the end). */
export function resolvePartialFrom(
  partialFrom: number | null | undefined,
  count: number,
): number | null {
  if (partialFrom == null || !Number.isFinite(partialFrom)) return null;
  const index = Math.max(0, Math.floor(partialFrom));
  return index < count ? index : null;
}

/** Legend entry of the partial categories: hatched (bars) or dashed (lines); not a toggle. */
export function partialLegendItem(
  label: string,
  shape: 'hatch' | 'dashed' | 'dashed-hollow',
): LegendItem {
  return { name: label, color: 'currentColor', shape, info: true };
}

/** Informative legend item of the projection (`forecastFrom`): dotted with a hollow dot. */
export function forecastLegendItem(label: string): LegendItem {
  return { name: label, color: 'currentColor', shape: 'dotted-hollow', info: true };
}

/** Tooltip row of a partial category: `Estado = Parcial · corte 14:00`. */
export function partialTooltipRow(label: string, rowName = 'Estado'): TooltipRow {
  return { name: rowName, value: label };
}

/** Categories of the mirror table: partial ones carry their label (`14 dic (Parcial)`). */
export function partialCategories(
  categories: readonly string[],
  partialFrom: number | null | undefined,
  label = PARTIAL_LABEL,
): string[] {
  const from = resolvePartialFrom(partialFrom, categories.length);
  return from === null
    ? [...categories]
    : categories.map((category, i) => (i >= from ? `${category} (${label})` : category));
}
