import { arcPath, polarPoint, valueAngle } from './arc.js';
import { seriesColor } from './palette.js';
import { round2 } from './text.js';
import { KC_TEXTS } from './texts.js';
import { clamp, toneColor, type Tone } from './tone.js';
import type { ValueFormatter } from './types.js';

/** A colored range of the gauge (traffic light): `from` ≤ value < `to`. */
export interface GaugeBand {
  from: number;
  to: number;
  /** Written under the number when the value falls in this band, so color is not the only cue. */
  label?: string;
  tone?: Tone;
  /** Wins over `tone`. */
  color?: string;
}

/** Goal of the gauge: a mark across the arc and a line `Meta 80 %` under it. */
export interface GaugeTarget {
  value: number;
  /** Default `KcTexts.targetLabel` (`Meta`). */
  label?: string;
}

/** Shape of the gauge: a half circle or a 240° arc. */
export type GaugeSweep = 180 | 240;

export interface GaugeLayoutOptions {
  /** Width available, px: the gauge takes it up to `maxSizePx`. */
  width: number;
  /** Largest side, px (default 280). */
  maxSizePx?: number;
  /** `null` / `undefined`: only the track, with `noDataText` in the center. */
  value: number | null | undefined;
  /** Ends of the arc (default `0` and `100`). */
  min?: number;
  max?: number;
  sweep?: GaugeSweep;
  bands?: readonly GaugeBand[];
  target?: GaugeTarget | null;
  /** Stroke of the arc, px (default 10 % of the side, 8–28). */
  thickness?: number;
  /** Color of the value arc (default: the color of its band, else the first series color). */
  color?: string;
  /** Formats the value and the goal (the renderers default to a percent of 0–100). */
  format: ValueFormatter;
  /** Text already formatted for the center (wins over `format`). */
  valueText?: string;
  noDataText?: string;
  targetLabel?: string;
  aboveMaxText?: string;
  belowMinText?: string;
}

export interface GaugeBandShape {
  key: string;
  path: string;
  color: string;
  label: string;
  from: number;
  to: number;
  /** The value falls in this band. */
  active: boolean;
}

