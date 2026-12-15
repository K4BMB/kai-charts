import { describe, expect, it } from 'vitest';
import { computeGaugeLayout, gaugeBandOf, gaugePercentFormatter, type GaugeBand } from './index.js';

const BANDS: GaugeBand[] = [
  { from: 0, to: 50, label: 'Bajo', tone: 'danger' },
  { from: 50, to: 80, label: 'Aceptable', tone: 'warning' },
  { from: 80, to: 100, label: 'Bueno', tone: 'success' },
];
const format = gaugePercentFormatter('es-VE');
const nbsp = (text: string) => text.replace(/\u00a0/g, ' ');
const pct = (v: number) =>
  new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 1 })
    .format(v / 100)
    .replace(/\u00a0/g, ' ');
const gauge = (value: number | null, width = 280) =>
  computeGaugeLayout({ width, value, bands: BANDS, target: { value: 80 }, format });

describe('gauge layout (R12)', () => {
  it('72,5 falls in «Aceptable»: number, band label and the band color on the arc', () => {
    const l = gauge(72.5);
    expect(nbsp(l.valueText)).toBe(pct(72.5));
    expect(l.bandLabel).toBe('Aceptable');
    expect(l.valueColor).toBe('var(--kc-warning, #f59e0b)');
    expect(l.bands.map((b) => b.active)).toEqual([false, true, false]);
    expect(l.ariaValueNow).toBe(72.5);
    expect(nbsp(l.ariaValueText)).toBe(`${pct(72.5)}, Aceptable`);
    expect(nbsp(l.target!.text)).toBe(`Meta ${pct(80)}`);
  });

  it('112: the arc stops at the edge, the number and aria-valuetext say the real value', () => {
    const l = gauge(112);
    const full = gauge(100);
    expect(l.valuePath).toBe(full.valuePath);
    expect(l.ratio).toBe(1);
    expect(nbsp(l.valueText)).toBe(pct(112));
    expect(l.ariaValueNow).toBe(100);
    expect(nbsp(l.ariaValueText)).toBe(`${pct(112)}, Bueno, por encima del máximo`);
    expect(l.out).toBe('above');
  });

  it('edge cases: -5, 0, null', () => {
    const below = gauge(-5);
    expect(below.valuePath).toBe('');
    expect(below.ariaValueNow).toBe(0);
    expect(nbsp(below.ariaValueText)).toBe(`${pct(-5)}, Bajo, por debajo del mínimo`);
    expect(gauge(0).valuePath).toBe('');
    expect(gauge(0).bandLabel).toBe('Bajo');
    const none = gauge(null);
    expect(none.hasValue).toBe(false);
    expect(none.valuePath).toBe('');
    expect(none.valueText).toBe('Sin datos');
    expect(none.ariaValueNow).toBeNull();
    expect(none.bandLabel).toBe('');
    expect(none.trackPath).not.toBe('');
  });

  it('size follows the container up to maxSizePx; 240° is taller than 180°', () => {
    expect(gauge(50, 170).size).toBe(170);
    expect(gauge(50, 540).size).toBe(280);
    const half = computeGaugeLayout({ width: 200, value: 50, format });
    const wide = computeGaugeLayout({ width: 200, value: 50, format, sweep: 240 });
    expect(half.startAngle).toBe(-90);
    expect(wide.startAngle).toBe(-120);
    expect(wide.height).toBeGreaterThan(half.height);
    expect(half.height).toBeLessThan(half.size * 0.62);
    // No bands, no target: the arc uses the whole radius and the first series color.
    expect(half.bands).toEqual([]);
    expect(half.target).toBeNull();
    expect(half.valueColor).toBe('var(--kc-color-1, #2563eb)');
  });

  it('the band of a value: from ≤ value < to, the last one includes its end', () => {
    expect(gaugeBandOf(BANDS, 50)?.label).toBe('Aceptable');
    expect(gaugeBandOf(BANDS, 100)?.label).toBe('Bueno');
    expect(gaugeBandOf(BANDS, 101)).toBeUndefined();
    expect(gaugeBandOf([], 10)).toBeUndefined();
  });
});
