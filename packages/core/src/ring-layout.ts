import { arcBounds, arcLength, arcSweep } from './arc.js';
import { seriesColor } from './palette.js';
import { round2 } from './text.js';
import { clamp } from './tone.js';
import { ValueFormatter } from './types.js';

/** One ring: `value / max` is the filled share (max defaults to 1, i.e. value is a ratio). */
export interface RingItem {
  name: string;
  value: number;
  max?: number;
  color?: string;
}

export interface RingLayoutOptions {
  /** Side of the square viewBox in px. */
  size: number;
  items: readonly RingItem[];
  format: ValueFormatter;
  /**
   * Stroke width. By default the rings share 55 % of the radius and leave a hole of ~45 % for the
   * center text; partial rings share 35 %, because their text only has part of the hole.
   */
  thickness?: number;
  /** Space between rings (default 4). */
  gap?: number;
  /** Where the rings start, degrees clockwise from the top (default `0`). */
  startAngle?: number;
  /** Where they end (default `startAngle + 360`); `-90` → `90` draws a half ring. */
  endAngle?: number;
  /** Track of every ring (default: the ring color at `trackOpacity`, or `--kc-ring-track` / `--kc-track`). */
  trackColor?: string;
  /** Opacity of the track when it takes the ring color (default `0.14`). */
  trackOpacity?: number;
  /** Ends of the arcs (default `round`). */
  lineCap?: RingLineCap;
}

/** Ends of the ring arcs. */
export type RingLineCap = 'round' | 'butt';

/** Where the ring legend goes. */
export type RingLegendPosition = 'bottom' | 'right' | 'none';

export interface RingShape {
  key: string;
  index: number;
  name: string;
  color: string;
  r: number;
  circumference: number;
  /** Visible arc length (`stroke-dasharray="dash circumference"`). */
  dash: number;
  /** Length of the track: the whole circumference, or less with `startAngle` / `endAngle`. */
  trackLength: number;
  /** CSS stroke of the track (for HTML renderers; it reads `--kc-ring-track` and `--kc-track`). */
  trackStroke: string;
  /** Plain track color and opacity, for drawing without CSS (PDF). */
  trackColor: string;
  trackOpacity: number;
  /** 0–1 */
  percent: number;
  value: number;
  max: number;
  valueText: string;
  ariaLabel: string;
}

export interface RingLayout {
  size: number;
  cx: number;
  cy: number;
  thickness: number;
  /** Radius of the empty center. */
  innerRadius: number;
  rings: RingShape[];
  startAngle: number;
  endAngle: number;
  /** `true` when the rings do not close (`endAngle - startAngle < 360`). */
  partial: boolean;
  /** SVG transform of the arcs: where they start (`rotate(-90 cx cy)` = from the top). */
  transform: string;
  lineCap: RingLineCap;
  /** `0 0 size size`; partial rings are cropped to their drawing (`viewBoxY` / `viewBoxHeight`). */
  viewBox: string;
  viewBoxY: number;
  viewBoxHeight: number;
  /**
   * Partial rings: distance from the bottom of the drawing to the bottom of the center text, % of
   * its height (`null` for full rings, whose text is centered).
   */
  centerBottom: number | null;
}

/** Concentric progress rings (outermost = first item). */
export function computeRingLayout(o: RingLayoutOptions): RingLayout {
  const n = o.items.length;
  const cx = o.size / 2;
  const outer = o.size / 2 - 2;
  const gap = o.gap ?? 4;
  const startAngle = o.startAngle ?? 0;
  const endAngle = o.endAngle ?? startAngle + 360;
  const sweep = arcSweep(startAngle, endAngle);
  // A partial ring seats its text on the base of a half circle (or less): with the full-ring share,
  // three rings leave a hole too small for a label, a value and a trend.
  const available = outer * (sweep < 360 ? 0.35 : 0.55);
  const thickness =
    o.thickness ?? clamp((available - gap * Math.max(0, n - 1)) / Math.max(1, n), 4, 18);
  const trackOpacity = o.trackColor ? 1 : clamp(o.trackOpacity ?? 0.14, 0, 1);
  const mix = Math.round(trackOpacity * 1000) / 10;
  const rings: RingShape[] = o.items.map((item, i) => {
    const r = outer - thickness / 2 - i * (thickness + gap);
    const max = item.max ?? 1;
    const percent = max > 0 ? clamp(item.value / max, 0, 1) : 0;
    const circumference = 2 * Math.PI * r;
    const trackLength = arcLength(r, sweep);
    const color = seriesColor(i, item.color);
    const valueText = o.format(item.value);
    return {
      key: `r${i}`,
      index: i,
      name: item.name,
      color,
      r: round2(r),
      circumference: round2(circumference),
      dash: round2(trackLength * percent),
      trackLength: round2(trackLength),
      trackStroke:
        o.trackColor ??
        `var(--kc-ring-track, var(--kc-track, color-mix(in srgb, ${color} ${mix}%, transparent)))`,
      trackColor: o.trackColor ?? color,
      trackOpacity,
      percent: Math.round(percent * 10000) / 10000,
      value: item.value,
      max,
      valueText,
      ariaLabel: `${item.name}: ${valueText}`,
    };
  });
  const innerRadius = round2(Math.max(0, outer - n * thickness - Math.max(0, n - 1) * gap));
  const partial = sweep < 360;
  const lineCap = o.lineCap ?? 'round';
  let viewBoxY = 0;
  let viewBoxHeight = o.size;
  let centerBottom: number | null = null;
  if (partial) {
    const cap = lineCap === 'round' ? thickness / 2 : 0;
    const box = arcBounds(cx, cx, innerRadius, outer, startAngle, endAngle, cap);
    viewBoxY = Math.max(0, Math.floor(box.y0) - 1);
    viewBoxHeight = Math.min(o.size, Math.ceil(box.y1) + 1) - viewBoxY;
    // The text sits on the bottom of the drawing, or a bit under the center when the arcs go
    // further down (more than half a turn).
    const anchor = Math.min(box.y1, cx + innerRadius * 0.6);
    centerBottom = round2(((viewBoxY + viewBoxHeight - anchor) / viewBoxHeight) * 100);
  }
  return {
    size: o.size,
    cx,
    cy: cx,
    thickness: round2(thickness),
    innerRadius,
    rings,
    startAngle,
    endAngle,
    partial,
    transform: `rotate(${round2(startAngle - 90)} ${cx} ${cx})`,
    lineCap,
    viewBox: `0 ${viewBoxY} ${o.size} ${viewBoxHeight}`,
    viewBoxY,
    viewBoxHeight,
    centerBottom,
  };
}
