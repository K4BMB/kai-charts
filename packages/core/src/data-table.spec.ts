import {
  buildDataTableModel,
  dataTableCsv,
  nextDataTableSort,
  type DataTableColumn,
  type DataTableRow,
} from './data-table.js';

const COLUMNS: DataTableColumn[] = [
  { key: 'owner', header: 'Propietario' },
  { key: 'trips', header: 'Viajes', type: 'number', total: true },
  { key: 'total', header: 'Total', type: 'money', currencyKey: 'currency', total: true },
  { key: 'margin', header: 'Margen', type: 'percent' },
  { key: 'date', header: 'Fecha', type: 'date' },
  { key: 'status', header: 'Estado', type: 'badge', badgeColors: { Over: 'var(--kc-danger)' } },
];

const ROWS: DataTableRow[] = [
  {
    id: 'a',
    owner: 'Transportes Lara',
    trips: 12,
    total: 1234.5,
    currency: 'USD',
    margin: 12.5,
    date: '2026-10-05',
    status: 'Over',
  },
  {
    id: 'b',
    owner: 'Carga Oriente',
    trips: 7,
    total: -300,
    currency: 'USD',
    margin: -4.25,
    date: '2026-10-01',
    status: 'Ok',
  },
  {
    id: 'c',
    owner: 'Fletes Andes',
    trips: null,
    total: null,
    currency: 'USD',
    margin: null,
    date: null,
    status: null,
  },
];

/** Intl separates currency and number with a no-break space: compare with plain spaces. */
const plain = (texts: string[]) => texts.map((t) => t.replace(/\s/g, ' '));

const model = (extra: Partial<Parameters<typeof buildDataTableModel>[2]> = {}, rows = ROWS) =>
  buildDataTableModel(COLUMNS, rows, { locale: 'es-VE', ...extra });

describe('buildDataTableModel', () => {
  it('formats each type with es-VE and keeps null as an em dash, never 0', () => {
    const [first, second, third] = model().rows;
    expect(plain(first.cells.map((c) => c.text))).toEqual([
      'Transportes Lara',
      '12',
      'USD 1.234,50',
      '12,50%',
      '05/10/2026',
      'Over',
    ]);
    expect(plain([second.cells[2].text])).toEqual(['USD-300,00']);
    expect(second.cells[2].negative).toBe(true);
    expect(second.cells[3]).toMatchObject({ text: '-4,25%', negative: true });
    expect(third.cells.slice(1).every((c) => c.text === '—' && c.empty)).toBe(true);
    expect(first.cells[5].badgeColor).toBe('var(--kc-danger)');
    expect(second.cells[5].badgeColor).toContain('--kc-muted');
    // Tone names resolve to the themed token with its fallback.
    const toned = buildDataTableModel(
      [{ key: 's', header: 'S', type: 'badge', badgeColors: { ok: 'success', late: 'danger' } }],
      [{ s: 'ok' }, { s: 'late' }],
      { locale: 'es-VE' },
    );
    expect(toned.rows.map((r) => r.cells[0].badgeColor)).toEqual([
      'var(--kc-success, #16a34a)',
      'var(--kc-danger, #dc2626)',
    ]);
  });

  it('aligns numeric types right and the rest left, unless the column says otherwise', () => {
    expect(model().headers.map((h) => h.align)).toEqual([
      'left',
      'right',
      'right',
      'right',
      'left',
      'left',
    ]);
  });

  it('formats money per row currency and uses decimals per column', () => {
    const cols: DataTableColumn[] = [
      { key: 'v', header: 'V', type: 'money', currencyKey: 'cur', decimals: 0 },
      { key: 'n', header: 'N', type: 'number', decimals: 1 },
    ];
    const m = buildDataTableModel(cols, [{ v: 386.4, cur: 'ves', n: 1234.56 }], {
      locale: 'es-VE',
    });
    expect(plain(m.rows[0].cells.map((c) => c.text))).toEqual(['Bs.S 386', '1.234,6']);
  });

  it('sums money and number columns flagged total over every row, not just the page', () => {
    const m = model({ pageSize: 1 });
    expect(m.rows).toHaveLength(1);
    expect(plain(m.totals!.map((c) => c.text))).toEqual(['Total', '19', 'USD 934,50', '', '', '']);
  });

  it('shows an em dash with a tooltip when a money column mixes currencies', () => {
    const rows = [...ROWS, { id: 'd', owner: 'X', trips: 1, total: 100, currency: 'VES' }];
    const cell = model({}, rows).totals![2];
    expect(cell).toMatchObject({ text: '—', title: 'Monedas mixtas' });
  });

  it('uses explicit totals and hides the row with totals: null', () => {
    expect(model({ totals: { trips: 99 } }).totals!.map((c) => c.text)).toEqual([
      'Total',
      '99',
      '',
      '',
      '',
      '',
    ]);
    expect(model({ totals: null }).totals).toBeNull();
    expect(buildDataTableModel([COLUMNS[0]], ROWS, { locale: 'es-VE' }).totals).toBeNull();
  });

  it('sorts asc / desc by type with missing values last in both directions', () => {
    const order = (key: string, direction: 'asc' | 'desc') =>
      model({ sort: { key, direction } }).rows.map((r) => r.key);
    expect(order('total', 'asc')).toEqual(['b', 'a', 'c']);
    expect(order('total', 'desc')).toEqual(['a', 'b', 'c']);
    expect(order('date', 'asc')).toEqual(['b', 'a', 'c']);
    expect(order('owner', 'asc')).toEqual(['b', 'c', 'a']);
    expect(model({ sort: { key: 'trips', direction: 'asc' } }).headers[1]).toMatchObject({
      sorted: 'asc',
      ariaSort: 'ascending',
    });
  });

  it('cycles the sort asc → desc → none on the same column; a new column starts asc', () => {
    let sort = nextDataTableSort(null, 'trips');
    expect(sort).toEqual({ key: 'trips', direction: 'asc' });
    sort = nextDataTableSort(sort, 'trips');
    expect(sort).toEqual({ key: 'trips', direction: 'desc' });
    expect(nextDataTableSort(sort, 'trips')).toBeNull();
    expect(nextDataTableSort(sort, 'total')).toEqual({ key: 'total', direction: 'asc' });
  });

  it('pages the rows and clamps the page', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `r${i}`, owner: `R${i}`, trips: i }));
    const m = model({ pageSize: 25, page: 2 }, many);
    expect(m.page).toEqual({ index: 2, count: 3, from: 51, to: 60, total: 60 });
    expect(m.rows.map((r) => r.key)[0]).toBe('r50');
    expect(model({ pageSize: 25, page: 9 }, many).page.index).toBe(2);
    expect(model({ pageSize: null }, many).rows).toHaveLength(60);
    expect(model({}, []).page).toEqual({ index: 0, count: 1, from: 0, to: 0, total: 0 });
  });

  it('keys rows by rowKey and keeps the input index', () => {
    const m = model({ rowKey: 'owner', sort: { key: 'trips', direction: 'desc' } });
    expect(m.rows.map((r) => [r.key, r.index])).toEqual([
      ['Transportes Lara', 0],
      ['Carga Oriente', 1],
      ['Fletes Andes', 2],
    ]);
  });

  it('applies the column format escape hatch to the text only', () => {
    const cols: DataTableColumn[] = [
      { key: 'km', header: 'Km', type: 'number', format: (v) => `${v} km` },
    ];
    const m = buildDataTableModel(cols, [{ km: -3 }], { locale: 'es-VE' });
    expect(m.rows[0].cells[0]).toMatchObject({ text: '-3 km', negative: true, align: 'right' });
  });
});

