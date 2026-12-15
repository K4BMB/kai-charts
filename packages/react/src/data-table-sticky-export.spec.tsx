import { fireEvent, render } from '@testing-library/react';
import type { DataTableColumn, DataTableExportEvent, DataTableRow } from 'kai-charts-core';
import { vi } from 'vitest';
import { DataTable } from './data-table';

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

const cells = (root: HTMLElement, selector: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

describe('data table: fixed columns and export (R7, R8)', () => {
  it('stickyColumns=1 fixes the first header, body and totals cells', () => {
    const { container } = render(<DataTable columns={COLUMNS} rows={ROWS} stickyColumns={1} />);
    const root = container.querySelector('.kc-data-table')!;
    expect(root.classList.contains('kc-data-table--sticky-columns')).toBe(true);
    for (const selector of ['thead th', 'tbody tr:first-child td', 'tfoot td']) {
      const [first, second] = cells(container, selector);
      expect(first.className).toContain(
        'kc-data-table__cell--sticky kc-data-table__cell--sticky-last',
      );
      // data-kc-part is a list of parts, like the `part` attribute: match with ~=.
      expect(first.dataset['kcPart']!.split(' ')).toContain('sticky-cell');
      expect(first.style.left).toBe('0px');
      expect(second.className).not.toContain('sticky');
      expect(second.dataset['kcPart']!.split(' ')).not.toContain('sticky-cell');
    }
    expect(
      container.querySelector<HTMLElement>('.kc-data-table__scroll')!.style
        .scrollPaddingInlineStart,
    ).toBe('0px');
  });

  it('a fixed wrap column with maxWidth takes it as its width', () => {
    const { container } = render(<DataTable columns={COLUMNS} rows={ROWS} stickyColumns={1} />);
    expect(container.querySelector<HTMLElement>('thead th')!.style.minWidth).toBe('9rem');
    const { container: plain } = render(<DataTable columns={COLUMNS} rows={ROWS} />);
    expect(plain.querySelector<HTMLElement>('thead th')!.style.minWidth).toBe('');
  });

  it('without stickyColumns nothing changes in the DOM', () => {
    const { container } = render(<DataTable columns={COLUMNS} rows={ROWS} />);
    expect(container.querySelector('.kc-data-table--sticky-columns')).toBeNull();
    expect(container.querySelector('[data-kc-part~="sticky-cell"]')).toBeNull();
    expect(container.querySelector('.kc-data-table__cell--sticky')).toBeNull();
    expect(container.querySelector('.kc-data-table__scroll')!.getAttribute('style')).toBeNull();
  });

  it('exportMode="event" shows the button and hands the visible rows to the app', () => {
    const onExportRequest = vi.fn<(event: DataTableExportEvent) => void>();
    const create = vi.spyOn(URL, 'createObjectURL');
    const { container } = render(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        exportMode="event"
        onExportRequest={onExportRequest}
      />,
    );
    fireEvent.click(container.querySelector('thead th:nth-child(2) button')!); // Recibidas asc
    fireEvent.click(container.querySelector('.kc-data-table__export')!);
    expect(create).not.toHaveBeenCalled();
    const event = onExportRequest.mock.calls[0][0];
    expect(event.rows.map((r) => r['id'])).toEqual(['b', 'a']);
    expect(event.sort).toEqual({ key: 'recibidas', direction: 'asc' });
    expect(event.search).toBe('');
    create.mockRestore();
  });

  it('exportPreset="excel-es" downloads `;` and `,` after the BOM', async () => {
    const blobs: Blob[] = [];
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (blob: Blob) => (blobs.push(blob), 'blob:kc-test');
    URL.revokeObjectURL = () => undefined;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    try {
      const { container } = render(
        <DataTable
          columns={COLUMNS}
          rows={ROWS}
          exportFileName="oficinas"
          exportPreset="excel-es"
        />,
      );
      fireEvent.click(container.querySelector('.kc-data-table__export')!);
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const lines = new TextDecoder().decode(bytes.slice(3)).split('\r\n');
      expect(lines[1]).toBe('Unidad de Registro Civil Hospital Central de Ejemplo;1000;600;60,5');
      expect(lines[2]).toBe('"Unidad ""Centro""; Sede 2";10;4;40');
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      click.mockRestore();
    }
  });
});
