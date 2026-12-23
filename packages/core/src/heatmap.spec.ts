import { computeHeatmapLayout, moveHeatmapFocus } from './heatmap.js';

const days = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const stations = [
  'Estación 1',
  'Estación 2',
  'Estación 3',
  'Estación 4',
  'Estación 5',
  'Estación 6',
];
// 0 cuadra · 1 descuadre · 2 sin cierre · 3 sin actividad
const data = stations.map((_, r) =>
  days.map((_, c) => {
    if (r >= 4 && c < 3) return 3;
    if (r === 3 && c === 1) return 1;
    if (r === 5 && c === 5) return 2;
    return 0;
  }),
);
const categories = [
  { value: 0, label: 'Cuadra', tone: 'success' as const },
  { value: 1, label: 'Descuadre', tone: 'danger' as const, symbol: '!' },
  { value: 2, label: 'Sin cierre', tone: 'warning' as const },
  { value: 3, label: 'Sin actividad', tone: 'neutral' as const },
];
const details = data.map((row) => row.map(() => null as string | null));
details[3][1] = 'Faltan 7 trámites';
const format = (v: number) => `${v}`;

describe('computeHeatmapLayout — categorical (C10)', () => {
  const l = computeHeatmapLayout({
    rows: stations,
    columns: days,
    data,
    categories,
    details,
    rowGroups: [
      { label: 'Jornada Norte', rows: 4 },
      { label: 'Jornada Sur', rows: 2 },
    ],
    today: 7,
    partialFrom: 7,
    rowTotals: true,
    columnTotals: true,
    format,
  });

  it('maps values to categories with symbols, tones and details', () => {
    expect(l.scale).toBe('categorical');
    const cell = l.rows[3].cells[1];
    expect(cell.category?.label).toBe('Descuadre');
    expect(cell.symbol).toBe('!');
    expect(cell.text).toBe('!');
    expect(cell.fill).toContain('--kc-danger');
    expect(cell.detail).toBe('Faltan 7 trámites');
    expect(cell.ariaLabel).toBe('Estación 4 · 8 dic = Descuadre. Faltan 7 trámites');
    expect(l.rows[0].cells[0].symbol).toBe('✓');
    expect(l.rows[5].cells[5].category?.label).toBe('Sin cierre');
    expect(l.rows[4].cells[0].category?.label).toBe('Sin actividad');
  });

  it('legend with the 4 categories, totals per row («1 descuadre») and per column', () => {
    expect(l.legend?.map((i) => [i.label, i.symbol])).toEqual([
      ['Cuadra', '✓'],
      ['Descuadre', '!'],
      ['Sin cierre', '–'],
      ['Sin actividad', '·'],
    ]);
    expect(l.rows[3].total).toBe('1 descuadre');
    expect(l.rows[5].total).toBe('1 sin cierre · 3 sin actividad');
    expect(l.rows[0].total).toBe('');
    expect(l.columns[1].total).toBe('3');
    expect(l.columns[0].total).toBe('2');
  });

  it('groups keep their rows, today and partial columns are flagged', () => {
    expect(l.groups?.map((g) => [g.label, g.rows.length])).toEqual([
      ['Jornada Norte', 4],
      ['Jornada Sur', 2],
    ]);
    expect(l.columns[7]).toMatchObject({ today: true, partial: true });
    expect(l.columns[6]).toMatchObject({ today: false, partial: false });
    expect(l.rows[0].cells[7].partial).toBe(true);
    expect(l.rows[0].cells[7].ariaLabel).toContain('Parcial');
    expect(l.hasPartial).toBe(true);
    expect(l.today).toBe(7);
  });
});

