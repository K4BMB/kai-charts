import { LineLayoutOptions, computeLineLayout, hasForecast, linePath } from './line-layout.js';
import { forecastLegendItem, partialLegendItem } from './partial.js';

const format = (value: number) => String(value);

function options(overrides: Partial<LineLayoutOptions> = {}): LineLayoutOptions {
  return {
    width: 600,
    height: 300,
    categories: ['May', 'Jun', 'Jul', 'Ago'],
    series: [
      { index: 0, name: 'S1', color: 'red', data: [10, 20, 15, 30] },
      { index: 1, name: 'S2', color: 'blue', data: [5, null, 25, 20] },
    ],
    format,
    ...overrides,
  };
}

describe('computeLineLayout', () => {
  it('creates one point per finite value and splits the line at gaps', () => {
    const layout = computeLineLayout(options());
    expect(layout.series[0].points).toHaveLength(4);
    expect(layout.series[1].points).toHaveLength(3);
    expect(layout.series[0].d.match(/M/g)).toHaveLength(1);
    expect(layout.series[1].d.match(/M/g)).toHaveLength(2);
    expect(layout.series[0].d.startsWith('M')).toBe(true);
    expect(layout.series[0].areaD).toBeNull();
  });

  it('spreads points from left to right and maps values to y', () => {
    const layout = computeLineLayout(options());
    const [p0, p1, , p3] = layout.series[0].points;
    expect(p1.x).toBeGreaterThan(p0.x);
    expect(p3.x).toBeGreaterThan(p1.x);
    expect(p3.y).toBeLessThan(p0.y); // 30 is higher than 10
    expect(layout.baselineY).toBeCloseTo(layout.plot.y + layout.plot.h, 1); // zero at the bottom
    expect(layout.axisLine.y1).toBe(layout.baselineY);
  });

  it('closes the area down to the baseline', () => {
    const layout = computeLineLayout(options({ area: true }));
    const area = layout.series[0].areaD!;
    expect(area.endsWith('Z')).toBe(true);
    expect(area).toContain(`${layout.baselineY}`);
    // S2 has a single-point run (May) that cannot form an area, plus a two-point run.
    expect(layout.series[1].areaD!.match(/Z/g)).toHaveLength(1);
  });

  it('uses cubic segments for the smooth curve and keeps points unchanged', () => {
    const linear = computeLineLayout(options());
    const smooth = computeLineLayout(options({ curve: 'smooth' }));
    expect(smooth.series[0].d).toContain('C');
    expect(linear.series[0].d).not.toContain('C');
    expect(smooth.series[0].points).toEqual(linear.series[0].points);
  });

  it('zooms into the data range when zero is excluded', () => {
    const withZero = computeLineLayout(options());
    const zoomed = computeLineLayout(options({ includeZero: false }));
    expect(withZero.valueTicks[0].label).toBe('0');
    expect(Number(zoomed.valueTicks[0].label)).toBeGreaterThan(0);
    expect(zoomed.baselineY).toBeCloseTo(zoomed.plot.y + zoomed.plot.h, 1);
  });

  it('adds end labels and reserves room for them', () => {
    const plain = computeLineLayout(options());
    const labelled = computeLineLayout(options({ showEndValues: true }));
    expect(labelled.endLabels.map((e) => e.text)).toEqual(['30', '20']);
    expect(labelled.plot.w).toBeLessThan(plain.plot.w);
  });

  it('hides axes on demand', () => {
    const bare = computeLineLayout(options({ showValueAxis: false, showCategoryAxis: false }));
    expect(bare.valueTicks).toEqual([]);
    expect(bare.categoryTicks).toEqual([]);
    expect(bare.gridLines.length).toBeGreaterThan(0);
  });

  it('labels points for assistive technology', () => {
    const layout = computeLineLayout(options());
    expect(layout.series[0].points[0].ariaLabel).toBe('May, S1: 10');
    const single = computeLineLayout(options({ series: [options().series[0]] }));
    expect(single.series[0].points[0].ariaLabel).toBe('May: 10');
  });

  it('survives empty data and a single category', () => {
    expect(computeLineLayout(options({ categories: [], series: [] })).series).toEqual([]);
    const one = computeLineLayout(
      options({ categories: ['A'], series: [{ index: 0, name: 'S', color: 'c', data: [4] }] }),
    );
    expect(one.series[0].points[0].x).toBeCloseTo(one.plot.x + one.plot.w / 2, 1);
  });
});

describe('linePath', () => {
  const pts = [
    { x: 0, y: 100 },
    { x: 50, y: 0 },
    { x: 100, y: 0 },
    { x: 150, y: 60 },
  ];

  it('joins points with straight lines', () => {
    expect(linePath(pts, 'linear')).toBe('M0 100L50 0L100 0L150 60');
    expect(linePath([pts[0]], 'smooth')).toBe('M0 100');
    expect(linePath([], 'linear')).toBe('');
  });

  it('keeps a flat segment flat (monotone: no overshoot)', () => {
    const d = linePath(pts, 'smooth');
    const segments = d.slice(1).split('C');
    // Segment between (50,0) and (100,0): both control points must stay on y = 0.
    const flat = segments[2].split(' ').map(Number);
    expect(flat[1]).toBe(0);
    expect(flat[3]).toBe(0);
  });
});

