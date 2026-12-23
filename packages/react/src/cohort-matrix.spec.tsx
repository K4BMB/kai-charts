import { fireEvent, render } from '@testing-library/react';
import type { CohortRow } from 'kai-charts-core';
import { CohortMatrix, type CohortMatrixProps } from './cohort-matrix';
import { Heatmap, type HeatmapCellEvent } from './heatmap';

/** 8 cohorts, 8 periods: a full lower-left triangle (28 structural cells upper-right). */
const COHORTS: CohortRow[] = [
  { label: '2019-1', size: 128, values: [100, 88, 80, 74, 70, 66, 63, 60] },
  { label: '2019-2', size: 140, values: [100, 90, 82, 76, 71, 68, 64] },
  { label: '2020-1', size: 115, values: [100, 86, 78, 71, 67, 63] },
  { label: '2020-2', size: 132, values: [100, 89, 81, 75, 70] },
  { label: '2021-1', size: 150, values: [100, 91, 84, 78] },
  { label: '2021-2', size: 121, values: [100, 87, 79] },
  { label: '2022-1', size: 138, values: [100, 92] },
  { label: '2022-2', size: 144, values: [100] },
];

describe('CohortMatrix', () => {
  let element: HTMLElement;

  function mount(props: Partial<CohortMatrixProps> = {}) {
    const result = render(<CohortMatrix cohorts={COHORTS} {...props} />);
    element = result.container;
    return result;
  }

  const cells = () => Array.from(element.querySelectorAll<HTMLElement>('[data-kc-part="cell"]'));
  const structural = () =>
    cells().filter((c) => c.classList.contains('kc-heatmap__cell--structural'));
  const real = () => cells().filter((c) => !c.classList.contains('kc-heatmap__cell--structural'));
  const cellAt = (r: number, c: number) =>
    element.querySelector<HTMLElement>(`[data-kc-part="cell"][data-r="${r}"][data-c="${c}"]`)!;

  it('draws rows × columns cells with 28 structural ones in the upper-right triangle', () => {
    mount();
    expect(element.querySelector('.kc-heatmap')).not.toBeNull();
    expect(cells()).toHaveLength(8 * 8);
    expect(structural()).toHaveLength(28);
    expect(real()).toHaveLength(36);
    // Row 2022-2 knows only P0: the other 7 are structural.
    expect(cellAt(7, 0).classList.contains('kc-heatmap__cell--structural')).toBe(false);
    expect(cellAt(7, 1).classList.contains('kc-heatmap__cell--structural')).toBe(true);
    expect(cellAt(0, 7).classList.contains('kc-heatmap__cell--structural')).toBe(false);
  });

  it('structural cells have the class, no fill, no text, no tooltip and no click', () => {
    const onCellClick = vi.fn();
    mount({ onCellClick });
    const cell = cellAt(7, 7);
    expect(cell.tagName).toBe('SPAN');
    expect(cell.style.background).toBe('');
    expect(cell.textContent).toBe('');
    expect(cell.classList.contains('kc-heatmap__cell--clickable')).toBe(false);
    fireEvent.mouseEnter(cell);
    expect(element.querySelector('[data-kc-part="tooltip"]')).toBeNull();
    fireEvent.click(cell);
    expect(onCellClick).not.toHaveBeenCalled();
    // A real cell has a fill and the percent printed inside (preset `cohort`).
    const first = cellAt(0, 0);
    expect(first.tagName).toBe('BUTTON');
    expect(first.style.background).not.toBe('');
    expect(first.textContent).toBe('100 %');
    expect(cellAt(2, 3).textContent).toBe('71 %');
  });

  it('prints the cohort size as a row subtitle («n = 128»)', () => {
    mount();
    const subtitles = Array.from(
      element.querySelectorAll<HTMLElement>('[data-kc-part="row-subtitle"]'),
    );
    expect(subtitles).toHaveLength(8);
    expect(subtitles[0].classList.contains('kc-heatmap__row-subtitle')).toBe(true);
    expect(subtitles[0].textContent).toBe('n = 128');
    const header = element.querySelector<HTMLElement>('[data-kc-part="row-header"]')!;
    expect(header.textContent).toBe('2019-1n = 128');
    expect(header.title).toBe('2019-1');
  });

  it('uses the column labels given and «P0»… by default', () => {
    mount();
    const labels = () =>
      Array.from(element.querySelectorAll('[data-kc-part="column-header"]')).map(
        (el) => el.textContent,
      );
    expect(labels()).toEqual(['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']);
    mount({ columnLabels: ['Ingreso', '+1', '+2', '+3', '+4', '+5', '+6', '+7'] });
    expect(labels().slice(0, 2)).toEqual(['Ingreso', '+1']);
  });

  it('emits onCellClick with the input indices, value and labels of a real cell', () => {
    const onCellClick = vi.fn();
    mount({ onCellClick });
    fireEvent.click(cellAt(2, 3));
    expect(onCellClick).toHaveBeenCalledTimes(1);
    const event = onCellClick.mock.calls[0][0] as HeatmapCellEvent;
    expect(event).toEqual({
      row: 2,
      col: 3,
      value: 71,
      rowLabel: '2020-1',
      colLabel: 'P3',
      category: null,
    });
    // Enter on a focused cell emits too.
    fireEvent.keyDown(cellAt(0, 0), { key: 'Enter' });
    expect(onCellClick).toHaveBeenCalledTimes(2);
  });

  it('converts counts to percentages of the cohort size with mode="count"', () => {
    mount({
      cohorts: [
        { label: 'A', size: 200, values: [200, 150, 100] },
        { label: 'B', size: 50, values: [50, 25] },
      ],
      mode: 'count',
    });
    expect(cellAt(0, 1).textContent).toBe('75 %');
    expect(cellAt(1, 1).textContent).toBe('50 %');
    expect(structural()).toHaveLength(1);
  });

  it('mirror table shows «—» in structural cells and the percent elsewhere; no totals', () => {
    mount({ showTable: true, label: 'Retención' });
    const table = element.querySelector<HTMLElement>('[data-kc-part="mirror-table"]')!;
    expect(table).not.toBeNull();
    const lastRow = Array.from(table.querySelectorAll('tbody tr')).at(-1)!;
    const texts = Array.from(lastRow.querySelectorAll('td')).map((td) => td.textContent);
    expect(texts).toEqual(['100 %', '—', '—', '—', '—', '—', '—', '—']);
    expect(element.querySelector('[data-kc-part="row-total"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="column-total"]')).toBeNull();
    // The gradient legend of the sequential scale spans 0–100 %.
    expect(element.querySelector('.kc-heatmap__gradient')?.textContent).toContain('100 %');
  });

  it('shows the loading and empty states', () => {
    mount({ loading: true });
    expect(element.querySelector('[data-kc-part="loading"]')).not.toBeNull();
    mount({ cohorts: [] });
    expect(element.querySelector('[data-kc-part="empty"]')).not.toBeNull();
    expect(cells()).toHaveLength(0);
  });

  it('Heatmap accepts preset, rowSubtitles and structural directly', () => {
    const { container } = render(
      <Heatmap
        rows={['a', 'b']}
        columns={['x', 'y']}
        data={[
          [10, null],
          [20, 30],
        ]}
        preset="cohort"
        rowSubtitles={['n = 1', 'n = 2']}
        structural={[
          [false, true],
          [false, false],
        ]}
      />,
    );
    const all = Array.from(container.querySelectorAll<HTMLElement>('[data-kc-part="cell"]'));
    expect(all).toHaveLength(4);
    expect(all.filter((c) => c.classList.contains('kc-heatmap__cell--structural'))).toHaveLength(1);
    expect(all[0].textContent).toBe('10 %');
    expect(container.querySelectorAll('[data-kc-part="row-subtitle"]')).toHaveLength(2);
    // Overriding a preset default is honoured.
    const { container: withTotals } = render(
      <Heatmap rows={['a']} columns={['x']} data={[[5]]} preset="cohort" rowTotals />,
    );
    expect(withTotals.querySelector('[data-kc-part="row-total"]')).not.toBeNull();
  });
});
