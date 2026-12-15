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
    expect(l.rows[0].total).toBe('8 cuadra');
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
