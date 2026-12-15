import { describe, expect, it } from 'vitest';
import {
  buildDataTableModel,
  dataTableCsv,
  dataTableExportEvent,
  filterDataTableRows,
  highlightDataTableText,
  normalizeSearchText,
  type DataTableColumn,
  type DataTableRow,
} from './index.js';

/** 60 offices «Oficina 01» … «Oficina 60» with round numbers, plus «San José de Ejemplo». */
const ROWS: DataTableRow[] = [
  ...Array.from({ length: 60 }, (_, i) => ({
    id: i + 1,
    office: `Oficina ${String(i + 1).padStart(2, '0')}`,
    received: (i + 1) * 10,
    progress: (i % 10) * 10,
  })),
  { id: 61, office: 'San José de Ejemplo', received: 500, progress: 47 },
];
const COLUMNS: DataTableColumn[] = [
  { key: 'office', header: 'Oficina' },
  { key: 'received', header: 'Recibidas', type: 'number', total: true },
  { key: 'progress', header: 'Avance', type: 'percent', decimals: 1 },
];
const names = (rows: readonly DataTableRow[]) => rows.map((r) => r['office']);

describe('data table search (R9)', () => {
  it('criterion 1: «oficina 1» leaves 01 and 10–19 (every word starts a word; numbers ignore leading zeros)', () => {
    const found = filterDataTableRows(ROWS, COLUMNS, 'oficina 1');
    expect(names(found)).toEqual([
      'Oficina 01',
      ...Array.from({ length: 10 }, (_, i) => `Oficina ${10 + i}`),
    ]);
    const model = buildDataTableModel(COLUMNS, ROWS, {
      locale: 'es-VE',
      pageSize: 20,
      search: 'oficina 1',
    });
    expect(model.page).toMatchObject({ index: 0, count: 1, from: 1, to: 11, total: 11 });
    expect(model.search).toEqual({ text: 'oficina 1', matched: 11, total: 61 });
  });

  it('criterion 2: ignores case and accents, words in any order', () => {
    expect(names(filterDataTableRows(ROWS, COLUMNS, 'san jose'))).toEqual(['San José de Ejemplo']);
    expect(names(filterDataTableRows(ROWS, COLUMNS, 'EJEMPLO  SÁN'))).toEqual([
      'San José de Ejemplo',
    ]);
    const hospital = [{ id: 1, office: 'Hospital Central de Ejemplo' }];
    expect(filterDataTableRows(hospital, COLUMNS, 'central hosp')).toHaveLength(1);
    expect(filterDataTableRows(hospital, COLUMNS, 'entral')).toHaveLength(0);
    expect(normalizeSearchText('Peña ÁNGEL')).toBe('pena angel');
  });

  it('criterion 3: an empty search gives back every row, on page 1', () => {
    expect(filterDataTableRows(ROWS, COLUMNS, '')).toBe(ROWS);
    expect(filterDataTableRows(ROWS, COLUMNS, '   ')).toBe(ROWS);
    const model = buildDataTableModel(COLUMNS, ROWS, { locale: 'es-VE', pageSize: 20, search: '' });
    expect(model.page.total).toBe(61);
    expect(model.search).toBeNull();
  });

  it('criterion 4: with 5,000 rows a keystroke filters in under 16 ms', () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      id: i,
      office: `Unidad de Registro Civil ${i} de la Parroquia ${i % 97}`,
      state: ['Zulia', 'Miranda', 'Lara', 'Mérida'][i % 4],
    }));
    const columns: DataTableColumn[] = [
      { key: 'office', header: 'Oficina' },
      { key: 'state', header: 'Estado', type: 'badge' },
    ];
    let start = performance.now();
    filterDataTableRows(rows, columns, 'u');
    const first = performance.now() - start;
    // Best of five runs per keystroke: the filter's own time, not the scheduler's (specs run in
    // parallel workers).
    const times: number[] = [];
    for (const text of ['un', 'uni', 'unid', 'unidad mer', 'unidad meri', 'unidad merida 4']) {
      let best = Infinity;
      for (let run = 0; run < 5; run++) {
        start = performance.now();
        filterDataTableRows(rows, columns, text);
        best = Math.min(best, performance.now() - start);
      }
      times.push(best);
    }
    // Printed for the delivery notes.
    console.info(
      `search 5000 rows: first ${first.toFixed(1)} ms, then ≤ ${Math.max(...times).toFixed(2)} ms`,
    );
    expect(Math.max(...times)).toBeLessThan(16);
    expect(filterDataTableRows(rows, columns, 'unidad merida')).toHaveLength(1250);
  });

  it('searches the badge columns or the searchKeys fields', () => {
    const rows = [
      { id: 1, office: 'Norte', state: 'Activa', code: 'A-17' },
      { id: 2, office: 'Sur', state: 'Cerrada', code: 'B-20' },
    ];
    const columns: DataTableColumn[] = [
      { key: 'office', header: 'Oficina' },
      { key: 'state', header: 'Estado', type: 'badge' },
    ];
    expect(filterDataTableRows(rows, columns, 'cerr')).toEqual([rows[1]]);
    expect(filterDataTableRows(rows, columns, '17')).toEqual([]);
    expect(filterDataTableRows(rows, columns, '17', ['code'])).toEqual([rows[0]]);
  });

  it('keeps the index of each row in the input rows and sorts what was found', () => {
    const model = buildDataTableModel(COLUMNS, ROWS, {
      locale: 'es-VE',
      pageSize: null,
      search: 'oficina 1',
      sort: { key: 'received', direction: 'desc' },
    });
    expect(model.rows.map((r) => r.index)).toEqual([18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 0]);
  });

  it('criterion 5 of the totals: auto totals sum what was found; record totals stay', () => {
    const auto = buildDataTableModel(COLUMNS, ROWS, {
      locale: 'es-VE',
      search: 'san jose',
      totalLabel: 'Total',
      totalFilteredLabel: 'Total de lo encontrado',
    });
    expect(auto.totals?.map((c) => c.text)).toEqual(['Total de lo encontrado', '500', '']);
    const record = buildDataTableModel(COLUMNS, ROWS, {
      locale: 'es-VE',
      search: 'san jose',
      totals: { received: 18800 },
    });
    expect(record.totals?.map((c) => c.text)).toEqual(['Total de todas las filas', '18.800', '']);
    const none = buildDataTableModel(COLUMNS, ROWS, { locale: 'es-VE', totalLabel: 'Total' });
    expect(none.totals?.[0].text).toBe('Total');
  });

  it('highlightMatches splits the searched cells around the start of the words', () => {
    const model = buildDataTableModel(COLUMNS, ROWS, {
      locale: 'es-VE',
      search: 'jos ejem',
      highlightMatches: true,
    });
    expect(model.rows[0].cells[0].segments).toEqual([
      { text: 'San ', match: false },
      { text: 'Jos', match: true },
      { text: 'é de ', match: false },
      { text: 'Ejem', match: true },
      { text: 'plo', match: false },
    ]);
    // Numbers are not searched by default: no segments there.
    expect(model.rows[0].cells[1].segments).toBeUndefined();
    expect(highlightDataTableText('Oficina 01', 'oficina 1')).toEqual([
      { text: 'Oficina', match: true },
      { text: ' ', match: false },
      { text: '01', match: true },
    ]);
    expect(highlightDataTableText('Peña', 'pen')).toEqual([
      { text: 'Peñ', match: true },
      { text: 'a', match: false },
    ]);
  });

  it('export: the event and the CSV carry the rows the search left', () => {
    const event = dataTableExportEvent(COLUMNS, ROWS, null, 'es-VE', 'san jose');
    expect(event.search).toBe('san jose');
    expect(names(event.rows)).toEqual(['San José de Ejemplo']);
    const csv = dataTableCsv(
      COLUMNS,
      filterDataTableRows(ROWS, COLUMNS, 'oficina 0'),
      null,
      'es-VE',
    );
    expect(csv.split('\r\n').filter(Boolean)).toHaveLength(10);
  });
});

