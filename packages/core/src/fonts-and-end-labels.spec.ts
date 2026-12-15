import { describe, expect, it } from 'vitest';
import { resolveSeries } from './bar-chart.js';
import { computeBarLayout } from './bar-layout.js';
import { parsePx, resolveFontSizes } from './fonts.js';
import { createValueFormatter } from './format.js';
import { computeLineLayout } from './line-layout.js';

const format = createValueFormatter('es-VE');
const DAYS = ['8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
// The C4 example: three close ends.
const ENDS = resolveSeries([
  { name: 'Meta del día', data: [900, 910, 920, 930, 940, 950, 963] },
  { name: 'Registrados', data: [700, 760, 820, 860, 900, 915, 928] },
  { name: 'Llegaron a Central', data: [600, 650, 700, 740, 780, 800, 811] },
]);

const lines = (extra: Partial<Parameters<typeof computeLineLayout>[0]> = {}) =>
  computeLineLayout({
    width: 540,
    height: 300,
    categories: DAYS,
    series: ENDS,
    format,
    showEndValues: true,
    endLabel: 'both',
    ...extra,
  });

describe('font sizes measured from the real font', () => {
  it('parses computed px sizes only', () => {
    expect(parsePx('13px')).toBe(13);
    expect(parsePx(' 12.5px ')).toBe(12.5);
    expect(parsePx('')).toBeNull();
    expect(parsePx('1em')).toBeNull();
    expect(parsePx(undefined)).toBeNull();
  });

  it('missing tick or value takes the root; values never smaller than ticks; no root = null', () => {
    expect(resolveFontSizes('13px')).toEqual({ tick: 13, value: 13 });
    expect(resolveFontSizes('12px', '14px', '13px')).toEqual({ tick: 14, value: 14 });
    expect(resolveFontSizes('12px', '12px', '15px')).toEqual({ tick: 12, value: 15 });
    expect(resolveFontSizes('', '14px', '13px')).toBeNull();
  });

  it('C4.1: with 13 px the end labels are at least 15 px apart', () => {
    const l = lines({ fontSize: 13, valueFontSize: 13 });
    const ys = l.endLabels.map((e) => e.y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(15 - 0.01);
  });

  it('C4.1: with the measured box height (16 px) the boxes never cross', () => {
    const l = lines({ fontSize: 13, valueFontSize: 13, valueLineHeight: 16 });
    const ys = l.endLabels.map((e) => e.y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(16 - 0.01);
    expect(resolveFontSizes('13px', '13px', '13px', 15.6)).toEqual({
      tick: 13,
      value: 13,
      valueLine: 16,
    });
  });

  it('a bigger value font widens the right margin and the bar value room', () => {
    expect(lines({ valueFontSize: 16 }).plot.w).toBeLessThan(lines().plot.w);
    const bars = (valueFontSize?: number) =>
      computeBarLayout({
        width: 600,
        height: 300,
        horizontal: false,
        stacked: false,
        showValues: true,
        barRadius: 0,
        categories: DAYS,
        series: ENDS.slice(0, 1),
        format,
        valueFontSize,
      });
    expect(bars(18).plot.y).toBeGreaterThan(bars().plot.y);
  });

  it('defaults are exactly the 0.15 layouts', () => {
    expect(JSON.stringify(lines({ fontSize: 12, valueFontSize: 12 }))).toBe(
      JSON.stringify(lines()),
    );
  });
});

describe('endLabel auto', () => {
  it('C4.2: at 390 px it writes only the value and the plot keeps at least 60 % of the width', () => {
    const narrow = lines({ width: 390, endLabel: 'auto' });
    expect(narrow.endLabels.map((e) => e.text)).toEqual(['963', '928', '811']);
    expect(narrow.plot.w / 390).toBeGreaterThanOrEqual(0.6);
  });

  it('at 1440 px it is exactly `both`', () => {
    const wide = lines({ width: 1440, endLabel: 'auto' });
    expect(JSON.stringify(wide)).toBe(JSON.stringify(lines({ width: 1440, endLabel: 'both' })));
    expect(wide.endLabels[0].text).toBe('Meta del día · 963');
  });
});
