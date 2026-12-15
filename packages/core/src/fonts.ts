/** Font sizes (px) the layouts measure with: axis ticks and value labels. */
export interface ChartFontSizes {
  tick: number;
  value: number;
  /** Height of a drawn value label's box, px (`getBBox`), when a browser measured it. */
  valueLine?: number;
}

/** What the layouts assume when nothing was measured (no CSS, server, tests). */
export const DEFAULT_FONT_SIZES: ChartFontSizes = { tick: 12, value: 12 };

/** A computed `font-size` such as `'13px'` as a number, or `null` (empty, `normal`, not px). */
export function parsePx(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^\s*(\d+(?:\.\d+)?)px\s*$/.exec(value);
  const px = match ? Number(match[1]) : NaN;
  return Number.isFinite(px) && px > 0 ? px : null;
}

/**
 * The sizes to lay out with, from the computed `font-size` of the chart root and, when they are
 * drawn, of one axis tick and one value label (plus that label's box height, rounded up). A missing tick or value takes the root size. Value
 * labels are never measured smaller than ticks (the pre-0.16 behaviour: smaller values only gain
 * room). `null` when the root has no computed size (no stylesheet, e.g. jsdom): keep the defaults.
 */
export function resolveFontSizes(
  root: string | null | undefined,
  tick?: string | null,
  value?: string | null,
  valueBoxHeight?: number | null,
): ChartFontSizes | null {
  const base = parsePx(root);
  if (base === null) return null;
  const tickSize = parsePx(tick) ?? base;
  const valueSize = parsePx(value) ?? base;
  const sizes: ChartFontSizes = { tick: tickSize, value: Math.max(tickSize, valueSize) };
  if (valueBoxHeight && Number.isFinite(valueBoxHeight) && valueBoxHeight > 0) {
    sizes.valueLine = Math.ceil(valueBoxHeight);
  }
  return sizes;
}

/** Same sizes (no new layout needed). */
export function sameFontSizes(a: ChartFontSizes, b: ChartFontSizes): boolean {
  return a.tick === b.tick && a.value === b.value && a.valueLine === b.valueLine;
}