describe('bar under the number (R10)', () => {
  const columns: DataTableColumn[] = [
    { key: 'office', header: 'Oficina' },
    {
      key: 'progress',
      header: 'Avance',
      type: 'percent',
      bar: true,
      toneFor: (v) => (v === null ? undefined : v < 50 ? 'danger' : v < 80 ? 'warning' : 'success'),
    },
    { key: 'received', header: 'Recibidas', type: 'number', bar: { color: '#123456' } },
  ];
  const rows = [95, 60, 47, 12, 0.6, 0, null, -3, 140].map((progress, i) => ({
    id: i,
    office: `O${i}`,
    progress,
    received: [400, 200, 100, 50, 0, 0, null, 10, 800][i],
  }));
  const bars = (key: number) =>
    buildDataTableModel(columns, rows, { locale: 'es-VE', pageSize: null }).rows.map(
      (r) => r.cells[key].bar,
    );

  it('percent: 0–100 scale, tone per row, clipped above 100, hidden for null and negatives', () => {
    const b = bars(1);
    expect(b.map((x) => x?.ratio)).toEqual([0.95, 0.6, 0.47, 0.12, 0.006, 0, 0, 0, 1]);
    expect(b.map((x) => x?.hidden)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
      true,
      false,
    ]);
    expect(b[0]?.color).toContain('--kc-success');
    expect(b[1]?.color).toContain('--kc-warning');
    expect(b[2]?.color).toContain('--kc-danger');
  });

  it('number: 0 to the column maximum (or bar.max); a color wins over the default', () => {
    const b = bars(2);
    expect(b.map((x) => x?.ratio)).toEqual([0.5, 0.25, 0.125, 0.0625, 0, 0, 0, 0.0125, 1]);
    expect(b[0]?.color).toBe('#123456');
    const withMax = buildDataTableModel(
      [{ key: 'n', header: 'N', type: 'number', bar: { max: 1000 } }],
      [{ n: 250 }],
      { locale: 'es-VE' },
    );
    expect(withMax.rows[0].cells[0].bar?.ratio).toBe(0.25);
  });

  it('criteria 4 and 5: the CSV keeps the number; without bar the cells have no bar', () => {
    const csv = dataTableCsv(columns, rows.slice(0, 1), null, 'es-VE');
    expect(csv).toBe('Oficina,Avance,Recibidas\r\nO0,95,400\r\n');
    const plain = buildDataTableModel(COLUMNS, ROWS.slice(0, 2), { locale: 'es-VE' });
    expect(plain.rows.every((r) => r.cells.every((c) => c.bar === undefined))).toBe(true);
    expect(plain.search).toBeNull();
  });
});
