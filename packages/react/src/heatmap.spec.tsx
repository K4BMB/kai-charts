import { fireEvent, render } from '@testing-library/react';
import { vi } from 'vitest';
import { Heatmap } from './heatmap';

const days = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const stations = [
  'Estación 1',
  'Estación 2',
  'Estación 3',
  'Estación 4',
  'Estación 5',
  'Estación 6',
];
const data = stations.map((_, r) =>
  days.map((_, c) => (r >= 4 && c < 3 ? 3 : r === 3 && c === 1 ? 1 : r === 5 && c === 5 ? 2 : 0)),
);
const details = data.map((row) => row.map(() => null as string | null));
details[3][1] = 'Faltan 7 trámites';
const categories = [
  { value: 0, label: 'Cuadra', tone: 'success' as const },
  { value: 1, label: 'Descuadre', tone: 'danger' as const, symbol: '!' },
  { value: 2, label: 'Sin cierre', tone: 'warning' as const },
  { value: 3, label: 'Sin actividad', tone: 'neutral' as const },
];

function status(onCellClick = vi.fn()) {
  return render(
    <Heatmap
      rows={stations}
      columns={days}
      data={data}
      categories={categories}
      rowGroups={[
        { label: 'Jornada Norte', rows: 4 },
        { label: 'Jornada Sur', rows: 2 },
      ]}
      details={details}
      today={7}
      partialFrom={7}
      rowTotals
      columnTotals
      showTable
      label="Cuadre diario"
      onCellClick={onCellClick}
    />,
  );
}

describe('Heatmap (C10 / R14)', () => {
  it('draws the matrix with groups, symbols, totals, legend, today and partial', () => {
    const { container: m } = status();
    expect(m.querySelectorAll('.kc-heatmap__cell')).toHaveLength(48);
    expect(m.querySelectorAll('.kc-heatmap__group th')).toHaveLength(2);
    const bad = m.querySelector<HTMLElement>('.kc-heatmap__cell[data-row="3"][data-col="1"]')!;
    expect(bad.textContent).toBe('!');
    expect(bad.getAttribute('aria-label')).toBe(
      'Estación 4 · 8 dic = Descuadre. Faltan 7 trámites',
    );
    expect(m.querySelectorAll('.kc-heatmap__cell--partial')).toHaveLength(6);
    expect(m.querySelectorAll('.kc-heatmap__cell--today')).toHaveLength(6);
    expect(m.querySelectorAll('.kc-heatmap__legend-item')).toHaveLength(5);
    const totals = Array.from(m.querySelectorAll('[data-kc-part="row-total"]')).map(
      (t) => t.textContent,
    );
    expect(totals[3]).toBe('1 descuadre');
    expect(m.querySelectorAll('[data-kc-part="column-total"]')).toHaveLength(8);
    const table = m.querySelector('.kc-table')!;
    expect(table.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(table.querySelectorAll('thead th')).toHaveLength(9);
    expect(table.querySelectorAll('tbody tr')[3].querySelectorAll('td')[1].textContent).toBe(
      'Descuadre',
    );
  });

  it('roving tabindex: one tab stop, arrows move and never leave, Enter emits, tooltip on focus', () => {
    const onCellClick = vi.fn();
    const { container: m } = status(onCellClick);
    expect(m.querySelectorAll('.kc-heatmap__cell[tabindex="0"]')).toHaveLength(1);
    const first = m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-r="0"][data-c="0"]')!;
    fireEvent.focus(first);
    expect(m.querySelector('.kc-tooltip')?.textContent).toContain('Estación 1 · 7 dic');
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(first.getAttribute('tabindex')).toBe('0');
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    const second = m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-r="0"][data-c="1"]')!;
    expect(second.getAttribute('tabindex')).toBe('0');
    expect(first.getAttribute('tabindex')).toBe('-1');
    fireEvent.keyDown(second, { key: 'ArrowDown' });
    const third = m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-r="1"][data-c="1"]')!;
    expect(third.getAttribute('tabindex')).toBe('0');
    fireEvent.keyDown(third, { key: 'Enter' });
    expect(onCellClick).toHaveBeenCalledWith(
      expect.objectContaining({
        row: 1,
        col: 1,
        value: 0,
        rowLabel: 'Estación 2',
        colLabel: '8 dic',
      }),
    );
    expect(onCellClick.mock.calls[0][0].category.label).toBe('Cuadra');
  });

  it('sequential: value labels, low-count hatch with its tooltip, rowSort and gradient legend', () => {
    const { container: m } = render(
      <>
        <Heatmap
          className="pct"
          rows={['Oficina 01', 'Oficina 02']}
          columns={['S1', 'S2']}
          data={[
            [5, 25],
            [0, 12],
          ]}
          counts={[
            [100, 2],
            [80, 90],
          ]}
          minCount={30}
          valueFormat={(v) => `${v} %`}
          cellLabel
          rowSort="total-desc"
        />
        <Heatmap className="empty" rows={[]} columns={[]} data={[]} />
      </>,
    );
    const rows = Array.from(m.querySelectorAll('.pct [data-kc-part="row-header"]')).map(
      (r) => r.textContent,
    );
    expect(rows).toEqual(['Oficina 01', 'Oficina 02']);
    const low = m.querySelector<HTMLButtonElement>('.pct .kc-heatmap__cell--low')!;
    expect(low.textContent).toBe('25 %');
    fireEvent.mouseEnter(low);
    expect(m.querySelector('.pct .kc-tooltip')?.textContent).toContain('n = 2 (poca muestra)');
    expect(m.querySelector('.pct .kc-heatmap__gradient')?.textContent).toContain('0 %');
    expect(m.querySelector('.pct .kc-heatmap__gradient')?.textContent).toContain('25 %');
    expect(m.querySelector('.empty .kc-state--empty')).not.toBeNull();
  });
});
