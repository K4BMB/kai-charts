import { describe, expect, it } from 'vitest';
import { applyTooltipRows } from './bar-chart.js';
import { createValueFormatter } from './format.js';
import { computeWaterfallLayout, waterfallTooltip } from './waterfall-layout.js';

const format = createValueFormatter('es-VE');
// Twelve steps of a registration process with long names, then the total (minutes).
const STEPS = [
  'Recepción y verificación de los recaudos',
  'Captura de los datos del recién nacido',
  'Datos de la madre y del padre',
  'Comparecencia y declaración de los testigos',
  'Toma de huellas y fotografía',
  'Revisión de la transcripción',
  'Firma del registrador y de los comparecientes',
  'Impresión del acta en el libro',
  'Digitalización del documento',
  'Validación de calidad',
  'Envío a la oficina central',
  'Entrega de la copia certificada',
  'Tiempo total del trámite',
];
const MINUTES = [4, 6, 5, 7, 3, 4, 2, 3, 2, 3, 1, 2, 42];
const base = {
  width: 520,
  height: STEPS.length * 32 + 40,
  categories: STEPS,
  data: MINUTES,
  totalIndexes: [12],
  format,
};

describe('horizontal waterfall (C16)', () => {
  const layout = computeWaterfallLayout({ ...base, orientation: 'horizontal' });

  it('keeps every step name whole at 520 px: no rotation, nothing cut', () => {
    expect(layout.horizontal).toBe(true);
    expect(layout.categoryTicks).toHaveLength(STEPS.length);
    for (const [i, tick] of layout.categoryTicks.entries()) {
      expect(tick.rotate).toBeUndefined();
      expect(tick.anchor).toBe('end');
      expect(tick.label).toBe(STEPS[i]);
      expect(tick.label).not.toContain('…');
      expect(tick.x).toBeLessThan(layout.plot.x);
    }
    expect(layout.categoryTicks.filter((t) => t.lines).length).toBeGreaterThan(0);
  });

  it('draws one row per step, values at the right end of each bar', () => {
    const steps = layout.steps;
    for (let i = 1; i < steps.length; i++) expect(steps[i].y).toBeGreaterThan(steps[i - 1].y);
    for (const label of layout.valueLabels) {
      const step = steps.find((s) => s.key === label.key)!;
      expect(label.anchor).toBe('start');
      expect(label.x).toBeCloseTo(step.x + step.w + 4, 2);
      expect(label.x).toBeLessThanOrEqual(layout.width);
    }
    const total = steps[12];
    expect(total.kind).toBe('total');
    expect(total.x).toBeCloseTo(layout.plot.x, 2);
  });

  it('connects consecutive rows with vertical lines at the running total; the zero axis is vertical', () => {
    for (const c of layout.connectors) expect(c.x1).toBe(c.x2);
    const [first] = layout.connectors;
    expect(first.y1).toBeCloseTo(layout.steps[0].y + layout.steps[0].h, 2);
    expect(first.y2).toBe(layout.steps[1].y);
    expect(layout.axisLine.x1).toBe(layout.axisLine.x2);
    expect(layout.valueTicks.every((t) => t.anchor === 'middle')).toBe(true);
    expect(layout.gridLines.every((g) => g.x1 === g.x2)).toBe(true);
  });

  it('labels a step without data at the running level and anchors tooltips at the bar end', () => {
    const data = [...MINUTES];
    data[3] = null as unknown as number;
    const withGap = computeWaterfallLayout({ ...base, data, orientation: 'horizontal' });
    const missing = withGap.steps[3];
    expect(missing.kind).toBe('missing');
    const label = withGap.missingLabels[0];
    expect(label.anchor).toBe('start');
    expect(label.x).toBeCloseTo(missing.x + 4, 2);
    const tip = waterfallTooltip(withGap, withGap.steps[1], 'Minutos', 'Acumulado');
    expect(tip.x).toBeCloseTo(withGap.steps[1].x + withGap.steps[1].w, 2);
    expect(tip.y).toBeCloseTo(withGap.steps[1].y + withGap.steps[1].h / 2, 2);
    expect(tip.placement).toBe('right');
    expect(tip.index).toBe(1);
    expect(waterfallTooltip(withGap, missing).y).toBe(label.y);
  });

  it('leaves the vertical layout as it was', () => {
    const before = computeWaterfallLayout(base);
    expect('horizontal' in before).toBe(false);
    expect(JSON.stringify(computeWaterfallLayout({ ...base, orientation: 'vertical' }))).toBe(
      JSON.stringify(before),
    );
    const tip = waterfallTooltip(before, before.steps[2]);
    expect(tip.placement).toBe('top');
    expect(tip.x).toBeCloseTo(before.steps[2].x + before.steps[2].w / 2, 2);
    expect(tip.y).toBe(before.steps[2].y);
  });

  it('passes the step index to tooltipRows (C17)', () => {
    const tip = waterfallTooltip(layout, layout.steps[5]);
    const seen: (number | undefined)[] = [];
    applyTooltipRows(tip, ({ rows, index }) => {
      seen.push(index);
      return rows;
    });
    expect(seen).toEqual([5]);
  });
});
