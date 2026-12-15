import { TestBed } from '@angular/core/testing';
import type { DataTableColumn, DataTableRow } from 'kai-charts-core';
import { KcDataTable } from './data-table';

const ROWS: DataTableRow[] = [
  ...Array.from({ length: 60 }, (_, i) => ({
    id: i + 1,
    office: `Oficina ${String(i + 1).padStart(2, '0')}`,
    received: (i + 1) * 10,
  })),
  { id: 61, office: 'San José de Ejemplo', received: 500 },
];
const COLUMNS: DataTableColumn[] = [
  { key: 'office', header: 'Oficina' },
  { key: 'received', header: 'Recibidas', type: 'number', total: true },
];

async function mount(inputs: Record<string, unknown>) {
  await TestBed.configureTestingModule({ imports: [KcDataTable] }).compileComponents();
  const fixture = TestBed.createComponent(KcDataTable);
  fixture.componentRef.setInput('columns', COLUMNS);
  fixture.componentRef.setInput('rows', ROWS);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function type(fixture: { detectChanges(): void }, box: HTMLInputElement, text: string) {
  box.value = text;
  box.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

const bodyRows = (root: HTMLElement) => root.querySelectorAll('tbody tr.kc-data-table__row');
const pageInfo = (root: HTMLElement) =>
  root.querySelector('.kc-data-table__page-info')?.textContent?.trim();

describe('KcDataTable search (R9)', () => {
  it('criterion 7: without searchable there is no box and no toolbar', async () => {
    const host = (await mount({})).nativeElement as HTMLElement;
    expect(host.querySelector('.kc-data-table__toolbar')).toBeNull();
    expect(host.querySelector('input')).toBeNull();
  });

  it('criteria 1 and 5: «oficina 1» leaves 11 rows, the pager counts them and it is announced', async () => {
    const fixture = await mount({ pageSize: 20, searchable: true });
    const host = fixture.nativeElement as HTMLElement;
    const changes: string[] = [];
    fixture.componentInstance.searchChange.subscribe((text) => changes.push(text));
    const box = host.querySelector<HTMLInputElement>('input.kc-data-table__search')!;
    expect(box.type).toBe('search');
    expect(box.getAttribute('aria-label')).toBe('Buscar en la tabla');
    expect(box.placeholder).toBe('Buscar…');
    expect(box.getAttribute('data-kc-part')).toBe('search');
    host.querySelectorAll<HTMLButtonElement>('.kc-data-table__page-btn')[1].click();
    fixture.detectChanges();
    expect(pageInfo(host)).toBe('21–40 de 61');
    type(fixture, box, 'oficina 1');
    expect(changes).toEqual(['oficina 1']);
    expect(bodyRows(host)).toHaveLength(11);
    expect(pageInfo(host)).toBe('1–11 de 11 (de 61 filas)');
    const status = host.querySelector('.kc-data-table__status')!;
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent?.trim()).toBe('11 resultados');
    expect(host.querySelector('tfoot td')!.textContent?.trim()).toBe('Total de lo encontrado');
  });

  it('criterion 3 and point 4: no results, «Limpiar» and Esc bring every row back on page 1', async () => {
    const fixture = await mount({ pageSize: 20, searchable: true });
    const host = fixture.nativeElement as HTMLElement;
    const box = host.querySelector<HTMLInputElement>('.kc-data-table__search')!;
    type(fixture, box, 'xyz');
    const empty = host.querySelector('[data-kc-part="no-results"]')!;
    expect(empty.textContent).toContain('Sin resultados para "xyz"');
    expect(host.querySelector('.kc-data-table__pager')).toBeNull();
    host.querySelector<HTMLButtonElement>('[data-kc-part="clear-search"]')!.click();
    fixture.detectChanges();
    expect(box.value).toBe('');
    expect(document.activeElement).toBe(box);
    expect(bodyRows(host)).toHaveLength(20);
    expect(pageInfo(host)).toBe('1–20 de 61');
    type(fixture, box, 'san jose');
    expect(bodyRows(host)).toHaveLength(1);
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(box.value).toBe('');
    expect(bodyRows(host)).toHaveLength(20);
  });

  it('point 8: a controlled search filters without the box and follows the input', async () => {
    const fixture = await mount({ pageSize: 20, search: 'san jose' });
    const host = fixture.nativeElement as HTMLElement;
    expect(bodyRows(host)).toHaveLength(1);
    fixture.componentRef.setInput('search', '');
    fixture.detectChanges();
    expect(bodyRows(host)).toHaveLength(20);
  });

  it('point 6: highlightMatches marks the start of the words', async () => {
    const host = (await mount({ searchable: true, highlightMatches: true, search: 'san jos' }))
      .nativeElement as HTMLElement;
    const marks = Array.from(host.querySelectorAll('mark[data-kc-part="match"]'));
    expect(marks.map((m) => m.textContent)).toEqual(['San', 'Jos']);
    expect(host.querySelector('tbody td')!.textContent?.trim()).toBe('San José de Ejemplo');
  });

  it('the export event carries the search and the rows it left', async () => {
    const fixture = await mount({ searchable: true, exportMode: 'event' });
    const host = fixture.nativeElement as HTMLElement;
    const events: { search: string; rows: unknown[] }[] = [];
    fixture.componentInstance.exportRequest.subscribe((e) => events.push(e));
    type(fixture, host.querySelector<HTMLInputElement>('.kc-data-table__search')!, 'oficina 0');
    host.querySelector<HTMLButtonElement>('[data-kc-part="export-button"]')!.click();
    expect(events[0].search).toBe('oficina 0');
    // «0» starts 01 … 09.
    expect(events[0].rows).toHaveLength(9);
  });
});

describe('KcDataTable bar under the number (R10)', () => {
  const columns: DataTableColumn[] = [
    { key: 'office', header: 'Oficina' },
    {
      key: 'progress',
      header: 'Avance',
      type: 'percent',
      decimals: 1,
      bar: true,
      toneFor: (v) => (v === null ? undefined : v < 50 ? 'danger' : v < 80 ? 'warning' : 'success'),
    },
  ];
  const rows = [95, 60, 47, 12, 0.6, 0, null].map((progress, i) => ({
    id: i,
    office: `O${i}`,
    progress,
  }));

  it('draws a decorative bar under the number; 0.6 is visible, 0 has no fill, null is hidden', async () => {
    const host = (await mount({ columns, rows, pageSize: null })).nativeElement as HTMLElement;
    const cells = Array.from(host.querySelectorAll<HTMLElement>('td[data-kc-column="progress"]'));
    const bars = cells.map((td) => td.querySelector<HTMLElement>('[data-kc-part="cell-bar"]')!);
    expect(bars.every((b) => b.getAttribute('aria-hidden') === 'true')).toBe(true);
    const fills = bars.map((b) => b.querySelector<HTMLElement>('.kc-data-table__cell-bar-fill'));
    expect(fills.map((f) => f?.style.width ?? null)).toEqual([
      '95%',
      '60%',
      '47%',
      '12%',
      '0.6%',
      null,
      null,
    ]);
    expect(bars[6].classList.contains('kc-data-table__cell-bar--hidden')).toBe(true);
    expect(bars[0].style.getPropertyValue('--kc-cell-bar-color')).toContain('--kc-success');
    expect(bars[2].style.getPropertyValue('--kc-cell-bar-color')).toContain('--kc-danger');
    expect(cells[0].textContent?.trim()).toBe('95,0%');
  });

  it('criterion 5: without bar no cell has one', async () => {
    const host = (await mount({})).nativeElement as HTMLElement;
    expect(host.querySelector('[data-kc-part="cell-bar"]')).toBeNull();
  });
});
