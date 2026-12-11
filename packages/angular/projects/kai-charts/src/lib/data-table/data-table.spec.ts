import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataTableColumn, DataTableRow } from 'kai-charts-core';
import { ItemClickEvent } from '../core/events';
import { DataTableSortChangeEvent, KcDataTable } from './data-table';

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
const plain = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

describe('KcDataTable', () => {
  let fixture: ComponentFixture<KcDataTable>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcDataTable] }).compileComponents();
    fixture = TestBed.createComponent(KcDataTable);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('columns', COLUMNS);
    fixture.componentRef.setInput('rows', ROWS);
  });

  const headers = () => Array.from(element.querySelectorAll<HTMLTableCellElement>('thead th'));
  const bodyRows = () =>
    Array.from(element.querySelectorAll<HTMLTableRowElement>('tr.kc-data-table__row'));
  const cells = (row: Element) =>
    Array.from(row.querySelectorAll<HTMLTableCellElement>('td.kc-data-table__cell'));
  const keys = () => bodyRows().map((r) => r.dataset['key']);
  const sortButton = (index: number) =>
    headers()[index].querySelector<HTMLButtonElement>('.kc-data-table__sort')!;
  const pagerButtons = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('.kc-data-table__page-btn'));

  it('renders the headers in column order with their alignment, aria-sort and a sort button', () => {
    fixture.detectChanges();
    expect(headers().map((h) => h.textContent?.trim())).toEqual([
      'Propietario',
      'Viajes',
      'Total',
      'Margen',
      'Fecha',
      'Estado',
    ]);
    expect(headers().map((h) => h.className)).toEqual([
      'kc-align--left',
      'kc-align--right',
      'kc-align--right',
      'kc-align--right',
      'kc-align--left',
      'kc-align--left',
    ]);
    expect(headers().every((h) => h.getAttribute('aria-sort') === 'none')).toBe(true);
    expect(element.querySelectorAll('thead .kc-data-table__sort')).toHaveLength(6);
    expect(element.classList).toContain('kc-chart');
    expect(element.classList).toContain('kc-data-table');

    fixture.componentRef.setInput('sortable', false);
    fixture.detectChanges();
    expect(element.querySelectorAll('.kc-data-table__sort')).toHaveLength(0);
    expect(headers()[0].hasAttribute('aria-sort')).toBe(false);
  });

  it('formats money, percent, date, number and badge cells with es-VE; null is an em dash', () => {
    fixture.detectChanges();
    const [first, , third] = bodyRows();
    expect(cells(first).map((c) => plain(c.textContent))).toEqual([
      'Transportes Lara',
      '12',
      'USD 1.234,50',
      '12,50%',
      '05/10/2026',
      'Over',
    ]);
    const badge = cells(first)[5].querySelector<HTMLElement>('.kc-data-table__badge')!;
    expect(badge.style.getPropertyValue('--kc-badge-color')).toBe('var(--kc-danger)');
    const empty = cells(third).slice(1);
    expect(empty.every((c) => c.textContent?.trim() === '—')).toBe(true);
    expect(empty.every((c) => c.classList.contains('kc-data-table__cell--empty'))).toBe(true);
    expect(cells(third)[5].querySelector('.kc-data-table__badge')).toBeNull();
  });

  it('marks negative numeric cells', () => {
    fixture.detectChanges();
    const second = cells(bodyRows()[1]);
    expect(plain(second[2].textContent)).toBe('USD-300,00');
    expect(second[2].classList).toContain('kc-data-table__cell--negative');
    expect(second[3].classList).toContain('kc-data-table__cell--negative');
    expect(second[1].classList).not.toContain('kc-data-table__cell--negative');
  });

  it('cycles the sort asc → desc → none on header clicks and emits each change', () => {
    const changes: DataTableSortChangeEvent[] = [];
    fixture.componentInstance.sortChange.subscribe((e) => changes.push(e));
    fixture.detectChanges();
    expect(keys()).toEqual(['a', 'b', 'c']);

    sortButton(2).click();
    fixture.detectChanges();
    expect(keys()).toEqual(['b', 'a', 'c']);
    expect(headers()[2].getAttribute('aria-sort')).toBe('ascending');
    expect(sortButton(2).textContent?.trim()).toBe('Total▴');

    sortButton(2).click();
    fixture.detectChanges();
    expect(keys()).toEqual(['a', 'b', 'c']);
    expect(headers()[2].getAttribute('aria-sort')).toBe('descending');
    expect(sortButton(2).textContent?.trim()).toBe('Total▾');

    sortButton(2).click();
    fixture.detectChanges();
    expect(headers()[2].getAttribute('aria-sort')).toBe('none');
    expect(sortButton(2).querySelector('.kc-data-table__sort-glyph')).toBeNull();
    expect(changes).toEqual([
      { key: 'total', direction: 'asc' },
      { key: 'total', direction: 'desc' },
      { key: 'total', direction: null },
    ]);
  });

  it('pages the rows, emits the 1-based page and hides the pager when everything fits', () => {
    const pages: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => pages.push(p));
    fixture.componentRef.setInput('pageSize', 2);
    fixture.detectChanges();
    expect(bodyRows()).toHaveLength(2);
    expect(element.querySelector('.kc-data-table__page-info')?.textContent?.trim()).toBe(
      '1–2 de 3',
    );
    const [prev, next] = pagerButtons();
    expect(prev.disabled).toBe(true);

    next.click();
    fixture.detectChanges();
    expect(keys()).toEqual(['c']);
    expect(element.querySelector('.kc-data-table__page-info')?.textContent?.trim()).toBe(
      '3–3 de 3',
    );
    expect(pagerButtons()[1].disabled).toBe(true);
    expect(pages).toEqual([2]);

    fixture.componentRef.setInput('pageSize', 25);
    fixture.detectChanges();
    expect(element.querySelector('.kc-data-table__pager')).toBeNull();
  });

  it('sums the total columns over every page, flags mixed currencies and hides with null', () => {
    fixture.componentRef.setInput('pageSize', 1);
    fixture.detectChanges();
    const totals = () =>
      Array.from(element.querySelectorAll<HTMLTableCellElement>('tfoot td')).map((c) =>
        plain(c.textContent),
      );
    expect(totals()).toEqual(['Total', '19', 'USD 934,50', '', '', '']);

    fixture.componentRef.setInput('rows', [
      ...ROWS,
      { id: 'd', owner: 'X', trips: 1, total: 100, currency: 'VES' },
    ]);
    fixture.detectChanges();
    const mixed = element.querySelectorAll<HTMLTableCellElement>('tfoot td')[2];
    expect(mixed.textContent?.trim()).toBe('—');
    expect(mixed.getAttribute('title')).toBe('Monedas mixtas');

    fixture.componentRef.setInput('totals', null);
    fixture.detectChanges();
    expect(element.querySelector('tfoot')).toBeNull();
  });

  it('emits rowClick with the original row and its index on click and Enter', () => {
    const clicks: ItemClickEvent<DataTableRow>[] = [];
    fixture.componentInstance.rowClick.subscribe((e) => clicks.push(e));
    fixture.detectChanges();
    const row = bodyRows()[1];
    expect(row.tabIndex).toBe(0);
    expect(row.classList).toContain('kc-data-table__row--clickable');
    row.click();
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(clicks).toEqual([
      { item: ROWS[1], index: 1 },
      { item: ROWS[1], index: 1 },
    ]);
  });

  it('shows the empty row without totals or pager, and the loading skeleton', () => {
    fixture.componentRef.setInput('rows', []);
    fixture.componentRef.setInput('emptyText', 'Sin viajes');
    fixture.componentRef.setInput('pageSize', 1);
    fixture.detectChanges();
    const empty = element.querySelector<HTMLTableCellElement>('.kc-data-table__empty td')!;
    expect(empty.textContent?.trim()).toBe('Sin viajes');
    expect(empty.getAttribute('colspan')).toBe('6');
    expect(element.querySelector('tfoot')).toBeNull();
    expect(element.querySelector('.kc-data-table__pager')).toBeNull();

    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(element.querySelector('table')).toBeNull();
    expect(element.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('exports the sorted rows as CSV with a BOM only when exportFileName is set', async () => {
    fixture.detectChanges();
    expect(element.querySelector('.kc-data-table__export')).toBeNull();

    const blobs: Blob[] = [];
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (blob: Blob) => {
      blobs.push(blob);
      return 'blob:test';
    };
    URL.revokeObjectURL = () => undefined;
    const downloads: string[] = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    };
    try {
      fixture.componentRef.setInput('exportFileName', 'viajes');
      fixture.detectChanges();
      const button = element.querySelector<HTMLButtonElement>('.kc-data-table__export')!;
      expect(button.textContent?.trim()).toBe('Exportar CSV');
      button.click();
      expect(downloads).toEqual(['viajes.csv']);
      expect(blobs[0].type).toBe('text/csv;charset=utf-8');
      // Blob.text() drops the BOM while decoding: check the raw bytes (EF BB BF).
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const text = new TextDecoder().decode(bytes.slice(3));
      expect(text.split('\r\n')[0]).toBe('Propietario,Viajes,Total,Margen,Fecha,Estado');
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = click;
    }
  });

  it('toggles the sticky and dense root classes', () => {
    fixture.detectChanges();
    expect(element.classList).toContain('kc-data-table--sticky');
    expect(element.classList).not.toContain('kc-data-table--dense');
    fixture.componentRef.setInput('stickyHeader', false);
    fixture.componentRef.setInput('dense', true);
    fixture.detectChanges();
    expect(element.classList).not.toContain('kc-data-table--sticky');
    expect(element.classList).toContain('kc-data-table--dense');
  });
});
