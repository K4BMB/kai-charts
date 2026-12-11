import { fireEvent, render } from '@testing-library/react';
import type { DataTableColumn, DataTableRow } from 'kai-charts-core';
import { DataTable, type DataTableProps, type DataTableSortChangeEvent } from './data-table';

const COLUMNS: DataTableColumn[] = [
  { key: 'date', header: 'Fecha', type: 'date' },
  { key: 'route', header: 'Ruta' },
  { key: 'km', header: 'Km', type: 'number', total: true, width: '6rem' },
  { key: 'revenue', header: 'Ingreso', type: 'money', currencyKey: 'currency', total: true },
  { key: 'margin', header: 'Margen', type: 'percent' },
  {
    key: 'status',
    header: 'Estado',
    type: 'badge',
    badgeColors: { 'Sobre umbral': 'var(--kc-danger)' },
  },
];

const ROWS: DataTableRow[] = [
  {
    id: 'T-001',
    date: '2026-10-05',
    route: 'Caracas → Valencia',
    km: 1200,
    revenue: 1234.5,
    currency: 'USD',
    margin: 12.5,
    status: 'Sobre umbral',
  },
  {
    id: 'T-002',
    date: '2026-10-02',
    route: 'Maracaibo → Coro',
    km: 250,
    revenue: null,
    currency: 'USD',
    margin: -3.25,
    status: 'En rango',
  },
  {
    id: 'T-003',
    date: '2026-10-09',
    route: 'Barcelona, Maturín',
    km: 480,
    revenue: -50,
    currency: 'USD',
    margin: null,
    status: null,
  },
];

/** Intl output may contain no-break spaces: compare with plain spaces. */
const norm = (text: string | null | undefined) => (text ?? '').replace(/\s/g, ' ').trim();