describe('computeHeatmapLayout — sequential (R14)', () => {
  const offices = Array.from({ length: 12 }, (_, i) => `Oficina ${String(i + 1).padStart(2, '0')}`);
  const weeks = Array.from({ length: 8 }, (_, i) => `S${i + 1}`);
  const pct = offices.map((_, r) => weeks.map((_, c) => (r * 7 + c * 3) % 26));
  const counts = offices.map((_, r) =>
    weeks.map((_, c) => (r === 2 && c === 1 ? 2 : r === 9 && c === 6 ? 2 : 50 + r * 10 + c)),
  );
  const fmt = (v: number) => `${v} %`;
  const l = computeHeatmapLayout({
    rows: offices,
    columns: weeks,
    data: pct,
    counts,
    minCount: 30,
    format: fmt,
    cellLabel: true,
    rowTotals: true,
    rowSort: 'total-desc',
  });

  it('low-count cells are hatched and say so; the gradient legend has the extremes', () => {
    const low = l.rows.flatMap((r) => r.cells).filter((c) => c.lowCount);
    expect(low).toHaveLength(2);
    expect(low[0].tooltipRows.map((t) => t.value)).toEqual(['n = 2 (poca muestra)']);
    expect(low[0].ariaLabel).toContain('n = 2 (poca muestra)');
    expect(l.hasLowCount).toBe(true);
    expect(l.gradient).toMatchObject({ minText: '0 %', maxText: '25 %' });
    expect(l.legend).toBeNull();
    const cell = l.rows[0].cells[0];
    expect(cell.text).toBe(cell.valueText);
    expect(cell.fill).toMatch(/color-mix|var\(--kc-color-1/);
  });

  it('rowSort total-desc puts the office with the most returns first; null is «Sin dato»', () => {
    const totals = l.rows.map((r) => r.totalValue);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    expect(l.rows[0].index).not.toBe(0);
    const withNull = computeHeatmapLayout({
      rows: ['a'],
      columns: ['x', 'y'],
      data: [[null, 5]],
      format: fmt,
    });
    expect(withNull.rows[0].cells[0]).toMatchObject({ empty: true, fill: null, valueText: '—' });
    expect(withNull.rows[0].cells[0].ariaLabel).toBe('a · x = Sin dato');
  });

  it('totals: mean of the cells with data for percentages', () => {
    const m = computeHeatmapLayout({
      rows: ['a', 'b'],
      columns: ['x', 'y'],
      data: [
        [10, 20],
        [null, 30],
      ],
      format: fmt,
      rowTotals: true,
      columnTotals: true,
      totals: 'mean',
    });
    expect(m.rows.map((r) => r.total)).toEqual(['15 %', '30 %']);
    expect(m.columns.map((c) => c.total)).toEqual(['10 %', '25 %']);
  });

  it('diverging scale centers at 0 by default and the domain is symmetric', () => {
    const d = computeHeatmapLayout({
      rows: ['a'],
      columns: ['x', 'y', 'z'],
      data: [[-5, 0, 10]],
      scale: 'diverging',
      format: fmt,
    });
    expect(d.domain).toEqual([-10, 10]);
    expect(d.gradient?.center).toBeDefined();
  });

  it('40 × 30 layout is fast', () => {
    const rows = Array.from({ length: 40 }, (_, i) => `Fila ${i}`);
    const cols = Array.from({ length: 30 }, (_, i) => `C${i}`);
    const big = rows.map((_, r) => cols.map((_, c) => (r * c) % 4));
    let best = Infinity;
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      const l40 = computeHeatmapLayout({
        rows,
        columns: cols,
        data: big,
        categories,
        format,
        rowTotals: true,
        columnTotals: true,
      });
      best = Math.min(best, performance.now() - t0);
      expect(l40.rows).toHaveLength(40);
    }
    console.info(`heatmap layout 40×30: ${best.toFixed(2)} ms (best of 5)`);
    expect(best).toBeLessThan(100);
  });
});

