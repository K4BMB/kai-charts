import { createValueFormatter } from './format.js';
import {
  computeScatterLayout,
  logTicks,
  markerPath,
  median,
  nearestScatterPoint,
  scatterTooltip,
  scatterX,
  type ScatterSeries,
} from './scatter-layout.js';

const es = createValueFormatter('es-VE');
const hours = (v: number) => `${es(v)} h`;

function sample(): ScatterSeries[] {
  const massive = Array.from({ length: 60 }, (_, i) => ({
    x: i + 1,
    y: 200 + ((i * 37) % 200),
    size: 100 + ((i * 131) % 900),
  }));
  const citizen = Array.from({ length: 60 }, (_, i) => ({
    x: i + 1,
    y: 0.2 + ((i * 7) % 18) / 10,
    size: 1 + ((i * 13) % 19),
  }));
  citizen.push({ x: 30, y: 0, size: 5 });
  return [
    { name: 'Masivo', points: massive },
    { name: 'Ciudadano', points: citizen },
  ];
}

const base = { width: 600, height: 300, xFormat: es, yFormat: hours };

describe('computeScatterLayout (R11)', () => {
  it('log y: both clouds are apart, the zero is excluded with a note, shapes assigned in order', () => {
    const l = computeScatterLayout({
      ...base,
      series: sample(),
      yScale: 'log',
      yTicks: [1, 10, 100, 1000],
      showMedian: true,
    });
    expect(l.points).toHaveLength(120);
    expect(l.excluded).toHaveLength(1);
    expect(l.excluded[0]).toMatchObject({ seriesIndex: 1, pointIndex: 60, axis: 'y' });
    expect(l.excludedNote).toBe('1 punto con valor ≤ 0 no se dibuja en escala logarítmica');
    expect(l.series.map((s) => s.shape)).toEqual(['circle', 'square']);
    expect(l.series.map((s) => s.count)).toEqual([60, 60]);
    const massiveY = l.points.filter((p) => p.seriesIndex === 0).map((p) => p.y);
    const citizenY = l.points.filter((p) => p.seriesIndex === 1).map((p) => p.y);
    // Lower values sit lower on screen (bigger y) and the clouds do not overlap.
    expect(Math.min(...citizenY)).toBeGreaterThan(Math.max(...massiveY));
    // Nothing is glued to an axis: inside the plot with a margin.
    expect(Math.min(...massiveY)).toBeGreaterThan(l.plot.y);
    expect(Math.max(...citizenY)).toBeLessThan(l.plot.y + l.plot.h);
    expect(l.yTicks.map((t) => t.label)).toEqual(['1 h', '10 h', '100 h', '1.000 h']);
    expect(l.yDomain).toEqual([0.1, 1000]);
    expect(l.medians).toHaveLength(2);
    expect(l.medians[1].text).toMatch(/^Mediana Ciudadano = /);
  });

  it('linear by default; sizes map to the radius by area within sizeRangePx', () => {
    const l = computeScatterLayout({ ...base, series: sample(), sizeRangePx: [3, 12] });
    expect(l.excluded).toHaveLength(0);
    expect(l.points).toHaveLength(121);
    const radii = l.points.map((p) => p.r);
    expect(Math.min(...radii)).toBe(3);
    expect(Math.max(...radii)).toBe(12);
    const bySize = [...l.points].sort((a, b) => (a.size ?? 0) - (b.size ?? 0));
    expect(bySize[0].r).toBeLessThanOrEqual(bySize[bySize.length - 1].r);
    expect(l.sizeLegend).toMatchObject({ min: 1, minR: 3, maxR: 12 });
    expect(l.sizeLegend!.max).toBeGreaterThan(900);
    expect(l.points[0].ariaLabel).toBe('Masivo, 1: 200 h (100 h)');
  });

  it('dates on x, fixed domains, hidden series, square/triangle/diamond paths', () => {
    const l = computeScatterLayout({
      ...base,
      xType: 'date',
      series: [
        {
          name: 'A',
          shape: 'triangle',
          points: [
            { x: '2026-11-01', y: 2 },
            { x: '2026-11-30', y: 4 },
          ],
        },
        { name: 'B', shape: 'diamond', points: [{ x: '2026-11-15', y: 3 }] },
      ],
      hiddenNames: new Set(['B']),
      yDomain: [0, 10],
    });
    expect(l.series[1].hidden).toBe(true);
    expect(l.points).toHaveLength(2);
    expect(l.points[0].d!.startsWith('M')).toBe(true);
    expect(l.points[0].xText).toBe(
      new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, 10, 1)),
      ),
    );
    expect(l.yDomain).toEqual([0, 10]);
    expect(scatterX('2026-11-01', 'date')).toBe(Date.UTC(2026, 10, 1));
    expect(markerPath('circle', 0, 0, 5)).toBeNull();
    expect(markerPath('square', 10, 10, 5)).toBe('M5.57 5.57h8.86v8.86h-8.86Z');
  });

  it('nearest point within 12 px and the count of neighbours under 4 px; tooltip rows', () => {
    const l = computeScatterLayout({
      ...base,
      series: [
        {
          name: 'A',
          points: [
            { x: 1, y: 1, size: 10 },
            { x: 1.001, y: 1.001, size: 20 },
            { x: 10, y: 10 },
          ],
        },
      ],
      xDomain: [0, 10],
      yDomain: [0, 10],
    });
    const p = l.points[0];
    const hit = nearestScatterPoint(l, p.x - 3, p.y + 3)!;
    expect(hit.point).toBe(p);
    expect(hit.others).toBe(1);
    expect(nearestScatterPoint(l, p.x + 40, p.y)).toBeNull();
    const tip = scatterTooltip(l, hit, {
      xHeader: 'Día',
      valueHeader: 'Horas',
      sizeHeader: 'Actas',
      more: (n) => `y ${n} más`,
    });
    expect(tip.title).toBe('A');
    expect(tip.rows.map((r) => [r.name, r.value])).toEqual([
      ['Día', '1'],
      ['Horas', '1 h'],
      ['Actas', '10 h'],
      ['y 1 más', ''],
    ]);
    expect(tip.placement).toBe('right');
  });

  it('helpers: median and log ticks', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(logTicks(0.2, 150)).toEqual([0.1, 1, 10, 100, 1000]);
  });

  // Under 50 ms alone (14 ms on the development laptop); the bound is loose because the whole
  // suite runs in parallel workers and the machine may be busy.
  it('5 000 points: the layout stays fast (best of five, printed)', () => {
    const points = Array.from({ length: 5000 }, (_, i) => ({
      x: i,
      y: 1 + ((i * 7919) % 1000),
      size: 1 + (i % 50),
    }));
    const series = [{ name: 'Carga', points }];
    let best = Infinity;
    for (let run = 0; run < 5; run++) {
      const t0 = performance.now();
      const l = computeScatterLayout({ ...base, series, yScale: 'log', showMedian: true });
      best = Math.min(best, performance.now() - t0);
      expect(l.points).toHaveLength(5000);
    }
    console.info(`scatter layout, 5 000 points: ${best.toFixed(1)} ms (best of 5)`);
    expect(best).toBeLessThan(250);
  });
});

