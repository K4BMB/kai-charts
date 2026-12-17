import { fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { DataTable } from './data-table';

const ROWS = Array.from({ length: 12 }, (_, i) => ({
  id: `p${i + 1}`,
  name: `Pieza ${String(i + 1).padStart(2, '0')}`,
  used: (i * 17) % 120,
  quota: 100,
  warnAt: 80,
  state: i % 3 === 0 ? 'danger' : i % 3 === 1 ? 'warning' : 'success',
}));
const COLUMNS = [
  { key: 'name', header: 'Pieza' },
  {
    key: 'used',
    header: 'Consumo',
    type: 'progress' as const,
    progress: { max: 'quota', marker: 'warnAt', colorBy: 'state' },
  },
];

function Host() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <output>{selected ?? ''}</output>
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        selectedKey={selected}
        pageSize={5}
        sortable
        onRowClick={(row) => setSelected(String(row.id))}
      />
    </>
  );
}

describe('data table: selected row and progress column (Fleto §13, §11)', () => {
  const selectedRows = (el: HTMLElement) => el.querySelectorAll('.kc-data-table__row--selected');

  it('marks the clicked row by key (class + aria-selected) and keeps it when sorting and paging', () => {
    const { container } = render(<Host />);
    expect(selectedRows(container)).toHaveLength(0);
    fireEvent.click(container.querySelectorAll('[data-kc-part="row"]')[1]);
    expect(container.querySelector('output')?.textContent).toBe('p2');
    expect(selectedRows(container)).toHaveLength(1);
    const row = selectedRows(container)[0];
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(row.getAttribute('data-key')).toBe('p2');
    const sortButtons = container.querySelectorAll<HTMLButtonElement>(
      '[data-kc-part="sort-button"]',
    );
    fireEvent.click(sortButtons[sortButtons.length - 1]);
    const marked = Array.from(container.querySelectorAll('[data-kc-part="row"]')).filter((r) =>
      r.classList.contains('kc-data-table__row--selected'),
    );
    expect(marked.map((r) => r.getAttribute('data-key'))).toEqual(
      container.querySelector('[data-key="p2"]') ? ['p2'] : [],
    );
    fireEvent.click(container.querySelectorAll('[data-kc-part="page-button"]')[1]);
    const onPage2 = container.querySelector('[data-key="p2"]') !== null;
    expect(selectedRows(container)).toHaveLength(onPage2 ? 1 : 0);
    expect(container.querySelector('output')?.textContent).toBe('p2');
  });

  it('isRowSelected wins over selectedKey', () => {
    const { container } = render(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        selectedKey="p1"
        isRowSelected={(row) => row.id === 'p3'}
      />,
    );
    expect(selectedRows(container)[0].getAttribute('data-key')).toBe('p3');
  });

  it('progress cells: bar, warning tick, tone per row and the number at the right', () => {
    const { container } = render(<DataTable columns={COLUMNS} rows={ROWS} />);
    const cell = container.querySelector<HTMLElement>('[data-kc-part="progress"]')!;
    expect(cell.getAttribute('role')).toBe('img');
    expect(cell.getAttribute('aria-label')).toBe('0 de 100');
    expect(cell.querySelector('.kc-data-table__progress-text')?.textContent).toBe('0');
    const third = container.querySelectorAll<HTMLElement>('[data-kc-part="progress"]')[2];
    expect(third.querySelector<HTMLElement>('.kc-data-table__progress-fill')!.style.width).toBe(
      '34%',
    );
    expect(third.querySelector<HTMLElement>('.kc-data-table__progress-marker')!.style.left).toBe(
      '80%',
    );
    expect(
      third
        .querySelector<HTMLElement>('.kc-data-table__progress-track')!
        .style.getPropertyValue('--kc-progress-color'),
    ).toContain('--kc-success');
  });
});
