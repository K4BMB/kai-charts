import { barTooltip, toMarkerLegendItems } from './bar-chart.js';
import { computeBarLayout } from './bar-layout.js';
import { computeLineLayout } from './line-layout.js';
import { bandTooltipRow, consecutiveRuns, referenceBandRanges } from './reference.js';

const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie'];
const bar = (o: Partial<Parameters<typeof computeBarLayout>[0]> = {}) =>
  computeBarLayout({
    width: 600,
    height: 280,
    horizontal: false,
    stacked: false,
    showValues: false,
    barRadius: 0,
    categories: DAYS,
    series: [{ index: 0, name: 'Actas', color: 'c0', data: [95, 130, 110, 80, 125] }],
    format: String,
    ...o,
  });

describe('reference lines (goal)', () => {
  it('draws a line across the plot at the goal, with its label, in bars and lines', () => {
    const l = bar({ referenceLines: [{ value: 120, label: 'Meta' }] });
    expect(l.referenceLines).toHaveLength(1);
    const [goal] = l.referenceLines;
    expect(goal.text).toBe('Meta: 120');
    expect(goal.y1).toBe(goal.y2);
    expect(goal.x1).toBe(l.plot.x);
    expect(goal.x2).toBeCloseTo(l.plot.x + l.plot.w, 1);
    // between the bar of 110 (below) and the bar of 130 (above)
    const top = (i: number) => l.bars[i].y;
    expect(goal.y1).toBeGreaterThan(top(1));
    expect(goal.y1).toBeLessThan(top(2));
    const line = computeLineLayout({
      width: 600,
      height: 280,
      categories: DAYS,
      series: [{ index: 0, name: 'Actas', color: 'c0', data: [95, 130, 110, 80, 125] }],
      format: String,
      referenceLines: [{ value: 120, label: 'Meta', color: 'red' }],
    });
    expect(line.referenceLines[0].color).toBe('red');
    expect(line.referenceLines[0].y1).toBe(line.referenceLines[0].y2);
  });

  it('extends the value axis to a goal above every value', () => {
    const l = bar({ referenceLines: [{ value: 300, label: 'Meta' }] });
    const top = Math.max(...l.valueTicks.map((t) => Number(t.label)));
    expect(top).toBeGreaterThanOrEqual(300);
    expect(l.referenceLines[0].y1).toBeGreaterThanOrEqual(l.plot.y);
  });

  it('draws a vertical goal on horizontal bars', () => {
    const l = bar({ horizontal: true, referenceLines: [{ value: 120, label: 'Meta' }] });
    const [goal] = l.referenceLines;
    expect(goal.x1).toBe(goal.x2);
    expect(goal.y1).toBe(l.plot.y);
  });
});

describe('reference band, points outside, sustained alerts', () => {
  const expected = [100, 100, 100, 100, 100, 100, null, 100];
  const actual = [102, 120, 125, 130, 95, 70, 80, 140];
  const layout = (o: Partial<Parameters<typeof computeLineLayout>[0]> = {}) =>
    computeLineLayout({
      width: 600,
      height: 280,
      categories: expected.map((_, i) => `V${i + 1}`),
      series: [
        { index: 0, name: 'Tabulado', color: 'c0', data: expected },
        { index: 1, name: 'GPS', color: 'c1', data: actual },
      ],
      format: String,
      reference: { series: 'Tabulado', tolerancePercent: 10 },
      ...o,
    });

  it('computes the band ± tolerance and leaves a gap where the reference is null', () => {
    expect(referenceBandRanges({ series: 0, tolerancePercent: 10 }, [100, null])).toEqual([
      { lo: 90, hi: 110 },
      null,
    ]);
    expect(referenceBandRanges({ series: 0, toleranceAbs: 5 }, [100])).toEqual([
      { lo: 95, hi: 105 },
    ]);
    // default tolerance: 10 %
    expect(referenceBandRanges({ series: 0 }, [50])).toEqual([{ lo: 45, hi: 55 }]);
    const l = layout();
    expect(l.band?.seriesIndex).toBe(0);
    expect(l.band?.d).toMatch(/^M.*Z$/);
    expect(l.band?.ranges[6]).toBeNull();
    expect(bandTooltipRow(l.band!.ranges[0], String)).toEqual({ name: 'Banda', value: '90 – 110' });
  });

  it('marks the points of other series outside the band and lists their categories', () => {
    const l = layout();
    const gps = l.series.find((s) => s.name === 'GPS')!;
    expect(gps.points.map((p) => p.outside)).toEqual([
      false,
      true,
      true,
      true,
      false,
      true,
      false,
      true,
    ]);
    expect(l.series[0].points.every((p) => !p.outside)).toBe(true);
    expect(l.outsideIndexes).toEqual([1, 2, 3, 5, 7]);
  });

  it('joins N consecutive points outside with an alert segment', () => {
    expect(consecutiveRuns([false, true, true, true, false, true], 3)).toEqual([[1, 3]]);
    const l = layout({ consecutiveAlert: 3 });
    expect(l.alerts).toHaveLength(1);
    expect(l.alerts[0]).toMatchObject({ seriesIndex: 1, from: 1, to: 3 });
    expect(layout({ consecutiveAlert: null }).alerts).toHaveLength(0);
  });
});

describe('percentile markers on bars', () => {
  const STEPS = [
    'Verificación',
    '1.ª transcripción',
    '2.ª transcripción',
    '3.ª transcripción',
    'Sala',
  ];
  const median = [0.8, 3.4, 3.4, 3.5, 2.7];
  const p90 = [2.1, 8.0, 7.9, 9.2, 12.5];
  const l = bar({
    categories: STEPS,
    series: [{ index: 0, name: 'Mediana', color: 'c0', data: median }],
    markers: [{ name: 'p90', data: p90 }],
  });

  it('puts each mark on the scale of the bars and stretches the scale to the highest mark', () => {
    expect(l.markers).toHaveLength(5);
    const top = Math.max(...l.valueTicks.map((t) => Number(t.label)));
    expect(top).toBeGreaterThanOrEqual(12.5);
    // bars and marks use one scale
    const bar1 = l.bars[1];
    expect(l.markers[1].y1).toBeLessThan(bar1.y);
    const scaleOf = (v: number) => l.plot.y + l.plot.h - (v / top) * l.plot.h;
    expect(bar1.y).toBeCloseTo(scaleOf(3.4), 0);
    expect(l.markers[1].y1).toBeCloseTo(scaleOf(8.0), 0);
    // tick across the category group
    expect(l.markers[0].x2 - l.markers[0].x1).toBeGreaterThan(8);
  });

  it('adds the mark to the tooltip of its category and to the legend', () => {
    const resolved = [{ index: 0, name: 'Mediana', color: 'c0', data: median }];
    const tip = barTooltip(l, resolved, l.bars[3], String);
    expect(tip.rows.map((r) => `${r.name} = ${r.value}`)).toEqual(['Mediana = 3.5', 'p90 = 9.2']);
    expect(toMarkerLegendItems([{ name: 'p90' }])).toEqual([
      expect.objectContaining({ name: 'p90', shape: 'tick', hidden: false }),
    ]);
  });

  it('skips null marks and keeps zero', () => {
    const m = bar({ markers: [{ name: 'p90', data: [0, null, 3, null, 1], shape: 'diamond' }] });
    expect(m.markers.map((x) => x.categoryIndex)).toEqual([0, 2, 4]);
    expect(m.markers[0].value).toBe(0);
    expect(m.markers[0].d).toMatch(/^M.*Z$/);
  });
});
