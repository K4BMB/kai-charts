import { describe, expect, it } from 'vitest';
import { computeBarLayout } from './bar-layout.js';
import { computeHeatmapLayout } from './heatmap.js';
import { computeLineLayout } from './line-layout.js';
import { KC_PARTS } from './parts.js';
import { computeScatterLayout } from './scatter-layout.js';
import { LABEL_ANGLE, estimateTextWidth, fitBottomLabels } from './text.js';
import { KC_TEXTS } from './texts.js';
import { isThemePair, themeCss } from './theme.js';
import { severityColor, severityToken } from './tone.js';

// SCA (UNEFA academic dashboard) requests R1–R10, 0.27. Every default keeps the 0.26 layout:
// each `describe` compares the option against the layout without it.

const CAREERS = [
  'Ingeniería de Sistemas (Diurno)',
  'Ingeniería de Sistemas (Nocturno)',
  'Ingeniería Civil',
  'Contaduría Pública',
];

const bar = (o: Partial<Parameters<typeof computeBarLayout>[0]> = {}) =>
  computeBarLayout({
    width: 600,
    height: 240,
    horizontal: true,
    stacked: false,
    showValues: false,
    barRadius: 0,
    categories: CAREERS,
    series: [{ index: 0, name: 'Inscritos', color: 'c0', data: [320, 210, 150, 98] }],
    format: String,
    ...o,
  });

describe('R1 · horizontal bar labels: categoryLabelWidth / categoryLabelLines', () => {
  it('by default two long names cut to the same text (the problem), lines only when split', () => {
    // 4 bars in 240 px: the band is tall enough for two lines, so 0.26 already wraps; squeeze the
    // height so the band is short and the labels are cut at the fixed 35 % column.
    const l = bar({ width: 400, height: 120 });
    const [a, b] = l.categoryTicks;
    expect(a.label).toBe(b.label);
    expect(a.label.endsWith('…')).toBe(true);
    expect(a.lines).toBeUndefined();
    expect(a.title).toBe(CAREERS[0]);
  });

  it('categoryLabelWidth in px widens the column so both names read whole', () => {
    const l = bar({ width: 400, height: 120, categoryLabelWidth: 240 });
    expect(l.plot.x).toBe(240 + 6 + 2);
    const [a, b] = l.categoryTicks;
    expect(a.label).toBe(CAREERS[0]);
    expect(b.label).toBe(CAREERS[1]);
    // `'auto'` is the default column.
    expect(bar({ height: 120, categoryLabelWidth: 'auto' })).toEqual(bar({ height: 120 }));
  });

  it('categoryLabelLines: 2 splits at a word; a name that still does not fit is cut at a word', () => {
    const l = bar({ categoryLabelLines: 2 });
    const [a] = l.categoryTicks;
    expect(a.lines).toEqual(['Ingeniería de Sistemas', '(Diurno)']);
    expect(a.label).toBe(CAREERS[0]);
    // Narrow chart: the column cannot hold the words, the label is cut at a word, never mid-word.
    const narrow = bar({ categoryLabelLines: 1, width: 300 });
    const [n] = narrow.categoryTicks;
    expect(n.lines).toBeUndefined();
    expect(n.label).toMatch(/…$/);
    expect(n.label).toBe('Ingeniería de…');
    expect(n.title).toBe(CAREERS[0]);
  });

  it('categoryLabelLines: 1 never wraps even when the band is tall', () => {
    const l = bar({ categoryLabelLines: 1 });
    expect(l.categoryTicks.every((t) => t.lines === undefined)).toBe(true);
    // The 0.26 default wrapped these (tall band): unchanged without the option.
    expect(bar().categoryTicks[0].lines).toHaveLength(2);
  });
});

