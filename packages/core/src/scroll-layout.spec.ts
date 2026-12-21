import { describe, expect, it } from 'vitest';
import { computeBarLayout, type BarLayoutOptions } from './bar-layout.js';
import { computeLineLayout, type LineLayoutOptions } from './line-layout.js';

// C20: scrollable category axis. 90 days (01/09 → 29/11/2026), two stacked series, weekends at 0.
function days(count: number, from = new Date(2026, 8, 1)): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
const format = (v: number) => String(v);
const CATEGORIES = days(90);
const weekday = (i: number) => new Date(2026, 8, 1 + i).getDay() % 6 !== 0;
const SERIES = [
  { name: 'Enviado', data: CATEGORIES.map((_, i) => (weekday(i) ? (i % 5) + 1 : 0)) },
  { name: 'Pendiente de envío', data: CATEGORIES.map((_, i) => (weekday(i) ? i % 3 : 0)) },
];
const barOptions = (extra: Partial<BarLayoutOptions> = {}): BarLayoutOptions => ({
  width: 1366,
  height: 260,
  horizontal: false,
  stacked: true,
  categories: CATEGORIES,
  series: SERIES.map((s, i) => ({ ...s, color: i ? '#f59e0b' : '#2563eb', visible: true })),
  format,
  ...extra,
});

describe('computeBarLayout minBandPx (C20)', () => {
  it('without minBandPx the layout is the one of 0.24 (no scroll key)', () => {
    const l = computeBarLayout(barOptions());
    expect('scroll' in l).toBe(false);
    expect(JSON.stringify(l)).toBe(
      JSON.stringify(computeBarLayout(barOptions({ minBandPx: undefined }))),
    );
  });

  it('when the categories fit, minBandPx changes nothing', () => {
    const base = computeBarLayout(
      barOptions({
        categories: CATEGORIES.slice(0, 29),
        series: SERIES.map((s, i) => ({
          ...s,
          data: s.data.slice(0, 29),
          color: i ? '#f59e0b' : '#2563eb',
          visible: true,
        })),
      }),
    );
    const same = computeBarLayout(
      barOptions({
        categories: CATEGORIES.slice(0, 29),
        series: SERIES.map((s, i) => ({
          ...s,
          data: s.data.slice(0, 29),
          color: i ? '#f59e0b' : '#2563eb',
          visible: true,
        })),
        minBandPx: 40,
      }),
    );
    expect(JSON.stringify(same)).toBe(JSON.stringify(base));
  });

  it('90 days at 1366 px grow to 40 px bands, upright labels, every date visible, axis width reported', () => {
    const l = computeBarLayout(barOptions({ minBandPx: 40 }));
    expect(l.scroll).toBeDefined();
    expect(l.scroll!.viewportWidth).toBe(1366);
    expect(l.width).toBe(l.scroll!.contentWidth);
    expect(l.scroll!.contentWidth).toBeGreaterThan(90 * 40);
    expect(l.scroll!.axisWidth).toBe(l.plot.x);
    expect(l.plot.w / 90).toBeGreaterThanOrEqual(40);
    expect(l.categoryTicks).toHaveLength(90);
    expect(l.categoryTicks.every((t) => !t.rotate && !t.label.includes('…'))).toBe(true);
    // Value ticks stay inside the fixed axis column.
    expect(l.valueTicks.every((t) => t.x <= l.scroll!.axisWidth)).toBe(true);
  });

  it('horizontal charts ignore minBandPx', () => {
    const l = computeBarLayout(barOptions({ horizontal: true, minBandPx: 40 }));
    expect('scroll' in l).toBe(false);
  });

  it('365 categories × 3 series lay out in under 20 ms', () => {
    const cats = days(365);
    const series = [0, 1, 2].map((k) => ({
      name: `S${k}`,
      data: cats.map((_, i) => (i * (k + 3)) % 7),
      color: '#000',
      visible: true,
    }));
    const t0 = performance.now();
    const l = computeBarLayout(barOptions({ categories: cats, series, minBandPx: 40 }));
    const ms = performance.now() - t0;
    expect(l.bars).toHaveLength(365 * 3);
    expect(ms).toBeLessThan(20);
  });
});

describe('computeLineLayout minBandPx (C20)', () => {
  const lineOptions = (extra: Partial<LineLayoutOptions> = {}): LineLayoutOptions =>
    ({
      width: 1366,
      height: 260,
      categories: CATEGORIES,
      series: [{ ...SERIES[0], color: '#2563eb', visible: true }],
      format,
      referenceLines: [{ value: 4, label: 'Meta' }],
      ...extra,
    }) as LineLayoutOptions;

  it('no scroll key without minBandPx; scroll with 90 days at 40 px', () => {
    const plain = computeLineLayout(lineOptions());
    expect('scroll' in plain).toBe(false);
    const l = computeLineLayout(lineOptions({ minBandPx: 40 }));
    expect(l.scroll).toBeDefined();
    expect(l.width).toBe(l.scroll!.contentWidth);
    expect(l.plot.w / 90).toBeGreaterThanOrEqual(40);
    expect(l.categoryTicks).toHaveLength(90);
    expect(l.categoryTicks.every((t) => !t.rotate)).toBe(true);
    expect(l.referenceLines[0].x2 ?? l.referenceLines[0].x1).toBeGreaterThan(1366);
  });
});
