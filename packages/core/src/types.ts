/** A single value of a series. `null`/`undefined` renders as a gap (no bar, no point). */
export type ChartValue = number | null | undefined;

/** One series of values aligned with the chart categories. */
export interface ChartSeries {
  /** Display name used by the legend, the tooltip and the mirror table. */
  name: string;
  /** One value per category, in category order. */
  data: readonly ChartValue[];
  /** Any CSS color. Defaults to the `--kc-color-N` token for the series index. */
  color?: string;
  /** Bars only: `gradient` draws this series from light to full color (overrides the chart). */
  fill?: BarFill;
  /** Bars only: the gradient of this series (merged over the chart `gradient`). */
  gradient?: BarGradient;
  /** Lines only: stroke of the series (`solid` default; `dashed` = `6 4`, `dotted` = `1.5 3`). */
  dash?: LineDash;
  /** Lines only: first projected category; from it the line is dotted with hollow points. */
  forecastFrom?: number;
}

/** Stroke of a line series. */
export type LineDash = 'solid' | 'dashed' | 'dotted';

/** Bar fill: one solid color (default) or a gradient of the bar color. */
export type BarFill = 'solid' | 'gradient';

/** Table headers: `upper` (default, small caps with letter spacing) or `normal` (as written). */
export type TableHeaderCase = 'upper' | 'normal';

/** Tooltip look: `dark` (default) or `light` (the surface color with a hairline). */
export type TooltipTheme = 'dark' | 'light';

/** A gradient of the bar color: from a light start (`from` opacity) to its end (`to`). */
export interface BarGradient {
  /** `along` (default): from the base of the bar to its end; `across`: from side to side. */
  direction?: 'along' | 'across';
  /** Opacity at the start, 0–1 (default `0.35`). */
  from?: number;
  /** Opacity at the end, 0–1 (default `1`). */
  to?: number;
}

/** Formats a numeric value for axes, labels, tooltips and tables. */
export type ValueFormatter = (value: number) => string;

/** Either `Intl.NumberFormat` options (applied with the chart locale) or a custom formatter. */
export type ValueFormat = Intl.NumberFormatOptions | ValueFormatter;

/** Payload emitted when a data point is clicked or activated with the keyboard. */
export interface ChartPointEvent {
  seriesIndex: number;
  categoryIndex: number;
  series: string;
  category: string;
  value: number;
}

export type Orientation = 'vertical' | 'horizontal';