describe('shapeBy (§5)', () => {
  const series: ScatterSeries[] = [
    {
      name: 'Cohorte 2024',
      points: [
        { x: 1, y: 10, shapeKey: 'regular' },
        { x: 2, y: 12, shapeKey: 'retirado' },
        { x: 3, y: 14 },
        { x: 4, y: 16, shapeKey: 'desconocido' },
      ],
    },
    { name: 'Cohorte 2025', shape: 'diamond', points: [{ x: 1, y: 20, shapeKey: 'retirado' }] },
  ];
  const shapeBy = { regular: 'circle', retirado: 'triangle' } as const;

  it('a point draws shapeBy[shapeKey], keeps the series colour, falls back to the series shape', () => {
    const l = computeScatterLayout({ ...base, series, shapeBy });
    expect(l.series.map((s) => s.shape)).toEqual(['circle', 'diamond']);
    expect(l.points.map((p) => p.shape)).toEqual([
      'circle',
      'triangle',
      'circle',
      'circle',
      'triangle',
    ]);
    expect(l.points[1].d).toBe(markerPath('triangle', l.points[1].x, l.points[1].y, l.points[1].r));
    expect(l.points[2].d).toBeNull();
    expect(l.points[4].color).toBe(l.series[1].color);
    expect(l.shapeLegend).toEqual([
      { key: 'regular', shape: 'circle' },
      { key: 'retirado', shape: 'triangle' },
    ]);
  });

  it('without shapeBy the keys are ignored and there is no shape legend', () => {
    const l = computeScatterLayout({ ...base, series });
    expect(l.points.map((p) => p.shape)).toEqual([
      'circle',
      'circle',
      'circle',
      'circle',
      'diamond',
    ]);
    expect(l.shapeLegend).toBeNull();
    expect(computeScatterLayout({ ...base, series, shapeBy: null }).shapeLegend).toBeNull();
  });
});