describe('R2 · labelRotation', () => {
  const cohorts = Array.from({ length: 17 }, (_, i) => `${2010 + i}-1`);
  const line = (o: Partial<Parameters<typeof computeLineLayout>[0]> = {}) =>
    computeLineLayout({
      width: 420,
      height: 220,
      categories: cohorts,
      series: [{ index: 0, name: 'Promedio', color: 'c0', data: cohorts.map((_, i) => 12 + i) }],
      format: String,
      ...o,
    });

  it("'auto' is today's behaviour: rotated by LABEL_ANGLE when the labels do not fit", () => {
    expect(fitBottomLabels(cohorts, 30, 12)).toEqual(
      fitBottomLabels(cohorts, 30, 12, { rotation: 'auto' }),
    );
    expect(fitBottomLabels(cohorts, 30, 12).rotate).toBe(LABEL_ANGLE);
    expect(line({ labelRotation: 'auto' })).toEqual(line());
  });

  it('0 never rotates: two lines when every label fits that way, otherwise one of every N', () => {
    // Labels that would rotate at 30 px: stay straight and thin out instead.
    const fit = fitBottomLabels(cohorts, 30, 12, { rotation: 0 });
    expect(fit.rotate).toBe(0);
    expect(fit.visible.length).toBeLessThan(cohorts.length);
    expect(fit.visible[0]).toBe(0);
    // Two-word labels in a band that holds each word: split in two straight lines.
    const periods = ['Primer período', 'Segundo período', 'Tercer período'];
    const wrapped = fitBottomLabels(periods, 70, 12, { rotation: 0 });
    expect(wrapped.rotate).toBe(0);
    expect(wrapped.lines?.[0]).toEqual(['Primer', 'período']);
    expect(wrapped.height).toBeCloseTo(12 + 1.2 * 12, 5);
    // The bar layout gives the second line its room and the ticks carry the lines.
    const l = computeBarLayout({
      width: 260,
      height: 200,
      horizontal: false,
      stacked: false,
      showValues: false,
      barRadius: 0,
      categories: periods,
      series: [{ index: 0, name: 'x', color: 'c0', data: [1, 2, 3] }],
      format: String,
      labelRotation: 0,
    });
    expect(l.categoryTicks.every((t) => t.rotate === undefined)).toBe(true);
    expect(l.categoryTicks[0].lines).toEqual(['Primer', 'período']);
    expect(l.categoryTicks[0].anchor).toBe('middle');
    const auto = computeBarLayout({
      width: 260,
      height: 200,
      horizontal: false,
      stacked: false,
      showValues: false,
      barRadius: 0,
      categories: periods,
      series: [{ index: 0, name: 'x', color: 'c0', data: [1, 2, 3] }],
      format: String,
    });
    expect(auto.categoryTicks[0].rotate).toBe(LABEL_ANGLE);
    // The two straight lines take `fontSize × 2.2` under the axis.
    expect(l.height - l.plot.y - l.plot.h).toBeCloseTo(6 + 12 * 2.2 + 10, 5);
  });

  it('35 / 45 rotate by that angle when the labels do not fit, straight when they fit', () => {
    const at45 = fitBottomLabels(cohorts, 30, 12, { rotation: 45 });
    expect(at45.rotate).toBe(-45);
    const at35 = fitBottomLabels(cohorts, 30, 12, { rotation: 35 });
    expect(at35.rotate).toBe(-35);
    // A steeper angle takes more height for the same label.
    expect(at45.height).toBeGreaterThan(at35.height);
    expect(fitBottomLabels(['a', 'b'], 60, 12, { rotation: 45 }).rotate).toBe(0);
    const l = line({ labelRotation: 45 });
    expect(l.categoryTicks[0].rotate).toBe(-45);
  });
});

