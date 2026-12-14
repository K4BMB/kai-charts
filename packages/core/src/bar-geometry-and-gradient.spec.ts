import { describe, expect, it } from 'vitest';
import { resolveSeries } from './bar-chart.js';
import { computeBarLayout, type BarLayoutOptions } from './bar-layout.js';
import { createValueFormatter } from './format.js';
import type { ChartSeries } from './types.js';

const format = createValueFormatter('es-VE');
const days = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1} dic`);
const one = (n: number): ChartSeries[] => [
  { name: 'Trámites', data: days(n).map((_, i) => 100 + i * 7) },
];

const layout = (n: number, extra: Partial<BarLayoutOptions> = {}, series = one(n)) =>
  computeBarLayout({
    width: 1100,
    height: 300,
    horizontal: false,
    stacked: false,
    showValues: false,
    barRadius: 4,
    categories: days(n),
    series: resolveSeries(series),
    format,
    ...extra,
  });

describe('bar thickness and gaps in px', () => {
  it('barThicknessPx: 28 px columns with 7, 14 and 30 categories', () => {
    for (const n of [7, 14, 30]) {
      const l = layout(n, { barThicknessPx: 28 });
      expect(new Set(l.bars.map((b) => b.w))).toEqual(new Set([28]));
      // centred in their band
      const band = l.plot.w / n;
      const first = l.bars[0];
      expect(first.x + first.w / 2).toBeCloseTo(l.plot.x + band / 2, 1);
    }
  });

  it('barThicknessPx is capped to the band so neighbours never overlap', () => {
    const l = layout(30, { width: 390, barThicknessPx: 28 });
    const band = l.plot.w / 30;
    expect(l.bars[0].w).toBeLessThanOrEqual(band + 0.01);
    for (let i = 1; i < l.bars.length; i++) {
      expect(l.bars[i].x).toBeGreaterThanOrEqual(l.bars[i - 1].x + l.bars[i - 1].w - 0.01);
    }
  });

  it('barGapPx: grouped bars 4 px apart, the group centred in its band', () => {
    const series: ChartSeries[] = [
      { name: 'A', data: [10, 20, 30] },
      { name: 'B', data: [15, 25, 35] },
      { name: 'C', data: [5, 10, 15] },
    ];
    const l = layout(3, { barGapPx: 4, barThicknessPx: 20 }, series);
    const group = l.bars.filter((b) => b.categoryIndex === 1).sort((a, b) => a.x - b.x);
    expect(group.map((b) => b.w)).toEqual([20, 20, 20]);
    expect(round(group[1].x - (group[0].x + group[0].w))).toBe(4);
    expect(round(group[2].x - (group[1].x + group[1].w))).toBe(4);
    const band = l.plot.w / 3;
    const center = (group[0].x + group[2].x + group[2].w) / 2;
    expect(center).toBeCloseTo(l.plot.x + band * 1.5, 1);
    // With the ratio, the gap is still 4 px.
    const ratio = layout(3, { barGapPx: 4 }, series);
    const g = ratio.bars.filter((b) => b.categoryIndex === 0).sort((a, b) => a.x - b.x);
    expect(round(g[1].x - (g[0].x + g[0].w))).toBe(4);
  });

  it('min/max thickness bound the ratio: no fat bars with few days, no threads with many', () => {
    expect(layout(3, { barMaxThicknessPx: 40 }).bars[0].w).toBe(40);
    expect(layout(90, { width: 600, barMinThicknessPx: 4 }).bars[0].w).toBeGreaterThanOrEqual(4);
    // the minimum never overflows the band either
    const tight = layout(90, { width: 390, barMinThicknessPx: 12 });
    expect(tight.bars[0].w).toBeLessThanOrEqual(tight.plot.w / 90 + 0.01);
  });

  it('categoryGapRatio is the complement of barWidth', () => {
    const a = layout(7, { categoryGapRatio: 0.55 });
    const b = layout(7, { barWidth: 0.45 });
    expect(a.bars.map((x) => [x.x, x.w])).toEqual(b.bars.map((x) => [x.x, x.w]));
    expect(layout(7, { categoryGapRatio: 0.55, barWidth: 0.9 }).bars[0].w).toBe(a.bars[0].w);
  });

  it('stacked bars: one stack of the fixed thickness per category', () => {
    const series: ChartSeries[] = [
      { name: 'A', data: [10, 20] },
      { name: 'B', data: [15, 25] },
    ];
    const l = layout(2, { stacked: true, barThicknessPx: 28 }, series);
    expect(new Set(l.bars.map((b) => b.w))).toEqual(new Set([28]));
    expect(l.bars[0].x).toBe(l.bars[1].x);
  });

  it('horizontal bars use the thickness as height', () => {
    const l = layout(5, { horizontal: true, barThicknessPx: 12 });
    expect(new Set(l.bars.map((b) => b.h))).toEqual(new Set([12]));
  });

  it('without the new options the geometry is exactly the 0.14 one', () => {
    const series: ChartSeries[] = [
      { name: 'A', data: [10, -20, 30, null] },
      { name: 'B', data: [15, 25, 35, 5] },
    ];
    for (const stacked of [false, true]) {
      for (const horizontal of [false, true]) {
        const plain = layout(4, { stacked, horizontal }, series);
        const same = layout(
          4,
          { stacked, horizontal, fill: 'solid', categoryGapRatio: undefined },
          series,
        );
        expect(JSON.stringify(same)).toBe(JSON.stringify(plain));
        expect(plain.gradients).toEqual([]);
        expect(plain.bars.every((b) => !('gradient' in b))).toBe(true);
      }
    }
  });
});

describe('bar gradient (fill: gradient)', () => {
  it('one definition per series and sign, light at the base and full at the end', () => {
    const l = layout(4, { fill: 'gradient' }, [{ name: 'Saldo', data: [10, -5, 20, -3] }]);
    expect(l.gradients).toEqual([
      {
        key: '0-p',
        color: 'var(--kc-color-1, #2563eb)',
        x1: 0,
        y1: 1,
        x2: 0,
        y2: 0,
        from: 0.35,
        to: 1,
      },
      {
        key: '0-n',
        color: 'var(--kc-color-1, #2563eb)',
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
        from: 0.35,
        to: 1,
      },
    ]);
    expect(l.bars.map((b) => b.gradient)).toEqual(['0-p', '0-n', '0-p', '0-n']);
  });

  it('horizontal bars run left to right; across runs side to side', () => {
    const h = layout(2, { horizontal: true, fill: 'gradient' });
    expect(h.gradients[0]).toMatchObject({ x1: 0, y1: 0, x2: 1, y2: 0 });
    const across = layout(2, {
      fill: 'gradient',
      gradient: { direction: 'across', from: 0.2, to: 0.9 },
    });
    expect(across.gradients).toEqual([
      {
        key: '0-x',
        color: 'var(--kc-color-1, #2563eb)',
        x1: 0,
        y1: 0,
        x2: 1,
        y2: 0,
        from: 0.2,
        to: 0.9,
      },
    ]);
  });

  it('per series: only the series with fill gradient, merged over the chart gradient', () => {
    const l = layout(2, { gradient: { from: 0.5 } }, [
      { name: 'A', data: [1, 2] },
      { name: 'B', data: [3, 4], fill: 'gradient', gradient: { to: 0.8 } },
    ]);
    expect(l.gradients).toEqual([
      {
        key: '1-p',
        color: 'var(--kc-color-2, #16a34a)',
        x1: 0,
        y1: 1,
        x2: 0,
        y2: 0,
        from: 0.5,
        to: 0.8,
      },
    ]);
    expect(l.bars.filter((b) => b.gradient).map((b) => b.series)).toEqual(['B', 'B']);
  });

  it('colorBySign: each sign keeps its own color', () => {
    const l = layout(
      2,
      { fill: 'gradient', colorBySign: true, gradient: { direction: 'across' } },
      [{ name: 'Saldo', data: [10, -5] }],
    );
    expect(l.gradients.map((g) => g.key)).toEqual(['0-x-pos', '0-x-neg']);
    expect(l.gradients[0].color).not.toBe(l.gradients[1].color);
  });
});

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
