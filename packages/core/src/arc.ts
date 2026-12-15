import { round2 } from './text.js';

/**
 * Arc geometry shared by the ring and the gauge. Angles are degrees clockwise from the top
 * (12 o'clock): `0` is up, `90` right, `-90` left, `180` down.
 */

/** Point of a circle at an angle. */
export function polarPoint(
  cx: number,
  cy: number,
  r: number,
  angle: number,
): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180;
  return { x: round2(cx + r * Math.sin(rad)), y: round2(cy - r * Math.cos(rad)) };
}

/** Swept degrees from `start` to `end`, between 0 and 360. */
export function arcSweep(start: number, end: number): number {
  return Math.max(0, Math.min(360, end - start));
}

/** Length of an arc of `sweep` degrees. */
export function arcLength(r: number, sweep: number): number {
  return (2 * Math.PI * r * Math.max(0, Math.min(360, sweep))) / 360;
}

/** Angle of `value` on an arc from `start` to `end` that goes from `min` to `max` (clamped). */
export function valueAngle(
  value: number,
  min: number,
  max: number,
  start: number,
  end: number,
): number {
  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  return start + (end - start) * ratio;
}

/**
 * SVG path of an arc from `start` to `end` degrees (stroke it; no fill). A full turn is drawn as
 * two halves, so 360° works too. Empty arcs give `''`.
 */
export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const sweep = arcSweep(start, end);
  if (sweep <= 0 || r <= 0) return '';
  if (sweep >= 360) {
    const a = polarPoint(cx, cy, r, start);
    const b = polarPoint(cx, cy, r, start + 180);
    return `M ${a.x} ${a.y} A ${round2(r)} ${round2(r)} 0 1 1 ${b.x} ${b.y} A ${round2(r)} ${round2(r)} 0 1 1 ${a.x} ${a.y}`;
  }
  const a = polarPoint(cx, cy, r, start);
  const b = polarPoint(cx, cy, r, start + sweep);
  const large = sweep > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${round2(r)} ${round2(r)} 0 ${large} 1 ${b.x} ${b.y}`;
}

/**
 * Box of a band of arcs between `rInner` and `rOuter` from `start` to `end` degrees, with `cap`
 * px more around the two ends (round line caps). Used to crop the drawing of partial rings.
 */
export function arcBounds(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  start: number,
  end: number,
  cap = 0,
): { x0: number; y0: number; x1: number; y1: number } {
  const sweep = arcSweep(start, end);
  const points: { x: number; y: number }[] = [];
  for (const angle of [start, start + sweep]) {
    for (const r of [rInner, rOuter]) {
      const p = polarPoint(cx, cy, r, angle);
      points.push({ x: p.x - cap, y: p.y - cap }, { x: p.x + cap, y: p.y + cap });
    }
  }
  // The outer edge reaches the axes it crosses (top, right, bottom, left).
  for (let k = Math.ceil(start / 90) * 90; k <= start + sweep; k += 90) {
    points.push(polarPoint(cx, cy, rOuter, k));
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
  };
}