describe('R3 · dark theme: KcThemePair, isThemePair, themeCss(pair)', () => {
  const pair = {
    light: { tooltipBg: '#1f2937', surface: '#fff' },
    dark: { tooltipBg: '#f9fafb', surface: '#111' },
  };

  it('isThemePair tells a pair from a theme or a preset name', () => {
    expect(isThemePair(pair)).toBe(true);
    expect(isThemePair({ light: 'soft', dark: { surface: '#000' } })).toBe(true);
    expect(isThemePair({ surface: '#fff' })).toBe(false);
    expect(isThemePair('soft')).toBe(false);
    expect(isThemePair(null)).toBe(false);
    expect(isThemePair(undefined)).toBe(false);
  });

  it('a single theme still returns the declaration list of 0.26', () => {
    expect(themeCss({ fontSize: 13, tickColor: '#999' })).toBe(
      '--kc-font-size: 13px; --kc-tick-color: #999;',
    );
  });

  it('a pair returns :root + .dark rules, a custom selector, or a prefers-color-scheme block', () => {
    expect(themeCss(pair)).toBe(
      ':root { --kc-surface: #fff; --kc-tooltip-bg: #1f2937; }\n' +
        '.dark { --kc-surface: #111; --kc-tooltip-bg: #f9fafb; }',
    );
    expect(themeCss({ ...pair, darkSelector: '[data-theme="dark"]' })).toContain(
      '\n[data-theme="dark"] { --kc-surface: #111;',
    );
    expect(themeCss({ ...pair, darkSelector: 'media' })).toBe(
      ':root { --kc-surface: #fff; --kc-tooltip-bg: #1f2937; }\n' +
        '@media (prefers-color-scheme: dark) { :root { --kc-surface: #111; --kc-tooltip-bg: #f9fafb; } }',
    );
    expect(themeCss(pair, '.app')).toMatch(/^\.app \{ --kc-surface: #fff;/);
  });
});

describe('R6 · partial band without a category axis (line chart)', () => {
  const periods = ['1-2025', '2-2025', '1-2026', '2-2026'];
  const line = (o: Partial<Parameters<typeof computeLineLayout>[0]> = {}) =>
    computeLineLayout({
      width: 400,
      height: 200,
      categories: periods,
      series: [{ index: 0, name: '% aprobados', color: 'c0', data: [70, 72, 68, 60] }],
      format: String,
      partialFrom: 3,
      ...o,
    });

  it('computes the band and its hatch whether or not the category axis is shown', () => {
    const shown = line();
    const hidden = line({ showCategoryAxis: false });
    for (const l of [shown, hidden]) {
      expect(l.partialBand).not.toBeNull();
      const band = l.partialBand!;
      // From halfway between the last complete point and the first partial one to the plot edge.
      expect(band.x).toBeCloseTo((l.categoryCenters[2] + l.categoryCenters[3]) / 2, 1);
      expect(band.x + band.w).toBeCloseTo(l.plot.x + l.plot.w, 1);
      expect(band.y).toBe(l.plot.y);
      expect(band.h).toBe(l.plot.h);
      expect(l.partialPattern).toEqual({ size: 6, stripe: 3, angle: 45 });
    }
    expect(hidden.categoryTicks).toEqual([]);
    // Partial from the first category: the whole plot.
    expect(line({ partialFrom: 0 }).partialBand!.x).toBe(line().plot.x);
    // No partial categories: nothing to draw.
    expect(line({ partialFrom: null }).partialBand).toBeNull();
    expect(line({ partialFrom: null }).partialPattern).toBeNull();
  });
});

describe('R7 · reference label vs. end labels (line chart)', () => {
  const periods = ['1-2024', '2-2024', '1-2025', '2-2025', '1-2026', '2-2026'];
  const cohort = (index: number, last: number) => ({
    index,
    name: `Cohorte ${2018 + index}`,
    color: `c${index}`,
    data: [14, 13.5, 13, 12.5, 12, last],
  });
  const line = (o: Partial<Parameters<typeof computeLineLayout>[0]> = {}) =>
    computeLineLayout({
      width: 640,
      height: 260,
      categories: periods,
      series: [cohort(0, 15), cohort(1, 10.4), cohort(2, 9.8), cohort(3, 10.1)],
      format: (v) => v.toFixed(2).replace('.', ','),
      referenceLines: [{ value: 10, label: 'Mínimo aprobatorio' }],
      ...o,
    });

  it('stays at the right end by default and when nothing overlaps', () => {
    const l = line();
    const [ref] = l.referenceLines;
    expect(ref.anchor).toBe('end');
    expect(ref.textX).toBeCloseTo(l.plot.x + l.plot.w, 1);
    expect(line({ referenceLabelAnchor: 'end' })).toEqual(l);
  });

  it('moves to the start when an end label would cover it', () => {
    const l = line({ showEndValues: true, endLabel: 'name' });
    const [ref] = l.referenceLines;
    expect(ref.anchor).toBe('start');
    expect(ref.textX).toBe(l.plot.x);
    // The end labels themselves do not move.
    expect(l.endLabels.map((e) => e.anchor)).toEqual(['start', 'start', 'start', 'start']);
    // Without the collision the reference label keeps its end.
    const far = line({
      showEndValues: true,
      endLabel: 'name',
      referenceLines: [{ value: 16, label: 'Máximo' }],
    });
    expect(far.referenceLines[0].anchor).toBe('end');
  });

  it('honours an explicit anchor per line or as the chart default', () => {
    const start = line({ referenceLabelAnchor: 'start' });
    expect(start.referenceLines[0].anchor).toBe('start');
    expect(start.referenceLines[0].textX).toBe(start.plot.x);
    // A line that asks for `end` is left alone even when it overlaps.
    const forced = line({
      showEndValues: true,
      endLabel: 'name',
      referenceLines: [{ value: 10, label: 'Mínimo aprobatorio', labelAnchor: 'end' }],
    });
    expect(forced.referenceLines[0].anchor).toBe('end');
    const perLine = line({
      referenceLines: [{ value: 10, label: 'Mínimo', labelAnchor: 'start' }],
      referenceLabelAnchor: 'end',
    });
    expect(perLine.referenceLines[0].anchor).toBe('start');
  });
});

describe('R8 · heatmap columnGroups', () => {
  const blocks = ['07:00–07:45', '07:00–08:30', '07:45–08:30', '08:30–09:15', '09:15–10:00'];
  const days = ['Lun', 'Mar'];
  const heat = (o: Partial<Parameters<typeof computeHeatmapLayout>[0]> = {}) =>
    computeHeatmapLayout({
      rows: days,
      columns: blocks,
      data: [
        [3, 1, 2, 4, 0],
        [1, 2, 0, 3, 5],
      ],
      format: String,
      ...o,
    });

  it('is null without groups and mirrors rowGroups with them', () => {
    const plain = heat();
    expect(plain.columnGroups).toBeNull();
    expect(plain.columnDividers).toEqual([]);
    expect(plain.columnGroupHeight).toBe(0);
    expect(plain.columns.every((c) => c.group === null && !c.groupStart)).toBe(true);

    const l = heat({
      columnGroups: [
        { label: '07:00', columns: 2 },
        { label: '07:45', columns: 1 },
        { label: '08:30', columns: 1 },
      ],
    });
    expect(l.columnGroups?.map((g) => [g.label, g.from, g.to, g.columns])).toEqual([
      ['07:00', 0, 1, 2],
      ['07:45', 2, 2, 1],
      ['08:30', 3, 3, 1],
    ]);
    // Geometry from the 28 px cell and 2 px gap tokens.
    expect(l.columnGroups?.map((g) => [g.x, g.width])).toEqual([
      [0, 58],
      [60, 28],
      [90, 28],
    ]);
    expect(l.columnDividers).toEqual([60, 90]);
    expect(l.columnGroupHeight).toBe(28);
    expect(l.columns.map((c) => c.group)).toEqual([0, 0, 1, 2, null]);
    expect(l.columns.map((c) => c.groupStart)).toEqual([false, false, true, true, false]);
  });

  it('clamps groups to the columns and takes a custom cell size', () => {
    const l = heat({
      columnGroups: [
        { label: 'a', columns: 4 },
        { label: 'b', columns: 4 },
        { label: 'c', columns: 2 },
      ],
      cellSize: 20,
      cellGap: 0,
    });
    expect(l.columnGroups?.map((g) => [g.label, g.from, g.to, g.x, g.width])).toEqual([
      ['a', 0, 3, 0, 80],
      ['b', 4, 4, 80, 20],
    ]);
    expect(l.columnGroupHeight).toBe(20);
  });
});

describe('R9 · scatter includeZero', () => {
  const points = Array.from({ length: 50 }, (_, i) => ({ x: i + 1, y: 10 + (i % 11) }));
  const scatter = (o: Partial<Parameters<typeof computeScatterLayout>[0]> = {}) =>
    computeScatterLayout({
      width: 600,
      height: 300,
      series: [{ name: 'Índice', points }],
      xFormat: String,
      yFormat: String,
      ...o,
    });

  it("omitted keeps today's nice domain of the data", () => {
    const l = scatter();
    expect(l.yDomain).toEqual([10, 20]);
    expect(l.xDomain).toEqual([0, 50]);
  });

  it('true forces zero into the domains, as LineChart', () => {
    const l = scatter({ includeZero: true });
    expect(l.yDomain[0]).toBe(0);
    expect(l.yDomain[1]).toBeGreaterThanOrEqual(20);
    expect(l.yTicks[0].label).toBe('0');
  });

  it('false fits the data range with one tick step of padding and nice ticks', () => {
    const l = scatter({ includeZero: false });
    expect(l.yDomain).toEqual([8, 22]);
    expect(l.yTicks.map((t) => t.label)).toEqual(['8', '10', '12', '14', '16', '18', '20', '22']);
    // Nothing is glued to the plot edges.
    const ys = l.points.map((p) => p.y);
    expect(Math.min(...ys)).toBeGreaterThan(l.plot.y);
    expect(Math.max(...ys)).toBeLessThan(l.plot.y + l.plot.h);
  });

  it('explicit domains and log axes still win', () => {
    expect(scatter({ includeZero: false, yDomain: [0, 30] }).yDomain).toEqual([0, 30]);
    expect(scatter({ includeZero: true, yDomain: [5, 30] }).yDomain).toEqual([5, 30]);
    const log = scatter({ includeZero: true, yScale: 'log' });
    expect(log.yDomain[0]).toBeGreaterThan(0);
  });
});

describe('severity tokens (cross-cutting)', () => {
  it('maps each severity to its token and a color that falls back to the tone', () => {
    expect(severityToken('critical')).toBe('--kc-critical');
    expect(severityToken('attention')).toBe('--kc-attention');
    expect(severityToken('notice')).toBe('--kc-notice');
    expect(severityColor('critical')).toBe('var(--kc-critical, var(--kc-danger, #dc2626))');
    expect(severityColor('attention')).toBe('var(--kc-attention, var(--kc-warning, #f59e0b))');
    expect(severityColor('notice')).toBe('var(--kc-notice, var(--kc-info, #0ea5e9))');
    expect(severityColor('notice', '#123')).toBe('#123');
  });
});

describe('parts and texts (cross-cutting)', () => {
  it('adds heatmap.column-group and kpi-card.empty to KC_PARTS', () => {
    expect(KC_PARTS.heatmap).toContain('column-group');
    expect(KC_PARTS['kpi-card']).toContain('empty');
  });

  it('writes no → glyph in any default text (Latin-1 text nodes)', () => {
    const arrow = '\u2192';
    for (const [key, value] of Object.entries(KC_TEXTS)) {
      const text =
        typeof value === 'function'
          ? (value as (...args: unknown[]) => string)(3, 'x', 'y')
          : String(value);
      expect(text, key).not.toContain(arrow);
    }
  });

  it('estimateTextWidth is what the end-label collision pass uses (documented)', () => {
    expect(estimateTextWidth('Cohorte 2018', 12)).toBe(12 * 12 * 0.6);
  });
});
