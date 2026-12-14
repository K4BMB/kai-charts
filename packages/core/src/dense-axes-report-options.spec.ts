import { computeBarLayout } from './bar-layout.js';
import { buildDataTableModel } from './data-table.js';
import { computeFunnelLayout } from './funnel-layout.js';
import { computeLineLayout } from './line-layout.js';
import { isRollingPreset, periodLabel, periodRange, shiftPeriod } from './period.js';
import { estimateTextWidth, fitBottomLabels } from './text.js';
import { computeWaterfallLayout } from './waterfall-layout.js';
import type { AxisTick } from './bar-layout.js';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const MONTHS = ['ago', 'sep', 'oct'];
/** 90 days `1 ago` … `29 oct`. */
const DAYS = Array.from({ length: 90 }, (_, i) => {
  const date = new Date(2026, 7, 1 + i);
  return `${date.getDate()} ${MONTHS[date.getMonth() - 7]}`;
});
const VALUES = DAYS.map((_, i) => (i * 37) % 500);
const series = [{ index: 0, name: 'Actas', color: 'x', data: VALUES }];

/** No two visible straight labels overlap and all stay inside the svg. */
function expectNoOverlap(ticks: readonly AxisTick[], width: number) {
  const boxes = ticks.map((t) => {
    const w = estimateTextWidth(t.label, 12);
    return { left: t.x - w / 2, right: t.x + w / 2 };
  });
  for (const box of boxes) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(width);
  }
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].left).toBeGreaterThan(boxes[i - 1].right);
}

describe('dense category axes', () => {
  it('keeps one label of every N when not even rotated labels fit', () => {
    const fit = fitBottomLabels(DAYS, 4);
    expect(fit.rotate).toBe(0);
    expect(fit.visible.length).toBeLessThan(DAYS.length);
    expect(fit.visible[0]).toBe(0);
    const step = fit.visible[1] - fit.visible[0];
    expect(fit.visible.every((v, i) => v === i * step)).toBe(true);
    // few long labels still rotate, all of them
    expect(fitBottomLabels(['ago 2026', 'sep 2026', 'oct 2026'], 40).visible).toEqual([0, 1, 2]);
  });

  for (const width of [1366, 390]) {
    it(`draws 90 days without overlapping labels in a line chart at ${width} px`, () => {
      const l = computeLineLayout({ width, height: 280, categories: DAYS, series, format: String });
      expect(l.categoryTicks.length).toBeGreaterThan(3);
      expect(l.categoryTicks.length).toBeLessThan(90);
      expectNoOverlap(l.categoryTicks, width);
      // every point is still there for the tooltip
      expect(l.series[0].points).toHaveLength(90);
    });

    it(`draws 90 days without overlapping labels in a bar chart at ${width} px`, () => {
      const l = computeBarLayout({
        width,
        height: 280,
        horizontal: false,
        stacked: false,
        showValues: false,
        barRadius: 0,
        categories: DAYS,
        series,
        format: String,
      });
      expect(l.bars).toHaveLength(90);
      expect(l.categoryTicks.length).toBeLessThan(90);
      expectNoOverlap(l.categoryTicks, width);
    });
  }

  it('thins the left axis of a horizontal bar chart with many rows', () => {
    const l = computeBarLayout({
      width: 600,
      height: 300,
      horizontal: true,
      stacked: false,
      showValues: false,
      barRadius: 0,
      categories: DAYS,
      series,
      format: String,
    });
    expect(l.categoryTicks.length).toBeLessThan(90);
    const ys = l.categoryTicks.map((t) => t.y);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(12);
  });
});

describe('funnel text below the bar in two lines', () => {
  it('splits the name from «value · share» instead of cutting the share', () => {
    const number = new Intl.NumberFormat('es-VE');
    const percent = new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 1 });
    const l = computeFunnelLayout({
      width: 330,
      format: (v) => number.format(v),
      percentFormat: (v) => plain(percent.format(v)),
      steps: [
        { label: 'Recibidas', value: 1_000_000 },
        { label: '3.ª transcripción (desempate)', value: 257_963 },
      ],
    });
    const step = l.steps[1];
    expect(step.inside).toBe(false);
    expect(step.lines).toEqual([
      '3.ª transcripción (desempate)',
      `257.963 · ${plain(percent.format(0.257963))}`,
    ]);
    expect(step.text.includes('…')).toBe(false);
    expect(l.height).toBeGreaterThan(step.textY + 12);
  });
});

describe('report options: waterfall axisFormat, currency labels, rolling periods', () => {
  it('formats the waterfall value axis with axisFormat', () => {
    const l = computeWaterfallLayout({
      width: 600,
      height: 280,
      categories: ['Ingreso', 'Gasto', 'Utilidad'],
      data: [1_600_000, -400_000, 1_200_000],
      format: (v) => `Bs ${v.toLocaleString('es-VE')},00`,
      axisFormat: (v) => `${v / 1_000_000} M`,
    });
    expect(l.valueTicks.every((t) => t.label.endsWith(' M'))).toBe(true);
    expect(l.valueLabels[0].text).toContain('Bs');
  });

  it('prints a custom currency label in money cells and totals', () => {
    const model = buildDataTableModel(
      [{ key: 'amount', header: 'Monto', type: 'money', currency: 'VES', total: true }],
      [{ id: 1, amount: 1234.5 }],
      { locale: 'es-VE', currencyLabels: { VES: 'Bs' } },
    );
    expect(plain(model.rows[0].cells[0].text)).toBe('Bs 1.234,50');
    expect(plain(model.totals![0].text)).toBe('Bs 1.234,50');
    const plainModel = buildDataTableModel(
      [{ key: 'amount', header: 'Monto', type: 'money', currency: 'VES' }],
      [{ id: 1, amount: 1234.5 }],
      { locale: 'es-VE' },
    );
    expect(plain(plainModel.rows[0].cells[0].text)).toContain('Bs.S');
  });

  it('builds the last 30 and 90 days ending on the anchor day', () => {
    expect(periodRange('last30', '2026-12-11')).toEqual({ from: '2026-11-12', to: '2026-12-11' });
    expect(periodRange('last90', '2026-12-11')).toEqual({ from: '2026-09-13', to: '2026-12-11' });
    expect(isRollingPreset('last30')).toBe(true);
    expect(isRollingPreset('month')).toBe(false);
    expect(shiftPeriod({ from: '2026-11-12', to: '2026-12-11' }, 'last30', -1)).toEqual({
      from: '2026-10-13',
      to: '2026-11-11',
    });
    expect(periodLabel({ from: '2026-11-12', to: '2026-12-11' }, 'last30')).toBe(
      '12 nov – 11 dic 2026',
    );
  });
});