describe('dash and forecast (C2)', () => {
  const days = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'];
  const acc = [260, 590, 940, 1290, 1640, 1990, 2340, 2690];

  it('without the fields: solid, no forecast, same layout as before', () => {
    const l = computeLineLayout(options());
    expect(l.series[0].dash).toBe('solid');
    expect(l.series[0].forecastD).toBeNull();
    expect(l.series[0].forecastAreaD).toBeNull();
    expect(l.series[0].forecastFrom).toBeNull();
    expect(l.series[0].points.every((p) => !p.forecast)).toBe(true);
  });

  it('forecastFrom: dotted stretch from the last real point, hollow points, aria «Proyectado»', () => {
    const l = computeLineLayout(
      options({
        categories: days,
        series: [{ index: 0, name: 'Acumulado', color: 'red', data: acc, forecastFrom: 4 }],
        curve: 'linear',
        area: true,
      }),
    );
    const s = l.series[0];
    expect(s.forecastFrom).toBe(4);
    expect(s.points.filter((p) => p.forecast).map((p) => p.categoryIndex)).toEqual([4, 5, 6, 7]);
    expect(s.points[4].ariaLabel).toBe('D5: 1640 (Proyectado)');
    expect(s.points[3].ariaLabel).toBe('D4: 1290');
    // Solid path has 4 points (3 segments), the dotted one starts at D4 and has 4 segments.
    expect(s.d.match(/L/g)).toHaveLength(3);
    expect(s.forecastD!.startsWith(`M${s.points[3].x} ${s.points[3].y}`)).toBe(true);
    expect(s.forecastD!.match(/L/g)).toHaveLength(4);
    expect(s.areaD).toContain('Z');
    expect(s.forecastAreaD).toContain('Z');
  });

  it('forecast after a partial period: solid → dashed → dotted', () => {
    const l = computeLineLayout(
      options({
        categories: days,
        series: [{ index: 0, name: 'A', color: 'red', data: acc, forecastFrom: 4 }],
        partialFrom: 3,
        curve: 'linear',
      }),
    );
    const s = l.series[0];
    expect(s.d.match(/L/g)).toHaveLength(2); // D1–D3
    expect(s.partialD!.match(/L/g)).toHaveLength(1); // D3–D4
    expect(s.forecastD!.match(/L/g)).toHaveLength(4); // D4–D8
    expect(s.points[3].partial).toBe(true);
    expect(s.points[3].forecast).toBe(false);
    expect(s.points[4].forecast).toBe(true);
  });

  it('dash is passed through; forecastFrom past the end is ignored', () => {
    const l = computeLineLayout(
      options({
        series: [
          { index: 0, name: 'Meta', color: 'grey', data: [1, 2, 3, 4], dash: 'dashed' },
          { index: 1, name: 'B', color: 'blue', data: [1, 2, 3, 4], forecastFrom: 9 },
        ],
      }),
    );
    expect(l.series[0].dash).toBe('dashed');
    expect(l.series[1].forecastFrom).toBeNull();
    expect(l.series[1].forecastD).toBeNull();
  });
});

describe('partial and projection in the legend and the end label (C2.1)', () => {
  const days = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'];
  const acc = [260, 590, 940, 1290, 1640, 1990];

  it('the end label of a projected last point says «(proyectado)», in value and both modes', () => {
    const base = options({
      categories: days,
      series: [
        { index: 0, name: 'Registrados', color: 'red', data: acc, forecastFrom: 4 },
        { index: 1, name: 'Meta', color: 'blue', data: acc.map((v) => v + 100), dash: 'dashed' },
      ],
      showEndValues: true,
    });
    const value = computeLineLayout(base);
    expect(value.endLabels.map((e) => e.text)).toEqual(['1990 (proyectado)', '2090']);
    const both = computeLineLayout({ ...base, endLabel: 'both' });
    expect(both.endLabels[0].text).toBe('Registrados · 1990 (proyectado)');
    // The right margin leaves room for the suffix: the label stays inside the width.
    expect(both.endLabels[0].x).toBeLessThan(both.width);
    const custom = computeLineLayout({ ...base, forecastLabel: 'Estimado' });
    expect(custom.endLabels[0].text).toBe('1990 (estimado)');
  });

  it('hasForecast only when a series projects inside the categories', () => {
    expect(hasForecast([{ forecastFrom: 4 }], 6)).toBe(true);
    expect(hasForecast([{ forecastFrom: 9 }], 6)).toBe(false);
    expect(hasForecast([{}], 6)).toBe(false);
  });

  it('the partial and projection legend items are told apart from a dashed series', () => {
    expect(partialLegendItem('Parcial', 'dashed-hollow')).toEqual({
      name: 'Parcial',
      color: 'currentColor',
      shape: 'dashed-hollow',
      info: true,
    });
    expect(forecastLegendItem('Proyección')).toEqual({
      name: 'Proyección',
      color: 'currentColor',
      shape: 'dotted-hollow',
      info: true,
    });
  });
});