describe('computeHeatmapLayout — preset «cohort», rowSubtitles and structural cells (v0.31)', () => {
  const rows = ['2019-1', '2019-2', '2020-1'];
  const columns = ['P0', 'P1', 'P2'];
  const data = [
    [100, 82, 71],
    [100, 64, 500],
    [100, 900, 900],
  ];
  const structural = [
    [false, false, false],
    [false, false, true],
    [false, true, true],
  ];

  it('the preset fills scale, domain, format, cellLabel, totals and colorScale', () => {
    const l = computeHeatmapLayout({ rows, columns, data, structural, preset: 'cohort' });
    expect(l.scale).toBe('sequential');
    expect(l.domain).toEqual([0, 100]);
    expect(l.gradient).toMatchObject({
      from: 'var(--kc-surface-2, #eef0f4)',
      to: 'var(--kc-color-1, #2563eb)',
      minText: '0 %',
      maxText: '100 %',
    });
    expect(l.rows[0].cells[1].text).toBe('82 %');
    expect(l.rows[0].total).toBe('');
    expect(l.columns[0].total).toBe('');
  });

  it('explicit options win over the preset defaults', () => {
    const l = computeHeatmapLayout({
      rows,
      columns,
      data,
      structural,
      preset: 'cohort',
      format: (v) => `${v}/100`,
      cellLabel: false,
      rowTotals: true,
      domain: [50, 100],
      colorScale: { from: '#fff', to: '#000' },
    });
    expect(l.domain).toEqual([50, 100]);
    expect(l.rows[0].cells[1].text).toBe('');
    expect(l.rows[0].cells[1].valueText).toBe('82/100');
    expect(l.rows[0].total).toBe('253/100');
    expect(l.gradient?.to).toBe('#000');
  });

  it('without a preset nothing changes: format defaults to String(value)', () => {
    const l = computeHeatmapLayout({ rows, columns, data: [[1.5]] });
    expect(l.rows[0].cells[0].valueText).toBe('1.5');
    expect(l.rows[0].subtitle).toBeNull();
    expect(l.rows[0].cells[0].structural).toBe(false);
  });

  it('rowSubtitles ride on each row view (null past the given ones)', () => {
    const l = computeHeatmapLayout({ rows, columns, data, rowSubtitles: ['n = 120', 'n = 90'] });
    expect(l.rows.map((r) => r.subtitle)).toEqual(['n = 120', 'n = 90', null]);
  });

  it('structural cells are excluded from the domain and the totals and carry no tooltip', () => {
    const l = computeHeatmapLayout({
      rows,
      columns,
      data,
      structural,
      rowTotals: true,
      columnTotals: true,
      details: [[], [null, null, 'ignorado'], []],
      counts: [[], [null, null, 3], []],
      minCount: 5,
      partialFrom: 2,
    });
    // 500 and 900 sit in structural cells: the domain stops at 100.
    expect(l.domain).toEqual([64, 100]);
    const cell = l.rows[1].cells[2];
    expect(cell.structural).toBe(true);
    expect(cell.value).toBeNull();
    expect(cell.fill).toBeNull();
    expect(cell.text).toBe('');
    expect(cell.valueText).toBe('—');
    expect(cell.empty).toBe(true);
    expect(cell.partial).toBe(false);
    expect(cell.lowCount).toBe(false);
    expect(cell.detail).toBeNull();
    expect(cell.tooltipRows).toEqual([]);
    expect(cell.ariaLabel).toBe('2019-2 · P2');
    expect(l.hasLowCount).toBe(false);
    expect(l.rows[1].total).toBe('164');
    expect(l.rows[2].total).toBe('100');
    expect(l.columns[2].total).toBe('71');
    // The real partial column still applies to the non-structural cell.
    expect(l.rows[0].cells[2].partial).toBe(true);
  });
});

describe('moveHeatmapFocus', () => {
  it('arrows move inside the matrix and never leave it', () => {
    expect(moveHeatmapFocus(3, 4, 0, 0, 'ArrowLeft')).toEqual({ row: 0, col: 0 });
    expect(moveHeatmapFocus(3, 4, 0, 0, 'ArrowUp')).toEqual({ row: 0, col: 0 });
    expect(moveHeatmapFocus(3, 4, 2, 3, 'ArrowRight')).toEqual({ row: 2, col: 3 });
    expect(moveHeatmapFocus(3, 4, 2, 3, 'ArrowDown')).toEqual({ row: 2, col: 3 });
    expect(moveHeatmapFocus(3, 4, 1, 1, 'ArrowRight')).toEqual({ row: 1, col: 2 });
    expect(moveHeatmapFocus(3, 4, 1, 1, 'End')).toEqual({ row: 1, col: 3 });
  });
});