export interface GaugeTargetShape {
  value: number;
  /** `Meta 80 %` */
  text: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface GaugeLayout {
  /** Rendered side, px (`min(width, maxSizePx)`). */
  size: number;
  height: number;
  viewBox: string;
  cx: number;
  cy: number;
  /** Radius of the value arc. */
  r: number;
  thickness: number;
  startAngle: number;
  endAngle: number;
  trackPath: string;
  /** `''` without a value or at `min`. */
  valuePath: string;
  valueColor: string;
  bands: GaugeBandShape[];
  /** Stroke of the bands (0 without bands). */
  bandWidth: number;
  target: GaugeTargetShape | null;
  hasValue: boolean;
  /** Where the value falls on the arc, 0–1 (clamped). */
  ratio: number;
  /** The value is outside `min`–`max` (the arc stops at the edge, the number says the real value). */
  out: 'above' | 'below' | null;
  /** The number of the center: `72,5 %`, `112 %` or `Sin datos`. */
  valueText: string;
  /** Label of the band of the value (`Aceptable`), `''` without one. */
  bandLabel: string;
  /** `aria-valuenow`: the value clamped to the range (ARIA requires it), `null` without a value. */
  ariaValueNow: number | null;
  /** `aria-valuetext`: the real value, its band and whether it is out of range. */
  ariaValueText: string;
  /** Font size of the number, px: it grows with the gauge (`--kc-gauge-value-size` wins). */
  valueFontSize: number;
  /** Distance from the bottom of the figure to the bottom of the center text, % of its height. */
  centerBottom: number;
}

/** The band of a value: `from` ≤ value < `to`, the last band includes its `to`. */
export function gaugeBandOf(
  bands: readonly GaugeBand[] | undefined,
  value: number,
): GaugeBand | undefined {
  if (!bands?.length) return undefined;
  const inside = bands.find((band) => value >= band.from && value < band.to);
  if (inside) return inside;
  const last = bands.reduce((a, b) => (b.to >= a.to ? b : a));
  return value === last.to ? last : undefined;
}

/** Geometry and texts of a gauge (`kc-gauge-chart`), the same on screen and in a PDF. */
export function computeGaugeLayout(o: GaugeLayoutOptions): GaugeLayout {
  const maxSize = o.maxSizePx ?? 280;
  const size = round2(clamp(o.width > 0 ? o.width : maxSize, 80, maxSize));
  const min = o.min ?? 0;
  const max = o.max ?? 100;
  const sweep = o.sweep ?? 180;
  const startAngle = -sweep / 2;
  const endAngle = sweep / 2;
  const bands = o.bands ?? [];
  const bandWidth = bands.length ? Math.max(3, Math.round(size * 0.022)) : 0;
  const bandGap = bands.length ? 3 : 0;
  const thickness = round2(o.thickness ?? clamp(Math.round(size * 0.1), 8, 28));
  const pad = 2;
  const overhang = o.target ? 3 : 0;
  const outer = size / 2 - pad - overhang;
  const r = round2(outer - bandWidth - bandGap - thickness / 2);
  const bandR = outer - bandWidth / 2;
  const cx = round2(size / 2);
  const cy = round2(pad + overhang + outer);
  // Lowest point of the drawing: the arc ends (and their stroke) below the center for 240°.
  const endDrop = Math.max(0, -Math.cos((endAngle * Math.PI) / 180));
  const bottom =
    cy + Math.max(r * endDrop + thickness / 2, bands.length ? bandR * endDrop + bandWidth / 2 : 0);
  const height = round2(bottom + pad + overhang);

  const hasValue = typeof o.value === 'number' && Number.isFinite(o.value);
  const value = hasValue ? (o.value as number) : min;
  const clamped = clamp(value, min, max);
  const angle = valueAngle(clamped, min, max, startAngle, endAngle);
  const ratio = max > min ? (clamped - min) / (max - min) : 0;
  const out = !hasValue ? null : value > max ? 'above' : value < min ? 'below' : null;
  const band = hasValue ? gaugeBandOf(bands, clamped) : undefined;
  const bandIndex = band ? bands.indexOf(band) : -1;
  const colorOf = (b: GaugeBand, i: number) =>
    b.color ?? (b.tone ? toneColor(b.tone) : seriesColor(i));

  const bandShapes: GaugeBandShape[] = bands.map((b, i) => ({
    key: `b${i}`,
    path: arcPath(
      cx,
      cy,
      bandR,
      valueAngle(b.from, min, max, startAngle, endAngle),
      valueAngle(b.to, min, max, startAngle, endAngle),
    ),
    color: colorOf(b, i),
    label: b.label ?? '',
    from: b.from,
    to: b.to,
    active: i === bandIndex,
  }));

  let target: GaugeTargetShape | null = null;
  if (o.target && Number.isFinite(o.target.value)) {
    const t = valueAngle(o.target.value, min, max, startAngle, endAngle);
    const inner = polarPoint(cx, cy, r - thickness / 2 - 3, t);
    const outerPoint = polarPoint(cx, cy, outer + overhang - 1, t);
    target = {
      value: o.target.value,
      text: `${o.target.label ?? o.targetLabel ?? KC_TEXTS.targetLabel} ${o.format(o.target.value)}`,
      x1: inner.x,
      y1: inner.y,
      x2: outerPoint.x,
      y2: outerPoint.y,
    };
  }

  const valueText =
    o.valueText ?? (hasValue ? o.format(value) : (o.noDataText ?? KC_TEXTS.emptyText));
  const bandLabel = band?.label ?? '';
  const outText =
    out === 'above'
      ? (o.aboveMaxText ?? KC_TEXTS.aboveMax)
      : out === 'below'
        ? (o.belowMinText ?? KC_TEXTS.belowMin)
        : '';
  // The number sits on the baseline of a half circle; a 240° arc leaves room under the center.
  const textBase = sweep === 240 ? cy + r * 0.32 : cy - thickness * 0.1;

  return {
    size,
    height,
    viewBox: `0 0 ${size} ${height}`,
    cx,
    cy,
    r,
    thickness,
    startAngle,
    endAngle,
    trackPath: arcPath(cx, cy, r, startAngle, endAngle),
    valuePath: hasValue && angle > startAngle ? arcPath(cx, cy, r, startAngle, angle) : '',
    valueColor: o.color ?? (band ? colorOf(band, bandIndex) : seriesColor(0)),
    bands: bandShapes,
    bandWidth,
    target,
    hasValue,
    ratio: Math.round(ratio * 10000) / 10000,
    out,
    valueText,
    bandLabel,
    ariaValueNow: hasValue ? clamped : null,
    ariaValueText: [valueText, bandLabel, outText].filter(Boolean).join(', '),
    valueFontSize: Math.round(clamp(size * 0.15, 16, 40)),
    centerBottom: round2(((height - textBase) / height) * 100),
  };
}

/** Default number of the gauge: the value is already a percent (`72.5` → `72,5 %`). */
export function gaugePercentFormatter(locale: string): ValueFormatter {
  const format = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  return (value) => format.format(value / 100);
}

/** What `gaugeClick` / `onGaugeClick` receive. */
export interface GaugeClickEvent {
  value: number | null;
  /** The band of the value, if any. */
  band: GaugeBand | null;
}
