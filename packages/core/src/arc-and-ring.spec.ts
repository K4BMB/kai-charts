import { describe, expect, it } from 'vitest';
import {
  arcBounds,
  arcLength,
  arcPath,
  computeRingLayout,
  polarPoint,
  valueAngle,
  type RingItem,
} from './index.js';

const ITEMS: RingItem[] = [
  { name: 'Saldo', value: 0.5 },
  { name: 'Emitidas', value: 0.25, color: '#16a34a' },
];
const format = (v: number) => `${v}`;

describe('arc geometry (shared by ring and gauge)', () => {
  it('measures angles clockwise from the top', () => {
    expect(polarPoint(100, 100, 50, 0)).toEqual({ x: 100, y: 50 });
    expect(polarPoint(100, 100, 50, 90)).toEqual({ x: 150, y: 100 });
    expect(polarPoint(100, 100, 50, -90)).toEqual({ x: 50, y: 100 });
    expect(valueAngle(72.5, 0, 100, -90, 90)).toBeCloseTo(40.5);
    expect(valueAngle(112, 0, 100, -90, 90)).toBe(90);
    expect(valueAngle(-5, 0, 100, -90, 90)).toBe(-90);
    expect(arcLength(10, 180)).toBeCloseTo(Math.PI * 10);
  });

  it('draws arcs as SVG paths, a full turn in two halves', () => {
    expect(arcPath(100, 100, 50, -90, 90)).toBe('M 50 100 A 50 50 0 0 1 150 100');
    expect(arcPath(100, 100, 50, -120, 120)).toContain(' 0 1 1 ');
    expect(arcPath(100, 100, 50, 0, 360).match(/A /g)).toHaveLength(2);
    expect(arcPath(100, 100, 50, 10, 10)).toBe('');
  });

  it('bounds of a half band of arcs, with the caps', () => {
    expect(arcBounds(100, 100, 40, 90, -90, 90, 5)).toEqual({ x0: 5, y0: 10, x1: 195, y1: 105 });
  });
});

describe('ring options (C14.4)', () => {
  it('without options: full rings from the top, track = ring color at 14 %', () => {
    const l = computeRingLayout({ size: 200, items: ITEMS, format });
    expect(l.partial).toBe(false);
    expect(l.transform).toBe('rotate(-90 100 100)');
    expect(l.lineCap).toBe('round');
    const [first] = l.rings;
    expect(first.trackLength).toBe(first.circumference);
    expect(first.dash).toBeCloseTo(first.circumference / 2, 1);
    expect(first.trackStroke).toBe(
      `var(--kc-ring-track, var(--kc-track, color-mix(in srgb, ${first.color} 14%, transparent)))`,
    );
    expect(first.trackOpacity).toBe(0.14);
  });

  it('startAngle / endAngle: a half ring fills half of its own track', () => {
    const l = computeRingLayout({ size: 200, items: ITEMS, format, startAngle: -90, endAngle: 90 });
    expect(l.partial).toBe(true);
    expect(l.transform).toBe('rotate(-180 100 100)');
    const [first] = l.rings;
    expect(first.trackLength).toBeCloseTo(first.circumference / 2, 1);
    expect(first.dash).toBeCloseTo(first.trackLength / 2, 1);
    // The drawing is cropped to the arcs (top half + round caps) and the text sits on its base.
    expect(l.viewBox).toBe('0 1 200 108');
    expect(l.centerBottom).toBeCloseTo(1.32, 1);
  });

  it('partial rings keep a larger hole, so the center text fits in half a circle', () => {
    const three: RingItem[] = [...ITEMS, { name: 'Recibidas', value: 0.8 }];
    const full = computeRingLayout({ size: 200, items: three, format });
    const half = computeRingLayout({
      size: 200,
      items: three,
      format,
      startAngle: -90,
      endAngle: 90,
    });
    expect(full.innerRadius).toBeCloseTo(44.1, 1);
    expect(half.innerRadius).toBeGreaterThan(63);
    // One ring is already at the 18 px cap either way; an explicit thickness still wins.
    const one = [ITEMS[0]];
    expect(
      computeRingLayout({ size: 200, items: one, format, startAngle: -90, endAngle: 90 }).thickness,
    ).toBe(18);
    expect(
      computeRingLayout({
        size: 200,
        items: three,
        format,
        startAngle: -90,
        endAngle: 90,
        thickness: 12,
      }).thickness,
    ).toBe(12);
  });

  it('full rings keep the square drawing and the centered text', () => {
    const l = computeRingLayout({ size: 200, items: ITEMS, format });
    expect(l.viewBox).toBe('0 0 200 200');
    expect(l.centerBottom).toBeNull();
  });

  it('trackColor wins (solid), trackOpacity changes the share of the ring color', () => {
    const custom = computeRingLayout({
      size: 200,
      items: ITEMS,
      format,
      trackColor: 'rgb(152 162 179 / 0.15)',
      lineCap: 'butt',
    });
    expect(custom.rings[0].trackStroke).toBe('rgb(152 162 179 / 0.15)');
    expect(custom.rings[0].trackOpacity).toBe(1);
    expect(custom.lineCap).toBe('butt');
    const faint = computeRingLayout({ size: 200, items: ITEMS, format, trackOpacity: 0.3 });
    expect(faint.rings[1].trackStroke).toContain('#16a34a 30%');
  });
});
