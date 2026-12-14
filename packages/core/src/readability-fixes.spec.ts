import { describe, expect, it } from 'vitest';
import { resolveSeries } from './bar-chart.js';
import { buildDataTableModel, dataTableCsv } from './data-table.js';
import { createValueFormatter, withoutNegativeZero } from './format.js';
import { computeLineLayout, spreadPositions, type EndLabelMode } from './line-layout.js';
import { estimateTextWidth, fitBottomLabels } from './text.js';
import { buildMapModel, mapEmptyLegendText } from './venezuela-map.js';
import {
  WATERFALL_COLORS,
  computeWaterfallLayout,
  waterfallTooltipRows,
} from './waterfall-layout.js';

const format = createValueFormatter('es-VE');
const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];

function lineWithEnds(
  ends: number[],
  height: number,
  endLabel?: EndLabelMode,
  width = 600,
): ReturnType<typeof computeLineLayout> {
  const series = resolveSeries(
    ends.map((end, i) => ({
      name: `Serie ${i + 1}`,
      data: [400, 700, 1400, 900, 1100, 1000, 980, end],
    })),
  );
  return computeLineLayout({
    width,
    height,
    categories: DAYS,
    series,
    format,
    showEndValues: true,
    endLabel,
  });
}

/** Text boxes of the end labels (start anchor, centred vertically). */
function boxes(layout: ReturnType<typeof computeLineLayout>, fontSize = 12) {
  return layout.endLabels.map((l) => ({
    x0: l.x,
    x1: l.x + estimateTextWidth(l.text, fontSize),
    y0: l.y - fontSize / 2,
    y1: l.y + fontSize / 2,
  }));
}

