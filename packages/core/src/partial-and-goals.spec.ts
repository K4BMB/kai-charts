import { describe, expect, it } from 'vitest';
import { barTooltip, categoryTooltip, edgeTooltipPlacement, resolveSeries } from './bar-chart.js';
import { computeBarLayout } from './bar-layout.js';
import { createValueFormatter } from './format.js';
import { computeLineLayout, linePath, lineSegments } from './line-layout.js';
import {
  PARTIAL_PATTERN,
  partialCategories,
  partialLegendItem,
  partialTooltipRow,
  resolvePartialFrom,
} from './partial.js';
import { buildProgressRows } from './progress.js';
import { buildRankingRows } from './ranking.js';

const format = createValueFormatter('es-VE');
const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const REGISTERED = [120, 180, 175, 190, 760, 1120, 1210, 930];
const LABEL = 'Parcial · corte 14:00';

const bars = (extra: Partial<Parameters<typeof computeBarLayout>[0]> = {}) =>
  computeBarLayout({
    width: 600,
    height: 280,
    horizontal: false,
    stacked: false,
    showValues: false,
    barRadius: 4,
    categories: DAYS,
    series: resolveSeries([{ name: 'Registrados', data: REGISTERED }]),
    format,
    ...extra,
  });

const lines = (extra: Partial<Parameters<typeof computeLineLayout>[0]> = {}) =>
  computeLineLayout({
    width: 600,
    height: 280,
    categories: DAYS,
    series: resolveSeries([{ name: 'Registrados', data: REGISTERED }]),
    format,
    ...extra,
  });

