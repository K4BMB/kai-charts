import { computeWaterfallLayout, waterfallTooltipRows } from './waterfall-layout.js';

const format = (value: number) => String(value);
const base = {
  width: 500,
  height: 280,
  categories: ['Ingreso', 'Socio', 'Combustible', 'Peajes', 'Utilidad'],
  format,
};

describe('computeWaterfallLayout', () => {
  it('floats intermediate steps from the running total and draws totals from zero', () => {
    const layout = computeWaterfallLayout({ ...base, data: [1000, -300, -60, -10, 630] });
    expect(layout.steps.map((s) => [s.kind, s.cumulative, s.valueText])).toEqual([
      ['total', 1000, '1000'],
      ['down', 700, '-300'],
      ['down', 640, '-60'],
      ['down', 630, '-10'],
      ['total', 630, '630'],
    ]);
    const [income, partner] = layout.steps;
    // The partner step hangs from the top of the income bar down to 700.
    expect(partner.y).toBeCloseTo(income.y, 1);
    expect(partner.y + partner.h).toBeLessThan(income.y + income.h);
    expect(partner.d.startsWith('M')).toBe(true);
    expect(layout.axisLine.y1).toBeCloseTo(income.y + income.h, 1);
  });

  it('uses up / down / total colors and signs the value labels of intermediate steps', () => {
    const layout = computeWaterfallLayout({ ...base, data: [100, 20, -5, null, 115] });
    expect(layout.steps.map((s) => s.kind)).toEqual(['total', 'up', 'down', 'missing', 'total']);
    expect(layout.steps[1].color).toContain('--kc-positive');
    expect(layout.steps[2].color).toContain('--kc-negative');
    expect(layout.steps[0].color).toContain('--kc-color-1');
    expect(layout.valueLabels.map((l) => l.text)).toEqual(['100', '+20', '-5', '115']);
  });

  it('skips a null step, labels it "sin dato" and continues from the last known position', () => {
    const layout = computeWaterfallLayout({ ...base, data: [null, -300, -60, -10, null] });
    expect(layout.steps.map((s) => s.kind)).toEqual(['missing', 'down', 'down', 'down', 'missing']);
    // Nothing assumed: the first known step starts at the axis, the missing total is not computed.
    expect(layout.steps.map((s) => s.cumulative)).toEqual([null, -300, -360, -370, -370]);
    expect(layout.steps[4].w).toBe(0);
    expect(layout.missingLabels.map((l) => l.text)).toEqual(['sin dato', 'sin dato']);
    expect(layout.steps[0].ariaLabel).toBe('Ingreso: sin dato');
    expect(layout.steps[1].ariaLabel).toBe('Socio: -300 (acumulado -300)');
  });

  it('connects consecutive bars at the running level, dashed across missing steps', () => {
    const layout = computeWaterfallLayout({ ...base, data: [100, 20, null, -5, 115] });
    expect(layout.connectors.map((c) => [c.key, c.gap])).toEqual([
      ['c0-1', false],
      ['c1-3', true],
      ['c3-4', false],
    ]);
    const [first] = layout.connectors;
    expect(first.y1).toBe(first.y2);
    expect(first.x1).toBeCloseTo(layout.steps[0].x + layout.steps[0].w, 1);
  });

  it('honours totalIndexes, value labels below negative bars and the label toggle', () => {
    const layout = computeWaterfallLayout({
      ...base,
      data: [50, -80, 10, 5, -15],
      totalIndexes: [0],
    });
    expect(layout.steps.map((s) => s.kind)).toEqual(['total', 'down', 'up', 'up', 'down']);
    const down = layout.steps[1];
    const label = layout.valueLabels.find((l) => l.key === down.key)!;
    expect(label.y).toBeGreaterThan(down.y + down.h);
    expect(
      computeWaterfallLayout({ ...base, data: [1, 2, 3, 4, 5], showValues: false }).valueLabels,
    ).toEqual([]);
  });

  it('builds tooltip rows with the step value and the running total', () => {
    const layout = computeWaterfallLayout({ ...base, data: [100, -30, null, 5, 75] });
    expect(waterfallTooltipRows(layout.steps[1])).toEqual([
      { name: 'Valor', value: '-30', color: layout.steps[1].color },
      { name: 'Acumulado', value: '70' },
    ]);
    expect(waterfallTooltipRows(layout.steps[0])).toEqual([
      { name: 'Valor', value: '100', color: layout.steps[0].color },
    ]);
    expect(waterfallTooltipRows(layout.steps[2])).toEqual([{ name: 'Valor', value: 'sin dato' }]);
  });
});