function crosses(a: ReturnType<typeof boxes>[number], b: ReturnType<typeof boxes>[number]) {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

describe('end labels that never overlap (showEndValues)', () => {
  it('spreads close end values apart, keeping their order and staying in the plot', () => {
    const layout = lineWithEnds([963, 926, 811], 300);
    const b = boxes(layout);
    expect(layout.endLabels.map((l) => l.text)).toEqual(['963', '926', '811']);
    for (let i = 0; i < b.length; i++) {
      for (let j = i + 1; j < b.length; j++) expect(crosses(b[i], b[j])).toBe(false);
    }
    const ys = layout.endLabels.map((l) => l.y);
    expect(ys[0]).toBeLessThan(ys[1]);
    expect(ys[1]).toBeLessThan(ys[2]);
    for (const y of ys) {
      expect(y).toBeGreaterThanOrEqual(layout.plot.y);
      expect(y).toBeLessThanOrEqual(layout.plot.y + layout.plot.h);
    }
  });

  it('draws a guide only for the labels moved more than 4 px from their point', () => {
    const layout = lineWithEnds([963, 955, 948, 300], 300);
    const lastY = new Map(layout.series.map((s) => [s.seriesIndex, s.points.at(-1)!.y]));
    for (const label of layout.endLabels) {
      const index = Number(label.key.slice(1));
      const moved = Math.abs(label.y - lastY.get(index)!) > 4;
      expect(layout.endGuides.some((g) => g.key === `eg${index}`)).toBe(moved);
    }
    expect(layout.endGuides.length).toBeGreaterThan(0);
    expect(layout.endGuides.some((g) => g.key === 'eg3')).toBe(false);
  });

  it('leaves a single label where it was, without guides', () => {
    const layout = lineWithEnds([963], 300);
    expect(layout.endLabels[0].y).toBe(layout.series[0].points.at(-1)!.y);
    expect(layout.endGuides).toEqual([]);
  });

  it('with 8 close series in 200 px draws them all without overlaps', () => {
    const ends = [990, 985, 980, 975, 970, 965, 960, 955];
    const layout = lineWithEnds(ends, 200);
    const b = boxes(layout);
    expect(b).toHaveLength(8);
    for (let i = 0; i < b.length; i++) {
      for (let j = i + 1; j < b.length; j++) expect(crosses(b[i], b[j])).toBe(false);
    }
  });

  it('leaves out the lowest values when not every label fits (8 series in 120 px)', () => {
    const ends = [990, 985, 980, 975, 970, 965, 960, 955];
    const layout = lineWithEnds(ends, 120);
    const b = boxes(layout);
    for (let i = 0; i < b.length; i++) {
      for (let j = i + 1; j < b.length; j++) expect(crosses(b[i], b[j])).toBe(false);
    }
    const capacity = Math.floor(layout.plot.h / 14) + 1;
    expect(layout.endLabels.length).toBe(capacity);
    expect(layout.endLabels.length).toBeLessThan(8);
    const shown = layout.endLabels.map((l) => Number(l.text));
    expect(shown).toEqual(ends.slice(0, capacity));
  });

  it('endLabel writes the value, the series name or both, and widens the right margin', () => {
    const value = lineWithEnds([963, 500], 300);
    const name = lineWithEnds([963, 500], 300, 'name');
    const both = lineWithEnds([963, 500], 300, 'both');
    expect(value.endLabels.map((l) => l.text)).toEqual(['963', '500']);
    expect(name.endLabels.map((l) => l.text)).toEqual(['Serie 1', 'Serie 2']);
    expect(both.endLabels.map((l) => l.text)).toEqual(['Serie 1 · 963', 'Serie 2 · 500']);
    expect(both.plot.w).toBeLessThan(value.plot.w);
  });

  it('spreadPositions keeps the order, the gap and the bounds', () => {
    expect(spreadPositions([50, 52, 54], 14, 0, 200)).toEqual([38, 52, 66]);
    expect(spreadPositions([5, 6], 14, 0, 100)).toEqual([0, 14]);
    expect(spreadPositions([95, 99], 14, 0, 100)).toEqual([86, 100]);
    expect(spreadPositions([10, 80], 14, 0, 100)).toEqual([10, 80]);
  });
});

describe('never «-0»', () => {
  it('formats -0 and negatives rounded to zero as 0', () => {
    expect(format(-0)).toBe('0');
    expect(format(-0.001)).toBe('0');
    expect(format(-12)).toBe('-12');
    expect(createValueFormatter('es-VE', { style: 'percent' })(-0)).toBe('0%');
    expect(withoutNegativeZero('-0,00', -0.001)).toBe('0,00');
    expect(withoutNegativeZero('-10', -10)).toBe('-10');
  });

  it('data table cells, totals and CSV never print -0', () => {
    const model = buildDataTableModel(
      [
        { key: 'name', header: 'Paso' },
        { key: 'n', header: 'Cantidad', type: 'number', total: true },
        { key: 'm', header: 'Monto', type: 'money', currency: 'USD', total: true },
        { key: 'p', header: '%', type: 'percent' },
      ],
      [
        { name: 'Faltan', n: -0, m: -0, p: -0 },
        { name: 'Redondeo', n: -0.2, m: -0.001, p: -0.001 },
      ],
      { locale: 'es-VE' },
    );
    const texts = [...model.rows.flatMap((r) => r.cells), ...(model.totals ?? [])].map(
      (c) => c.text,
    );
    expect(texts.join(' ')).not.toMatch(/[-\u2212]0(?![\d,.]*[1-9])/);
    expect(model.rows[0].cells[1].negative).toBe(false);
    const csv = dataTableCsv(
      [
        { key: 'name', header: 'Paso' },
        { key: 'n', header: 'Cantidad', type: 'number' },
      ],
      [{ name: 'Faltan', n: -0 }],
      null,
      'es-VE',
    );
    expect(csv).not.toContain('-0');
  });
});

describe('waterfall: zero step and step names', () => {
  const categories = [
    'Registrados en la estación',
    'Aún en su cola',
    'Faltan según su cierre',
    'En revisión en la sede',
    'Incorporados',
  ];
  const data = [4672, -156, -0, -18, 4498];

  it('draws a step of -0 as a neutral zero line labelled 0', () => {
    const l = computeWaterfallLayout({
      width: 540,
      height: 280,
      categories,
      data,
      totalIndexes: [0, 4],
      format,
    });
    const zero = l.steps[2];
    expect(zero.kind).toBe('zero');
    expect(zero.color).toBe(WATERFALL_COLORS.total);
    expect(zero.h).toBe(2);
    expect(zero.valueText).toBe('0');
    const texts = [
      ...l.steps.flatMap((s) => [s.valueText, s.cumulativeText, s.ariaLabel]),
      ...l.valueLabels.map((v) => v.text),
      ...l.valueTicks.map((t) => t.label),
      ...l.steps.flatMap((s) => waterfallTooltipRows(s).map((r) => r.value)),
    ].join(' | ');
    expect(texts).not.toMatch(/-0\b/);
    expect(l.steps.map((s) => s.kind)).toEqual(['total', 'down', 'zero', 'down', 'total']);
  });

  it('at 540 px writes every step name complete in two lines, without rotating', () => {
    const l = computeWaterfallLayout({
      width: 540,
      height: 280,
      categories,
      data,
      totalIndexes: [0, 4],
      format,
    });
    expect(l.categoryTicks).toHaveLength(5);
    for (const [i, t] of l.categoryTicks.entries()) {
      expect(t.rotate ?? 0).toBe(0);
      expect((t.lines ?? [t.label]).join(' ')).toBe(categories[i]);
      expect((t.lines ?? [t.label]).length).toBeLessThanOrEqual(2);
      expect(t.title).toBe(categories[i]);
    }
    expect(l.categoryTicks[0].lines).toHaveLength(2);
  });

  it('at 390 px rotates the names in up to two lines without cutting a word', () => {
    const l = computeWaterfallLayout({
      width: 390,
      height: 280,
      categories,
      data,
      totalIndexes: [0, 4],
      format,
    });
    for (const [i, t] of l.categoryTicks.entries()) {
      expect(t.rotate).toBe(-35);
      expect((t.lines ?? [t.label]).join(' ')).toBe(categories[i]);
      expect(t.label).not.toContain('…');
    }
  });

  it('with no room for two rotated lines cuts at a word boundary, never inside a word', () => {
    const l = computeWaterfallLayout({
      width: 290,
      height: 280,
      categories,
      data,
      totalIndexes: [0, 4],
      format,
    });
    for (const [i, t] of l.categoryTicks.entries()) {
      expect(t.rotate).toBe(-35);
      const shown = t.label.replace(/…$/, '');
      expect(categories[i].startsWith(shown)).toBe(true);
      expect(shown === categories[i] || categories[i][shown.length] === ' ').toBe(true);
    }
  });

  it('short names stay in one line, exactly as before', () => {
    const l = computeWaterfallLayout({
      width: 540,
      height: 280,
      categories: ['Ingresos', 'Costos', 'Total'],
      data: [100, -40, 60],
      format,
    });
    expect(l.categoryTicks.every((t) => !t.lines && !t.rotate)).toBe(true);
    expect(fitBottomLabels(['Ingresos'], 200, 12, { wrap: true }).lines).toBeUndefined();
  });
});

describe('map: the consumer datum on click and the grey-swatch legend', () => {
  const data = [
    { id: 'EDO. ZULIA', value: 954 },
    { id: 'EDO. MIRANDA', value: 812 },
    { id: 'EDO. LARA', value: 640 },
    { id: 'EDO. CARABOBO', value: 590 },
    { id: 'EDO. TACHIRA', value: 410 },
    { id: 'EDO. BOLIVAR', value: 380 },
    { id: 'EDO. ANZOATEGUI', value: 300 },
  ];

  it('keeps the original datum on each region with data', () => {
    const model = buildMapModel(data, [], format);
    const zulia = model.regions.find((r) => r.id === 'VE-V')!;
    expect(zulia.datum).toBe(data[0]);
    expect(zulia.datum?.id).toBe('EDO. ZULIA');
    expect(zulia.datum?.value).toBe(954);
    expect(model.regions.find((r) => r.id === 'VE-O')!.datum).toBeUndefined();
  });

  it('counts the grey regions: «Sin datos: 19 de 26»', () => {
    const model = buildMapModel(data, [], format);
    expect(model.filled).toBe(7);
    expect(model.empty).toBe(19);
    expect(mapEmptyLegendText(model)).toBe('Sin datos: 19 de 26');
    expect(mapEmptyLegendText(model, 'Sin datos', (e, t) => `${t - e} con datos`)).toBe(
      '7 con datos',
    );
    const full = buildMapModel(
      model.regions.map((r) => ({ id: r.id, value: 1 })),
      [],
      format,
    );
    expect(full.empty).toBe(0);
  });
});