describe('dataTableCsv', () => {
  it('exports visible columns in the current order with raw, spreadsheet-friendly values', () => {
    const csv = dataTableCsv(COLUMNS, ROWS, { key: 'total', direction: 'asc' }, 'es-VE');
    expect(csv.split('\r\n')).toEqual([
      'Propietario,Viajes,Total,Margen,Fecha,Estado',
      'Carga Oriente,7,-300,-4.25,2026-10-01,Ok',
      'Transportes Lara,12,1234.5,12.5,2026-10-05,Over',
      'Fletes Andes,,,,,',
      '',
    ]);
  });

  it('quotes fields with commas, quotes or line breaks', () => {
    const csv = dataTableCsv([{ key: 'a', header: 'A, B' }], [{ a: 'Dijo "hola"' }], null, 'es-VE');
    expect(csv).toBe('"A, B"\r\n"Dijo ""hola"""\r\n');
  });
});

describe('progress columns (Fleto §11)', () => {
  const columns = [
    { key: 'unit', header: 'Unidad' },
    {
      key: 'used',
      header: 'Consumo',
      type: 'progress' as const,
      progress: { max: 'quota', marker: 'warnAt', colorBy: 'state' },
      total: true,
    },
  ];
  const rows = [
    { unit: 'A', used: 80, quota: 100, warnAt: 80, state: 'warning' },
    { unit: 'B', used: 150, quota: 120, warnAt: 80, state: 'danger' },
    { unit: 'C', used: null, quota: 100, warnAt: 80, state: 'success' },
    { unit: 'D', used: 30, quota: 0, warnAt: 50 },
  ];

  it('ratio against the row max, warning tick, tone per row; number formatted and sortable', () => {
    const m = buildDataTableModel(columns, rows, { locale: 'es-VE' });
    const p = (i: number) => m.rows[i].cells[1].progress!;
    expect(p(0)).toMatchObject({ ratio: 0.8, marker: 0.8, max: 100, ariaLabel: '80 de 100' });
    expect(p(0).color).toContain('--kc-warning');
    expect(p(1)).toMatchObject({ ratio: 1, max: 120 });
    expect(p(1).color).toContain('--kc-danger');
    expect(p(2)).toMatchObject({ ratio: 0, ariaLabel: '0 de 100' });
    expect(m.rows[2].cells[1].text).toBe('—');
    // Invalid max falls back to 100; no tone → first palette color.
    expect(p(3)).toMatchObject({ ratio: 0.3, max: 100, marker: 0.5 });
    expect(m.rows[0].cells[1].text).toBe('80');
    const sorted = buildDataTableModel(columns, rows, {
      locale: 'es-VE',
      sort: { key: 'used', direction: 'desc' },
    });
    expect(sorted.rows.map((r) => r.cells[0].text)).toEqual(['B', 'A', 'D', 'C']);
    expect(m.totals?.[1].text).toBe('260');
  });

  it('the CSV exports the number', () => {
    const csv = dataTableCsv(columns, rows, null, 'es-VE');
    expect(csv.split(/\r?\n/)[1]).toBe('A,80');
  });
});
