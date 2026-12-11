import { computeBarLayout, type BarLayoutOptions } from './bar-layout.js';
import { barTooltip } from './bar-chart.js';
import { computeLineLayout } from './line-layout.js';
import { fitBottomLabels, LABEL_ANGLE, visibleTickIndexes, wrapLabel } from './text.js';
import { SIGN_COLORS } from './tone.js';
import { computeWaterfallLayout } from './waterfall-layout.js';

const MONTHS = ['ago 2026', 'sep 2026', 'oct 2026', 'nov 2026', 'dic 2026', 'ene 2027', 'feb 2027'];
const STAGES = ['Verificación', '1.ª transcripción', '3.ª transcripción', 'Sala Resolutoria'];
const format = (v: number) => String(v);
const series = (data: (number | null)[], name = 'S') => [
  { index: 0, name, color: 'var(--kc-color-1)', data },
];
const bar = (o: Partial<BarLayoutOptions>) =>
  computeBarLayout({
    width: 600,
    height: 280,
    horizontal: false,
    stacked: false,
    showValues: false,
    barRadius: 0,
    categories: MONTHS.slice(0, 5),
    series: series([10, 20, 30, 40, 50]),
    format,
    ...o,
  });

describe('text helpers', () => {
  it('rotates bottom labels only when one does not fit its band', () => {
    expect(fitBottomLabels(['ago', 'sep'], 60).rotate).toBe(0);
    const fit = fitBottomLabels(['ago 2026', 'sep 2026'], 40);
    expect(fit.rotate).toBe(LABEL_ANGLE);
    expect(fit.labels).toEqual(['ago 2026', 'sep 2026']);
    expect(fit.height).toBeGreaterThan(12);
  });

  it('wraps long names in two lines at word boundaries and cuts what still does not fit', () => {
    expect(wrapLabel('Sala Resolutoria', 100)).toEqual(['Sala', 'Resolutoria']);
    expect(wrapLabel('3.ª transcripción', 100)).toEqual(['3.ª', 'transcripción']);
    expect(wrapLabel('Corto', 100)).toEqual(['Corto']);
    const [first, second] = wrapLabel('Una etiqueta muy larga que no cabe', 60);
    expect(first).toBe('Una');
    expect(second.endsWith('…')).toBe(true);
  });

  it('keeps one of every N tick labels when they would overlap', () => {
    expect(visibleTickIndexes(6, 100, 40)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(visibleTickIndexes(6, 60, 100)).toEqual([0, 2, 4]);
  });
});

describe('category axis on narrow charts', () => {
  it('rotates month labels on a phone-sized bar chart and keeps them whole', () => {
    const narrow = bar({ width: 330, categories: MONTHS, series: series([1, 2, 3, 4, 5, 6, 7]) });
    expect(narrow.categoryTicks.every((t) => t.rotate === LABEL_ANGLE)).toBe(true);
    expect(narrow.categoryTicks.map((t) => t.label)).toEqual(MONTHS);
    expect(narrow.categoryTicks[0].anchor).toBe('end');
    // The first label slants left of its tick: it must still start inside the svg.
    const first = narrow.categoryTicks[0];
    expect(first.x - 'ago 2026'.length * 12 * 0.6 * Math.cos((35 * Math.PI) / 180)).toBeGreaterThan(
      0,
    );
    // More room below the plot than with straight labels.
    const wide = bar({ width: 900, categories: MONTHS, series: series([1, 2, 3, 4, 5, 6, 7]) });
    expect(wide.categoryTicks.every((t) => t.rotate === undefined)).toBe(true);
    expect(narrow.plot.y + narrow.plot.h).toBeLessThan(wide.plot.y + wide.plot.h);
  });

  it('wraps long category names of a horizontal bar chart into two lines', () => {
    const layout = bar({
      width: 318,
      height: 300,
      horizontal: true,
      categories: STAGES,
      series: series([0.8, 3.4, 3.5, 2.7]),
    });
    const ticks = layout.categoryTicks;
    expect(ticks[0].lines).toBeUndefined();
    expect(ticks[0].label).toBe('Verificación');
    expect(ticks[1].lines).toEqual(['1.ª', 'transcripción']);
    expect(ticks[3].lines).toEqual(['Sala', 'Resolutoria']);
    expect(ticks.every((t) => !t.label.includes('…'))).toBe(true);
  });

  it('keeps a horizontal name whole when it measures exactly its room (float noise)', () => {
    for (const width of [477, 1100]) {
      const layout = bar({
        width,
        horizontal: true,
        categories: STAGES,
        series: series([0.8, 3.4, 3.5, 2.7]),
      });
      expect(layout.categoryTicks.map((t) => t.label)).toEqual(STAGES);
    }
  });

  it('rotates line-chart and waterfall labels too', () => {
    const line = computeLineLayout({
      width: 330,
      height: 240,
      categories: MONTHS,
      series: series([1, 2, 3, 4, 5, 6, 7]),
      format,
    });
    expect(line.categoryTicks.every((t) => t.rotate === LABEL_ANGLE)).toBe(true);
    expect(line.categoryTicks.map((t) => t.label)).toEqual(MONTHS);
    const waterfall = computeWaterfallLayout({
      width: 330,
      height: 260,
      categories: ['Ingreso', 'Afiliado', 'Combustible', 'Peajes', 'Utilidad'],
      data: [1000, -300, -60, -10, 630],
      format,
    });
    expect(waterfall.categoryTicks.every((t) => t.rotate === LABEL_ANGLE)).toBe(true);
    expect(waterfall.categoryTicks[2].label).toBe('Combustible');
  });
});

describe('value axis', () => {
  it('formats ticks with axisFormat while bars keep valueFormat', () => {
    const layout = bar({ axisFormat: (v) => `${v / 1000}k`, showValues: true });
    expect(layout.valueTicks.every((t) => t.label.endsWith('k'))).toBe(true);
    expect(layout.bars[0].valueLabel).toBe('10');
  });

  it('thins long money ticks on a horizontal axis instead of overlapping them', () => {
    const money = (v: number) =>
      `Bs.S ${v.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const layout = bar({
      width: 390,
      height: 260,
      horizontal: true,
      format: money,
      series: series([1_450_000, 980_000, 2_300_000, 610_000, 1_750_000]),
    });
    expect(layout.valueTicks.length).toBeLessThan(layout.gridLines.length);
    const xs = layout.valueTicks.map((t) => t.x);
    const widest = Math.max(...layout.valueTicks.map((t) => t.label.length * 12 * 0.6));
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(widest);
  });
});

describe('colorBySign and stacked negatives', () => {
  it('colors each bar by the sign of its value and the tooltip swatch follows', () => {
    const layout = bar({ colorBySign: true, series: series([10, -5, 0, -1, 3]) });
    expect(layout.bars.map((b) => b.color)).toEqual([
      SIGN_COLORS.positive,
      SIGN_COLORS.negative,
      SIGN_COLORS.positive,
      SIGN_COLORS.negative,
      SIGN_COLORS.positive,
    ]);
    const resolved = series([10, -5, 0, -1, 3]);
    const tip = barTooltip(layout, resolved, layout.bars[1], format);
    expect(tip.rows[0].color).toBe(SIGN_COLORS.negative);
  });

  it('stacks negative values downwards from the baseline and positives upwards', () => {
    const layout = computeBarLayout({
      width: 600,
      height: 300,
      horizontal: false,
      stacked: true,
      showValues: false,
      barRadius: 0,
      categories: ['Liquidación'],
      series: [
        { index: 0, name: 'Bruto', color: 'a', data: [100] },
        { index: 1, name: 'Descuento', color: 'b', data: [-30] },
        { index: 2, name: 'Retención', color: 'c', data: [-20] },
      ],
      format,
    });
    const zero = layout.axisLine.y1;
    const [gross, discount, withholding] = layout.bars;
    expect(gross.y + gross.h).toBeCloseTo(zero, 1);
    expect(discount.y).toBeCloseTo(zero, 1);
    expect(withholding.y).toBeCloseTo(discount.y + discount.h, 1);
    expect(withholding.y + withholding.h).toBeGreaterThan(discount.y + discount.h);
  });
});
