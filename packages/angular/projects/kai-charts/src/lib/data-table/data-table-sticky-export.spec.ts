import { TestBed } from '@angular/core/testing';
import type { DataTableColumn, DataTableExportEvent, DataTableRow } from 'kai-charts-core';
import { KcDataTable } from './data-table';

const COLUMNS: DataTableColumn[] = [
  { key: 'oficina', header: 'Oficina', wrap: true, maxWidth: '9rem' },
  { key: 'recibidas', header: 'Recibidas', type: 'number', total: true },
  { key: 'finalizadas', header: 'Finalizadas', type: 'number', total: true },
  { key: 'avance', header: 'Avance', type: 'percent', decimals: 1 },
];
const ROWS: DataTableRow[] = [
  {
    id: 'a',
    oficina: 'Unidad de Registro Civil Hospital Central de Ejemplo',
    recibidas: 1000,
    finalizadas: 600,
    avance: 60.5,
  },
  { id: 'b', oficina: 'Unidad "Centro"; Sede 2', recibidas: 10, finalizadas: 4, avance: 40 },
];

describe('data table: fixed columns and export (R7, R8)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcDataTable] }).compileComponents();
  });

  async function mount(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(KcDataTable);
    fixture.componentRef.setInput('columns', COLUMNS);
    fixture.componentRef.setInput('rows', ROWS);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('stickyColumns=1 fixes the first header, body and totals cells', async () => {
    const host = (await mount({ stickyColumns: '1' })).nativeElement as HTMLElement;
    expect(host.classList.contains('kc-data-table--sticky-columns')).toBe(true);
    for (const selector of ['thead th', 'tbody tr:first-child td', 'tfoot td']) {
      const [first, second] = Array.from(host.querySelectorAll<HTMLElement>(selector));
      expect(first.classList.contains('kc-data-table__cell--sticky')).toBe(true);
      expect(first.classList.contains('kc-data-table__cell--sticky-last')).toBe(true);
      // data-kc-part is a list of parts, like the `part` attribute: match with ~=.
      expect(first.getAttribute('data-kc-part')!.split(' ')).toContain('sticky-cell');
      expect(first.style.left).toBe('0px');
      expect(second.className).not.toContain('sticky');
      expect(second.getAttribute('data-kc-part')!.split(' ')).not.toContain('sticky-cell');
    }
    const scroll = host.querySelector<HTMLElement>('.kc-data-table__scroll')!;
    expect(scroll.style.getPropertyValue('scroll-padding-inline-start')).toBe('0px');
  });

  it('a fixed wrap column with maxWidth takes it as its width', async () => {
    const fixed = (await mount({ stickyColumns: 1 })).nativeElement as HTMLElement;
    expect(fixed.querySelector<HTMLElement>('thead th')!.style.minWidth).toBe('9rem');
    const plain = (await mount({})).nativeElement as HTMLElement;
    expect(plain.querySelector<HTMLElement>('thead th')!.style.minWidth).toBe('');
  });

  it('without stickyColumns nothing changes in the DOM', async () => {
    const host = (await mount({})).nativeElement as HTMLElement;
    expect(host.classList.contains('kc-data-table--sticky-columns')).toBe(false);
    expect(host.querySelector('[data-kc-part~="sticky-cell"]')).toBeNull();
    expect(host.querySelector('.kc-data-table__cell--sticky')).toBeNull();
    expect(host.querySelector('.kc-data-table__scroll')!.getAttribute('style')).toBeNull();
  });

  it('exportMode="event" shows the button and hands the visible rows to the app', async () => {
    const fixture = await mount({ exportMode: 'event' });
    const events: DataTableExportEvent[] = [];
    fixture.componentInstance.exportRequest.subscribe((e) => events.push(e));
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('thead th:nth-child(2) button')!.click();
    fixture.detectChanges();
    const create = URL.createObjectURL;
    let created = 0;
    URL.createObjectURL = () => (created++, 'blob:kc-test');
    try {
      host.querySelector<HTMLButtonElement>('.kc-data-table__export')!.click();
    } finally {
      URL.createObjectURL = create;
    }
    expect(created).toBe(0);
    expect(events[0].rows.map((r) => r['id'])).toEqual(['b', 'a']);
    expect(events[0].sort).toEqual({ key: 'recibidas', direction: 'asc' });
    expect(events[0].search).toBe('');
  });

  it('exportPreset="excel-es" downloads `;` and `,` after the BOM', async () => {
    const fixture = await mount({ exportFileName: 'oficinas', exportPreset: 'excel-es' });
    const blobs: Blob[] = [];
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (blob: Blob) => (blobs.push(blob), 'blob:kc-test');
    URL.revokeObjectURL = () => undefined;
    HTMLAnchorElement.prototype.click = () => undefined;
    try {
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('.kc-data-table__export')!
        .click();
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const lines = new TextDecoder().decode(bytes.slice(3)).split('\r\n');
      expect(lines[1]).toBe('Unidad de Registro Civil Hospital Central de Ejemplo;1000;600;60,5');
      expect(lines[2]).toBe('"Unidad ""Centro""; Sede 2";10;4;40');
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = click;
    }
  });
});