describe('partial period (partialFrom)', () => {
  it('hatches only the bar of the partial day and says so in its aria label and tooltip', () => {
    const l = bars({ partialFrom: 7, partialLabel: LABEL });
    expect(l.bars.map((b) => b.partial)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(l.bars[7].ariaLabel).toBe(`14 dic: 930 (${LABEL})`);
    expect(l.partialPattern).toBe(PARTIAL_PATTERN);
    const series = resolveSeries([{ name: 'Registrados', data: REGISTERED }]);
    const tip = barTooltip(l, series, l.bars[7], format);
    expect(tip.rows.at(-1)).toEqual({ name: 'Estado', value: LABEL });
    expect(barTooltip(l, series, l.bars[6], format).rows.some((r) => r.name === 'Estado')).toBe(
      false,
    );
  });

  it('hatches every segment of a partial category in stacked bars', () => {
    const l = bars({
      stacked: true,
      series: resolveSeries([
        { name: 'Presencial', data: [60, 90, 85, 95, 400, 600, 650, 500] },
        { name: 'En línea', data: [60, 90, 90, 95, 360, 520, 560, 430] },
      ]),
      partialFrom: 7,
    });
    expect(l.bars.filter((b) => b.partial).map((b) => b.categoryIndex)).toEqual([7, 7]);
  });

  it('changes no value, axis or geometry: only the flags', () => {
    const plain = bars();
    const partial = bars({ partialFrom: 7 });
    expect(partial.bars.map((b) => b.d)).toEqual(plain.bars.map((b) => b.d));
    expect(partial.valueTicks).toEqual(plain.valueTicks);
    expect(JSON.stringify(bars({ partialFrom: null }))).toBe(JSON.stringify(plain));
    expect(plain.partialPattern).toBeNull();
    expect(plain.bars.every((b) => !b.partial)).toBe(true);
  });

  it('ignores an index past the end and reads a negative one as 0', () => {
    expect(resolvePartialFrom(8, 8)).toBeNull();
    expect(resolvePartialFrom(Number.NaN, 8)).toBeNull();
    expect(resolvePartialFrom(undefined, 8)).toBeNull();
    expect(resolvePartialFrom(-2, 8)).toBe(0);
    expect(resolvePartialFrom(6.7, 8)).toBe(6);
    expect(bars({ partialFrom: 8 }).partialPattern).toBeNull();
  });

  it('dashes the stretch 13 dic → 14 dic and makes the last point hollow', () => {
    const l = lines({ partialFrom: 7, partialLabel: LABEL });
    const [s] = l.series;
    expect(s.points.map((p) => p.partial)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
    const p6 = s.points[6];
    const p7 = s.points[7];
    expect(s.d.endsWith(`${p6.x} ${p6.y}`)).toBe(true);
    expect(s.partialD).toBe(`M${p6.x} ${p6.y}L${p7.x} ${p7.y}`);
    expect(p7.ariaLabel).toBe(`14 dic: 930 (${LABEL})`);
    expect(l.partialLabel).toBe(LABEL);
  });

  it('cuts a smooth curve without changing it', () => {
    const l = lines({ partialFrom: 6, curve: 'smooth' });
    const [s] = l.series;
    const full = lineSegments(s.points, 'smooth');
    expect(s.d).toBe(`M${s.points[0].x} ${s.points[0].y}` + full.slice(0, 5).join(''));
    expect(s.partialD).toBe(`M${s.points[5].x} ${s.points[5].y}` + full.slice(5).join(''));
  });

  it('without partialFrom the line is exactly the 0.12 path', () => {
    const l = lines({ partialFrom: null });
    expect(l.series[0].d).toBe(linePath(l.series[0].points, 'linear'));
    expect(l.series[0].partialD).toBeNull();
    expect(JSON.stringify(l)).toBe(JSON.stringify(lines()));
  });

  it('a partial point after a gap starts its own dashed stretch', () => {
    const l = lines({
      series: resolveSeries([
        { name: 'Registrados', data: [...REGISTERED.slice(0, 6), null, 930] },
      ]),
      partialFrom: 7,
    });
    const last = l.series[0].points.at(-1)!;
    expect(l.series[0].partialD).toBe(`M${last.x} ${last.y}`);
    expect(last.partial).toBe(true);
  });

  it('the tooltip of the last (partial) bar opens to the left, the first to the right', () => {
    const l = bars({ partialFrom: 7 });
    const series = resolveSeries([{ name: 'Registrados', data: REGISTERED }]);
    const last = barTooltip(l, series, l.bars[7], format);
    expect(last.placement).toBe('left');
    expect(last.x).toBe(l.bars[7].x);
    const first = barTooltip(l, series, l.bars[0], format);
    expect(first.placement).toBe('right');
    expect(first.x).toBe(l.bars[0].x + l.bars[0].w);
    const middle = barTooltip(l, series, l.bars[4], format);
    expect(middle.placement).toBe('top');
    expect(middle.x).toBe(l.bars[4].x + l.bars[4].w / 2);
  });

  it('edge placement for line points: sideways in the outer 20 %, top otherwise', () => {
    expect(edgeTooltipPlacement(590, 600)).toBe('left');
    expect(edgeTooltipPlacement(10, 600)).toBe('right');
    expect(edgeTooltipPlacement(300, 600)).toBe('top');
    expect(edgeTooltipPlacement(300, 0)).toBe('top');
    const series = resolveSeries([{ name: 'Registrados', data: REGISTERED }]);
    expect(categoryTooltip(series, 7, 0, '14 dic', 590, 40, format, 600).placement).toBe('left');
    expect(categoryTooltip(series, 7, 0, '14 dic', 590, 40, format).placement).toBe('top');
  });

  it('legend, tooltip and table helpers', () => {
    expect(partialLegendItem(LABEL, 'hatch')).toEqual({
      name: LABEL,
      color: 'currentColor',
      shape: 'hatch',
      info: true,
    });
    expect(partialTooltipRow(LABEL)).toEqual({ name: 'Estado', value: LABEL });
    expect(partialCategories(DAYS, 7, LABEL).at(-1)).toBe(`14 dic (${LABEL})`);
    expect(partialCategories(DAYS, 7).slice(5)).toEqual(['12 dic', '13 dic', '14 dic (Parcial)']);
    expect(partialCategories(DAYS, null)).toEqual(DAYS);
  });
});

describe('goal per item (target, projected)', () => {
  const one = createValueFormatter('es-VE', { maximumFractionDigits: 1 });
  const ranking = [
    { label: 'Jornada A', value: 38.4, target: 38 },
    { label: 'Jornada B', value: 33.2, target: 38 },
    { label: 'Jornada C', value: 27.2, target: 38 },
  ];

  it('ranking: marks the goal of each row and reads it in the aria label', () => {
    const rows = buildRankingRows(ranking, one);
    expect(rows.map((r) => r.percent)).toEqual([100, 86.46, 70.83]);
    expect(rows.map((r) => r.targetPercent)).toEqual([98.96, 98.96, 98.96]);
    expect(rows[0].percent).toBeGreaterThan(rows[0].targetPercent!);
    expect(rows[2].percent).toBeLessThan(rows[2].targetPercent!);
    expect(rows[2].ariaLabel).toBe('3. Jornada C: 27,2; meta 38');
    expect(rows[2].targetText).toBe('Meta = 38');
    expect(buildRankingRows(ranking, one, { targetLabel: 'Objetivo' })[0].targetText).toBe(
      'Objetivo = 38',
    );
  });

  it('ranking: a goal above every value measures the bars against it', () => {
    const rows = buildRankingRows(
      [
        { label: 'A', value: 20, target: 40 },
        { label: 'B', value: 10 },
      ],
      format,
    );
    expect(rows.map((r) => r.percent)).toEqual([50, 25]);
    expect(rows[0].targetPercent).toBe(100);
    expect('targetPercent' in rows[1]).toBe(false);
  });

  it('ranking without goals is exactly the 0.12 result', () => {
    const rows = buildRankingRows(
      ranking.map(({ label, value }) => ({ label, value })),
      one,
    );
    expect(rows.map((r) => r.percent)).toEqual([100, 86.46, 70.83]);
    expect(rows.every((r) => !('targetPercent' in r) && !('targetText' in r))).toBe(true);
    expect(rows[2].ariaLabel).toBe('3. Jornada C: 27,2');
  });

  it('progress: goal mark and projected stretch to the close', () => {
    const [row] = buildProgressRows(
      [{ label: 'Jornada A', value: 954, max: 1330, target: 1330, projected: 1326 }],
      format,
    );
    expect(row.percent).toBe(71.73);
    expect(row.targetPercent).toBe(100);
    expect(row.projectedPercent).toBe(99.7);
    expect(row.projectedWidth).toBe(27.97);
    expect(row.targetText).toBe('Meta = 1.330');
    expect(row.projectedText).toBe('Proyectado = 1.326');
    expect(row.ariaLabel).toBe('Jornada A: 954; meta 1.330; proyectado 1.326');
  });

  it('progress: ignores a projection at or below the value; a goal above max widens the row', () => {
    const [low, wide] = buildProgressRows(
      [
        { label: 'B', value: 500, max: 1000, projected: 480 },
        { label: 'C', value: 500, max: 1000, target: 1250 },
      ],
      format,
    );
    expect('projectedPercent' in low).toBe(false);
    expect(low.ariaLabel).toBe('B: 500');
    expect(wide.max).toBe(1250);
    expect(wide.percent).toBe(40);
    expect(wide.targetPercent).toBe(100);
  });

  it('progress without goals is exactly the 0.12 result', () => {
    const rows = buildProgressRows(
      [
        { label: 'Norte', value: 80, tone: 'success' },
        { label: 'Sur', value: 40 },
      ],
      format,
    );
    expect(rows.map((r) => r.percent)).toEqual([100, 50]);
    expect(rows.every((r) => !('targetPercent' in r) && !('projectedPercent' in r))).toBe(true);
  });

  it('progress: a row-level targetLabel overrides the list label in the text and the aria (§5)', () => {
    const [cut, plain, blank] = buildProgressRows(
      [
        { label: 'Inscritos', value: 954, target: 1100, targetLabel: 'Esperado al corte' },
        { label: 'Egresados', value: 40, target: 60 },
        { label: 'Vacío', value: 10, target: 20, targetLabel: '' },
      ],
      format,
      undefined,
      { targetLabel: 'Objetivo' },
    );
    expect(cut.targetText).toBe('Esperado al corte = 1.100');
    expect(cut.ariaLabel).toBe('Inscritos: 954; esperado al corte 1.100');
    expect(plain.targetText).toBe('Objetivo = 60');
    expect(plain.ariaLabel).toBe('Egresados: 40; objetivo 60');
    expect(blank.targetText).toBe('Objetivo = 20');
    expect(
      buildProgressRows([{ label: 'A', value: 1, targetLabel: 'X' }], format)[0],
    ).not.toHaveProperty('targetText');
  });
});
