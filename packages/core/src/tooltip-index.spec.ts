import { describe, expect, it } from 'vitest';
import {
  applyTooltipRows,
  barTooltip,
  categoryTooltip,
  resolveSeries,
  sharedCategoryTooltip,
  type TooltipRowsContext,
} from './bar-chart.js';
import { computeBarLayout } from './bar-layout.js';
import { createValueFormatter } from './format.js';
import { computeScatterLayout, nearestScatterPoint, scatterTooltip } from './scatter-layout.js';

const format = createValueFormatter('es-VE');
// Two weeks of weekdays: the same title appears twice.
const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'lun', 'mar', 'mié', 'jue', 'vie'];
const series = resolveSeries([
  { name: 'Creados', data: [112, 128, 121, 135, 98, 117, 131, 126, 140, 104] },
  { name: 'Cerrados', data: [100, 120, 118, 130, 90, 110, 125, 120, 133, 99] },
]);

describe('tooltipRows receives the index (C17)', () => {
  it('passes TooltipState.index through applyTooltipRows', () => {
    const contexts: TooltipRowsContext[] = [];
    const state = categoryTooltip(series, 5, 0, DAYS[5], 10, 10, format);
    const out = applyTooltipRows(state, (context) => {
      contexts.push(context);
      return [...context.rows, { name: 'Fecha', value: `día ${context.index}` }];
    });
    expect(contexts[0].index).toBe(5);
    expect(contexts[0].title).toBe('lun');
    expect(out.rows.at(-1)).toEqual({ name: 'Fecha', value: 'día 5' });
    expect(applyTooltipRows(state, undefined)).toBe(state);
  });

  it('tells apart two categories with the same title (lines, shared and bars)', () => {
    expect(categoryTooltip(series, 0, 0, 'lun', 0, 0, format).index).toBe(0);
    expect(categoryTooltip(series, 5, 0, 'lun', 0, 0, format).index).toBe(5);
    expect(sharedCategoryTooltip(series, 6, 'mar', 0, 0, format).index).toBe(6);
    const layout = computeBarLayout({
      width: 600,
      height: 300,
      horizontal: false,
      stacked: false,
      showValues: false,
      barRadius: 0,
      categories: DAYS,
      series,
      format,
    });
    const secondMonday = layout.bars.find((b) => b.categoryIndex === 5 && b.seriesIndex === 1)!;
    expect(barTooltip(layout, series, secondMonday, format).index).toBe(5);
    const horizontal = computeBarLayout({
      width: 600,
      height: 400,
      horizontal: true,
      stacked: false,
      showValues: false,
      barRadius: 0,
      categories: DAYS,
      series,
      format,
    });
    expect(barTooltip(horizontal, series, horizontal.bars[3], format).index).toBe(
      horizontal.bars[3].categoryIndex,
    );
  });

  it('gives the point index in its series for the scatter', () => {
    const layout = computeScatterLayout({
      width: 600,
      height: 300,
      xFormat: format,
      yFormat: format,
      series: [
        {
          name: 'Procesos',
          points: [
            { x: 1, y: 10 },
            { x: 2, y: 40 },
            { x: 3, y: 25 },
          ],
        },
      ],
    });
    const third = layout.points.find((p) => p.pointIndex === 2)!;
    const hit = nearestScatterPoint(layout, third.x, third.y)!;
    const tip = scatterTooltip(layout, hit, {
      xHeader: 'X',
      valueHeader: 'Valor',
      sizeHeader: 'Tamaño',
      more: (n) => `y ${n} más`,
    });
    expect(tip.index).toBe(2);
  });
});
