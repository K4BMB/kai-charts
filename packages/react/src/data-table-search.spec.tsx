import { act, fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DataTableColumn, DataTableRow } from 'kai-charts-core';
import { DataTable } from './data-table';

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

const bodyRows = (root: HTMLElement) => root.querySelectorAll('tbody tr.kc-data-table__row');
const pageInfo = (root: HTMLElement) =>
  root.querySelector('.kc-data-table__page-info')?.textContent?.trim();

describe('data table search (R9)', () => {
  it('criterion 7: without searchable there is no box and no toolbar', () => {
    const { container } = render(<DataTable columns={COLUMNS} rows={ROWS} />);
    expect(container.querySelector('.kc-data-table__toolbar')).toBeNull();
    expect(container.querySelector('input')).toBeNull();
  });

  it('criteria 1 and 5: «oficina 1» leaves 11 rows, the pager counts them and it is announced', () => {
    const onSearchChange = vi.fn();
    const { container } = render(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        pageSize={20}
        searchable
        onSearchChange={onSearchChange}
      />,
    );
    const box = container.querySelector<HTMLInputElement>('input.kc-data-table__search')!;
    expect(box.type).toBe('search');
    expect(box.getAttribute('aria-label')).toBe('Buscar en la tabla');
    expect(box.placeholder).toBe('Buscar…');
    expect(box.dataset['kcPart']).toBe('search');
    // On page 2 first: the search goes back to page 1.
    fireEvent.click(container.querySelectorAll<HTMLButtonElement>('.kc-data-table__page-btn')[1]);
    expect(pageInfo(container)).toBe('21–40 de 61');
    fireEvent.change(box, { target: { value: 'oficina 1' } });
    expect(onSearchChange).toHaveBeenLastCalledWith('oficina 1');
    expect(bodyRows(container)).toHaveLength(11);
    expect(pageInfo(container)).toBe('1–11 de 11 (de 61 filas)');
    const status = container.querySelector('.kc-data-table__status')!;
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toBe('11 resultados');
    expect(container.querySelector('tfoot td')!.textContent).toBe('Total de lo encontrado');
  });

  it('criterion 3 and point 4: no results, «Limpiar» and Esc bring every row back on page 1', () => {
    const { container } = render(
      <DataTable columns={COLUMNS} rows={ROWS} pageSize={20} searchable />,
    );
    const box = container.querySelector<HTMLInputElement>('.kc-data-table__search')!;
    fireEvent.change(box, { target: { value: 'xyz' } });
    const empty = container.querySelector('[data-kc-part="no-results"]')!;
    expect(empty.textContent).toContain('Sin resultados para "xyz"');
    expect(container.querySelector('.kc-data-table__pager')).toBeNull();
    fireEvent.click(container.querySelector('[data-kc-part="clear-search"]')!);
    expect(box.value).toBe('');
    expect(document.activeElement).toBe(box);
    expect(bodyRows(container)).toHaveLength(20);
    expect(pageInfo(container)).toBe('1–20 de 61');
    fireEvent.change(box, { target: { value: 'san jose' } });
    expect(bodyRows(container)).toHaveLength(1);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(box.value).toBe('');
    expect(bodyRows(container)).toHaveLength(20);
  });

  it('point 8: a controlled search filters without the box and follows the prop', () => {
    const { container, rerender } = render(
      <DataTable columns={COLUMNS} rows={ROWS} pageSize={20} search="san jose" />,
    );
    expect(bodyRows(container)).toHaveLength(1);
    rerender(<DataTable columns={COLUMNS} rows={ROWS} pageSize={20} search="" />);
    expect(bodyRows(container)).toHaveLength(20);
  });

  it('point 6: highlightMatches marks the start of the words', () => {
    const { container } = render(
      <DataTable columns={COLUMNS} rows={ROWS} searchable highlightMatches search="san jos" />,
    );
    const marks = Array.from(container.querySelectorAll('mark[data-kc-part="match"]'));
    expect(marks.map((m) => m.textContent)).toEqual(['San', 'Jos']);
    expect(container.querySelector('tbody td')!.textContent).toBe('San José de Ejemplo');
  });

  it('the export event carries the search and the rows it left', () => {
    const onExportRequest = vi.fn();
    const { container } = render(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        searchable
        exportMode="event"
        onExportRequest={onExportRequest}
      />,
    );
    act(() => {
      fireEvent.change(container.querySelector('.kc-data-table__search')!, {
        target: { value: 'oficina 0' },
      });
    });
    fireEvent.click(container.querySelector('[data-kc-part="export-button"]')!);
    const event = onExportRequest.mock.calls[0][0];
    expect(event.search).toBe('oficina 0');
    // «0» starts 01 … 09.
    expect(event.rows).toHaveLength(9);
  });
});

describe('bar under the number (R10)', () => {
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

  it('draws a decorative bar under the number; 0.6 is visible, 0 has no fill, null is hidden', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} pageSize={null} />);
    const cells = Array.from(
      container.querySelectorAll<HTMLElement>('td[data-kc-column="progress"]'),
    );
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
    // The cell still says the number.
    expect(cells[0].textContent).toBe('95,0%');
  });

  it('criterion 5: without bar no cell has one', () => {
    const { container } = render(<DataTable columns={COLUMNS} rows={ROWS.slice(0, 3)} />);
    expect(container.querySelector('[data-kc-part="cell-bar"]')).toBeNull();
  });
});
