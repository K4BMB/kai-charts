import { describe, expect, it } from 'vitest';
import { CohortRow, cohortCsv, cohortToHeatmap } from './cohort.js';
import { computeHeatmapLayout } from './heatmap.js';
import { KC_PARTS } from './parts.js';
import { KC_TEXTS } from './texts.js';

/** Three cohorts, the newest has lived one period: a 3 × 3 triangle. */
const COHORTS: CohortRow[] = [
  { label: '2019-1', size: 120, values: [100, 82, 71] },
  { label: '2019-2', size: 90, values: [100, null] },
  { label: '2020-1', size: 0, values: [100] },
];

describe('cohortToHeatmap — percent mode (default)', () => {
  const h = cohortToHeatmap(COHORTS);

  it('rows are the cohort labels and columns default to P0…Pn of the longest row', () => {
    expect(h.rows).toEqual(['2019-1', '2019-2', '2020-1']);
    expect(h.columns).toEqual(['P0', 'P1', 'P2']);
    expect(KC_TEXTS.cohortPeriod(4)).toBe('P4');
  });

  it('passes percentages through and keeps a missing value inside the triangle as null', () => {
    expect(h.data).toEqual([
      [100, 82, 71],
      [100, null, null],
      [100, null, null],
    ]);
  });

  it('flags the cells past the last known period as structural, not the missing one', () => {
    expect(h.structural).toEqual([
      [false, false, false],
      [false, false, true],
      [false, true, true],
    ]);
  });

  it('counts carry the cohort size per known cell and subtitles say «n = size»', () => {
    expect(h.counts).toEqual([
      [120, 120, 120],
      [90, 90, null],
      [0, null, null],
    ]);
    expect(h.rowSubtitles).toEqual(['n = 120', 'n = 90', 'n = 0']);
  });

  it('uses the given column labels and pads/cuts the periods to them', () => {
    const labels = cohortToHeatmap(COHORTS, { columnLabels: ['Ingreso', '+1', '+2', '+3'] });
    expect(labels.columns).toEqual(['Ingreso', '+1', '+2', '+3']);
    expect(labels.structural[0]).toEqual([false, false, false, true]);
    expect(labels.data[0]).toEqual([100, 82, 71, null]);
    const cut = cohortToHeatmap(COHORTS, { columnLabels: ['A', 'B'] });
    expect(cut.columns).toEqual(['A', 'B']);
    expect(cut.data[0]).toEqual([100, 82]);
  });

  it('empty input gives empty arrays', () => {
    expect(cohortToHeatmap([])).toEqual({
      rows: [],
      columns: [],
      data: [],
      counts: [],
      rowSubtitles: [],
      structural: [],
    });
  });
});

describe('cohortToHeatmap — count mode', () => {
  it('converts counts to percentages of the cohort size', () => {
    const h = cohortToHeatmap(
      [
        { label: 'A', size: 200, values: [200, 150, 51] },
        { label: 'B', size: 80, values: [80, 20] },
      ],
      { mode: 'count' },
    );
    expect(h.data[0]).toEqual([100, 75, 25.5]);
    expect(h.data[1]).toEqual([100, 25, null]);
    expect(h.structural[1]).toEqual([false, false, true]);
  });

  it('a cohort of size 0 has no percentage (null) but keeps its structural flags', () => {
    const h = cohortToHeatmap([{ label: 'Z', size: 0, values: [0, 0] }], { mode: 'count' });
    expect(h.data[0]).toEqual([null, null]);
    expect(h.structural[0]).toEqual([false, false]);
  });

  it('custom texts for the subtitle and the period label', () => {
    const h = cohortToHeatmap(COHORTS.slice(0, 1), {
      texts: { cohortSize: (n) => `${n} alumnos`, cohortPeriod: (i) => `T${i + 1}` },
    });
    expect(h.rowSubtitles).toEqual(['120 alumnos']);
    expect(h.columns).toEqual(['T1', 'T2', 'T3']);
  });
});

describe('cohortCsv', () => {
  it('one line per cohort with the values as given and empty structural cells', () => {
    expect(cohortCsv(COHORTS)).toBe(
      'cohort,size,P0,P1,P2\r\n2019-1,120,100,82,71\r\n2019-2,90,100,,\r\n2020-1,0,100,,\r\n',
    );
  });

  it('quotes labels with commas and uses the custom column labels', () => {
    const csv = cohortCsv([{ label: 'Ing, 2021', size: 10, values: [10, 7] }], {
      columnLabels: ['Ingreso', 'Periodo 1'],
      mode: 'count',
    });
    expect(csv).toBe('cohort,size,Ingreso,Periodo 1\r\n"Ing, 2021",10,10,7\r\n');
  });
});

describe('cohortToHeatmap + computeHeatmapLayout(preset: cohort)', () => {
  const h = cohortToHeatmap(COHORTS);
  const layout = computeHeatmapLayout({ ...h, preset: 'cohort' });

  it('draws the triangle: structural cells have no fill, no text and no tooltip', () => {
    const cell = layout.rows[1].cells[2];
    expect(cell.structural).toBe(true);
    expect(cell.fill).toBeNull();
    expect(cell.text).toBe('');
    expect(cell.valueText).toBe('—');
    expect(cell.tooltipRows).toEqual([]);
    expect(cell.count).toBeNull();
    expect(layout.rows[0].cells[2].structural).toBe(false);
    expect(layout.rows[0].cells[2].text).toBe('71 %');
  });

  it('the subtitle rides on the row view and the part exists in KC_PARTS', () => {
    expect(layout.rows.map((r) => r.subtitle)).toEqual(['n = 120', 'n = 90', 'n = 0']);
    expect(KC_PARTS.heatmap).toContain('row-subtitle');
  });
});