describe('DataTable', () => {
  let element: HTMLElement;

  function mount(props: Partial<DataTableProps> = {}) {
    const result = render(<DataTable columns={COLUMNS} rows={ROWS} {...props} />);
    element = result.container;
    return result;
  }

  const root = () => element.firstElementChild as HTMLElement;
  const headers = () => Array.from(element.querySelectorAll<HTMLTableCellElement>('thead th'));
  const bodyRows = () =>
    Array.from(element.querySelectorAll<HTMLTableRowElement>('tbody tr.kc-data-table__row'));
  const keys = () => bodyRows().map((row) => row.dataset.key);
  const cells = (row: HTMLTableRowElement) => Array.from(row.querySelectorAll('td'));
  const texts = (row: HTMLTableRowElement) => cells(row).map((td) => norm(td.textContent));
  const totals = () => element.querySelector<HTMLTableRowElement>('tfoot tr.kc-data-table__totals');
  const pager = () => element.querySelector('nav.kc-data-table__pager');
  const pageButtons = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('button.kc-data-table__page-btn'));
  const pageInfo = () => element.querySelector('.kc-data-table__page-info')?.textContent;
  const sortButton = (index: number) =>
    headers()[index].querySelector<HTMLButtonElement>('button.kc-data-table__sort')!;

  it('(1) renders the headers in column order, aligned, with a sort button and aria-sort', () => {
    mount({ label: 'Viajes' });
    expect(root().className).toBe('kc-chart kc-data-table kc-data-table--sticky');
    const table = element.querySelector('div.kc-data-table__scroll > table.kc-data-table__table')!;
    expect(table.getAttribute('aria-label')).toBe('Viajes');
    expect(table.querySelector('caption')).toBeNull();

    expect(headers().map((th) => th.textContent)).toEqual([
      'Fecha',
      'Ruta',
      'Km',
      'Ingreso',
      'Margen',
      'Estado',
    ]);
    expect(headers().map((th) => th.className)).toEqual([
      'kc-align--left',
      'kc-align--left',
      'kc-align--right',
      'kc-align--right',
      'kc-align--right',
      'kc-align--left',
    ]);
    expect(headers().map((th) => th.getAttribute('scope'))).toEqual(Array(6).fill('col'));
    expect(headers().map((th) => th.getAttribute('aria-sort'))).toEqual(Array(6).fill('none'));
    expect(
      headers().map((th) => th.querySelector('button.kc-data-table__sort')?.getAttribute('type')),
    ).toEqual(Array(6).fill('button'));
    expect(element.querySelector('.kc-data-table__sort-glyph')).toBeNull();
    expect(headers()[2].style.width).toBe('6rem');
    expect(headers()[0].getAttribute('style')).toBeNull();
  });

  it('shows the caption instead of the aria-label and plain headers when not sortable', () => {
    mount({ caption: 'Viajes del período', label: 'ignored', sortable: false });
    const table = element.querySelector('table')!;
    expect(table.querySelector('caption')?.textContent).toBe('Viajes del período');
    expect(table.hasAttribute('aria-label')).toBe(false);
    expect(element.querySelector('button.kc-data-table__sort')).toBeNull();
    expect(headers().some((th) => th.hasAttribute('aria-sort'))).toBe(false);
    expect(headers()[3].textContent).toBe('Ingreso');
  });

  it('(2) formats money, percent, date, number and badge cells with es-VE; null reads —', () => {
    mount();
    const [first, second, third] = bodyRows();
    expect(texts(first)).toEqual([
      '05/10/2026',
      'Caracas → Valencia',
      '1.200',
      'USD 1.234,50',
      '12,50%',
      'Sobre umbral',
    ]);
    expect(cells(first).map((td) => td.className)).toEqual([
      'kc-data-table__cell kc-align--left',
      'kc-data-table__cell kc-align--left',
      'kc-data-table__cell kc-align--right',
      'kc-data-table__cell kc-align--right',
      'kc-data-table__cell kc-align--right',
      'kc-data-table__cell kc-align--left',
    ]);
    const badge = cells(first)[5].querySelector<HTMLElement>('span.kc-data-table__badge')!;
    expect(badge.textContent).toBe('Sobre umbral');
    expect(badge.style.getPropertyValue('--kc-badge-color')).toBe('var(--kc-danger)');
    // A badge value without its own color falls back to the muted token.
    expect(
      cells(second)[5]
        .querySelector<HTMLElement>('.kc-data-table__badge')
        ?.style.getPropertyValue('--kc-badge-color'),
    ).toContain('var(--kc-muted');

    // Missing values: a dash, muted, never 0; an empty badge has no pill.
    expect(texts(second)[3]).toBe('—');
    expect(cells(second)[3].classList.contains('kc-data-table__cell--empty')).toBe(true);
    expect(texts(third).slice(4)).toEqual(['—', '—']);
    expect(cells(third)[4].classList.contains('kc-data-table__cell--empty')).toBe(true);
    expect(cells(third)[5].querySelector('.kc-data-table__badge')).toBeNull();
    expect(cells(first)[3].classList.contains('kc-data-table__cell--empty')).toBe(false);
  });

  it('(3) marks negative numeric cells with --negative', () => {
    mount();
    const [first, second, third] = bodyRows();
    const negative = (row: HTMLTableRowElement) =>
      cells(row).map((td) => td.classList.contains('kc-data-table__cell--negative'));
    expect(negative(first)).toEqual([false, false, false, false, false, false]);
    expect(negative(second)).toEqual([false, false, false, false, true, false]);
    expect(texts(second)[4]).toBe('-3,25%');
    expect(negative(third)).toEqual([false, false, false, true, false, false]);
    expect(texts(third)[3]).toContain('50,00');
  });

  it('(4) cycles a header asc → desc → unsorted and emits each sort', () => {
    const changes: DataTableSortChangeEvent[] = [];
    mount({ onSortChange: (e) => changes.push(e) });
    expect(keys()).toEqual(['T-001', 'T-002', 'T-003']);

    fireEvent.click(sortButton(2));
    expect(keys()).toEqual(['T-002', 'T-003', 'T-001']);
    expect(headers()[2].getAttribute('aria-sort')).toBe('ascending');
    expect(sortButton(2).textContent).toBe('Km▴');
    const glyph = headers()[2].querySelector('.kc-data-table__sort-glyph')!;
    expect(glyph.textContent).toBe('▴');
    expect(glyph.getAttribute('aria-hidden')).toBe('true');
    expect(headers()[3].getAttribute('aria-sort')).toBe('none');

    fireEvent.click(sortButton(2));
    expect(keys()).toEqual(['T-001', 'T-003', 'T-002']);
    expect(headers()[2].getAttribute('aria-sort')).toBe('descending');
    expect(sortButton(2).textContent).toBe('Km▾');

    fireEvent.click(sortButton(2));
    expect(keys()).toEqual(['T-001', 'T-002', 'T-003']);
    expect(headers()[2].getAttribute('aria-sort')).toBe('none');
    expect(element.querySelector('.kc-data-table__sort-glyph')).toBeNull();

    // A text column sorts with the locale collator.
    fireEvent.click(sortButton(1));
    expect(keys()).toEqual(['T-003', 'T-001', 'T-002']);

    expect(changes).toEqual([
      { key: 'km', direction: 'asc' },
      { key: 'km', direction: 'desc' },
      { key: 'km', direction: null },
      { key: 'route', direction: 'asc' },
    ]);
  });

  it('(5) pages the rows, emits the 1-based page and hides the pager when it fits', () => {
    const pages: number[] = [];
    const { rerender } = mount({ pageSize: 2, onPageChange: (page) => pages.push(page) });
    expect(bodyRows()).toHaveLength(2);
    expect(pager()?.getAttribute('aria-label')).toBe('Paginación');
    expect(pageInfo()).toBe('1–2 de 3');
    const [prev, next] = pageButtons();
    expect(prev.getAttribute('aria-label')).toBe('Página anterior');
    expect(next.getAttribute('aria-label')).toBe('Página siguiente');
    expect(prev.textContent).toBe('‹');
    expect(next.textContent).toBe('›');
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    fireEvent.click(next);
    expect(keys()).toEqual(['T-003']);
    expect(pageInfo()).toBe('3–3 de 3');
    expect(pageButtons()[1].disabled).toBe(true);
    expect(pageButtons()[0].disabled).toBe(false);
    expect(pages).toEqual([2]);

    // Sorting goes back to the first page.
    fireEvent.click(sortButton(2));
    expect(pageInfo()).toBe('1–2 de 3');
    expect(keys()).toEqual(['T-002', 'T-003']);
    fireEvent.click(pageButtons()[1]);
    fireEvent.click(pageButtons()[0]);
    expect(pages).toEqual([2, 2, 1]);

    // Rows that fit in one page: no pager (also without paging at all).
    rerender(<DataTable columns={COLUMNS} rows={ROWS} />);
    expect(pager()).toBeNull();
    expect(bodyRows()).toHaveLength(3);
    rerender(<DataTable columns={COLUMNS} rows={ROWS} pageSize={null} />);
    expect(pager()).toBeNull();
  });

  it('clamps the page when the rows shrink', () => {
    const { rerender } = mount({ pageSize: 2 });
    fireEvent.click(pageButtons()[1]);
    expect(pageInfo()).toBe('3–3 de 3');

    rerender(<DataTable columns={COLUMNS} rows={ROWS.slice(0, 2)} pageSize={2} />);
    expect(pager()).toBeNull();
    expect(keys()).toEqual(['T-001', 'T-002']);

    // The state followed the clamp: more rows start again on the first page.
    rerender(<DataTable columns={COLUMNS} rows={ROWS} pageSize={2} />);
    expect(pageInfo()).toBe('1–2 de 3');
  });

  it('(6) totals the total: true columns over every page, with label and mixed currencies', () => {
    const { rerender } = mount({ pageSize: 2 });
    const row = totals()!;
    expect(texts(row)).toEqual(['Total', '', '1.930', 'USD 1.184,50', '', '']);
    expect(cells(row)[0].className).toBe('kc-data-table__cell kc-align--left');
    expect(cells(row)[2].className).toBe('kc-data-table__cell kc-align--right');
    expect(cells(row).some((td) => td.hasAttribute('title'))).toBe(false);

    const mixed = ROWS.map((r, i) => (i === 2 ? { ...r, currency: 'VES' } : r));
    rerender(<DataTable columns={COLUMNS} rows={mixed} totalLabel="Suma" />);
    expect(texts(totals()!)[0]).toBe('Suma');
    expect(texts(totals()!)[3]).toBe('—');
    expect(cells(totals()!)[3].getAttribute('title')).toBe('Monedas mixtas');

    rerender(<DataTable columns={COLUMNS} rows={ROWS} totals={{ km: 99 }} />);
    expect(texts(totals()!)).toEqual(['Total', '', '99', '', '', '']);

    rerender(<DataTable columns={COLUMNS} rows={ROWS} totals={null} />);
    expect(element.querySelector('tfoot')).toBeNull();
  });

  it('(7) emits the original row and its index on click, Enter and Space, only with a handler', () => {
    const events: [DataTableRow, number][] = [];
    const { rerender } = mount({ onRowClick: (row, index) => events.push([row, index]) });
    fireEvent.click(sortButton(2)); // km asc: T-002, T-003, T-001
    const row = bodyRows()[0];
    expect(row.className).toBe('kc-data-table__row kc-data-table__row--clickable');
    expect(row.getAttribute('tabindex')).toBe('0');

    fireEvent.click(row);
    fireEvent.keyDown(row, { key: 'Enter' });
    fireEvent.keyDown(row, { key: ' ' });
    fireEvent.keyDown(row, { key: 'a' });
    expect(events).toHaveLength(3);
    expect(events[0][0]).toBe(ROWS[1]);
    expect(events[0][1]).toBe(1);

    rerender(<DataTable columns={COLUMNS} rows={ROWS} />);
    expect(bodyRows()[0].className).toBe('kc-data-table__row');
    expect(bodyRows()[0].hasAttribute('tabindex')).toBe(false);
    fireEvent.click(bodyRows()[0]);
    expect(events).toHaveLength(3);
  });

  it('(8) shows the empty body row without totals or pager, and the loading skeleton', () => {
    const { rerender } = mount({ rows: [], pageSize: 2 });
    const empty = element.querySelector('tbody tr.kc-data-table__empty td')!;
    expect(empty.textContent).toBe('Sin datos');
    expect(empty.getAttribute('colspan')).toBe('6');
    expect(bodyRows()).toHaveLength(0);
    expect(element.querySelector('tfoot')).toBeNull();
    expect(pager()).toBeNull();
    expect(headers()).toHaveLength(6);

    rerender(<DataTable columns={COLUMNS} rows={[]} emptyText="Sin viajes en el período" />);
    expect(element.querySelector('.kc-data-table__empty td')?.textContent).toBe(
      'Sin viajes en el período',
    );

    rerender(<DataTable columns={COLUMNS} rows={ROWS} loading />);
    expect(root().className).toBe('kc-chart kc-data-table kc-data-table--sticky');
    expect(element.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(element.querySelector('.kc-state--loading')?.getAttribute('style')).toContain('108px');
    expect(element.querySelector('table')).toBeNull();

    rerender(<DataTable columns={COLUMNS} rows={ROWS} pageSize={2} loading />);
    expect(element.querySelector('.kc-state--loading')?.getAttribute('style')).toContain('72px');
    rerender(<DataTable columns={COLUMNS} rows={[]} loading />);
    expect(element.querySelector('.kc-state--loading')?.getAttribute('style')).toContain('240px');
  });

  describe('(9) CSV export', () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    let blobs: Blob[];
    let revoked: string[];
    let downloads: { name: string; href: string; attached: boolean }[];

    beforeEach(() => {
      blobs = [];
      revoked = [];
      downloads = [];
      URL.createObjectURL = vi.fn((blob: Blob) => {
        blobs.push(blob);
        return 'blob:kc-test';
      });
      URL.revokeObjectURL = vi.fn((url: string) => {
        revoked.push(url);
      });
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        downloads.push({
          name: this.download,
          href: this.getAttribute('href') ?? '',
          attached: document.body.contains(this),
        });
      });
    });

    afterEach(() => {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
      vi.restoreAllMocks();
    });

    it('shows the button only with exportFileName', () => {
      const { rerender } = mount();
      expect(element.querySelector('.kc-data-table__toolbar')).toBeNull();
      expect(element.querySelector('button.kc-data-table__export')).toBeNull();

      rerender(<DataTable columns={COLUMNS} rows={ROWS} exportFileName="viajes" />);
      const button = element.querySelector<HTMLButtonElement>(
        '.kc-data-table__toolbar > button.kc-data-table__export',
      )!;
      expect(button.getAttribute('type')).toBe('button');
      expect(button.textContent).toBe('Exportar CSV');
      expect(button.disabled).toBe(false);

      rerender(
        <DataTable columns={COLUMNS} rows={[]} exportFileName="viajes" exportLabel="Descargar" />,
      );
      const disabled = element.querySelector<HTMLButtonElement>('.kc-data-table__export')!;
      expect(disabled.textContent).toBe('Descargar');
      expect(disabled.disabled).toBe(true);
    });

    it('downloads a BOM-prefixed CSV of every row in the current sort', async () => {
      mount({ exportFileName: 'viajes', pageSize: 2 });
      fireEvent.click(sortButton(2)); // km asc, two pages on screen
      fireEvent.click(element.querySelector('button.kc-data-table__export')!);

      expect(blobs).toHaveLength(1);
      expect(blobs[0].type).toBe('text/csv;charset=utf-8');
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
      expect(text.startsWith('\uFEFFFecha,Ruta,Km,Ingreso,Margen,Estado\r\n')).toBe(true);
      expect(text.split('\r\n').slice(1, 4)).toEqual([
        '2026-10-02,Maracaibo → Coro,250,,-3.25,En rango',
        '2026-10-09,"Barcelona, Maturín",480,-50,,',
        '2026-10-05,Caracas → Valencia,1200,1234.5,12.5,Sobre umbral',
      ]);

      expect(downloads).toEqual([{ name: 'viajes.csv', href: 'blob:kc-test', attached: true }]);
      expect(revoked).toEqual(['blob:kc-test']);
      expect(document.body.querySelector('a[download]')).toBeNull();
    });

    it('keeps a name that already ends in .csv', () => {
      mount({ exportFileName: 'Reporte.CSV' });
      fireEvent.click(element.querySelector('button.kc-data-table__export')!);
      expect(downloads[0].name).toBe('Reporte.CSV');
    });
  });

  it('(10) adds the stickyHeader / dense root classes and the host className', () => {
    const { rerender } = mount();
    expect(root().className).toBe('kc-chart kc-data-table kc-data-table--sticky');

    rerender(
      <DataTable columns={COLUMNS} rows={ROWS} stickyHeader={false} dense className="extra" />,
    );
    expect(root().className).toBe('kc-chart kc-data-table kc-data-table--dense extra');

    rerender(<DataTable columns={COLUMNS} rows={ROWS} dense />);
    expect(root().className).toBe(
      'kc-chart kc-data-table kc-data-table--sticky kc-data-table--dense',
    );
  });
});
