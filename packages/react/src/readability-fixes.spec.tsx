import { fireEvent, render } from '@testing-library/react';
import { DataTable } from './data-table';
import { LineChart } from './line-chart';
import { VenezuelaMap, type MapRegionClickEvent } from './venezuela-map';
import { WaterfallChart } from './waterfall-chart';

const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const STEPS = [
  'Registrados en la estación',
  'Aún en su cola',
  'Faltan según su cierre',
  'En revisión en la sede',
  'Incorporados',
];
const CATALOG = [
  { id: 'EDO. ZULIA', value: 954 },
  { id: 'EDO. MIRANDA', value: 812 },
  { id: 'EDO. LARA', value: 640 },
  { id: 'EDO. CARABOBO', value: 590 },
  { id: 'EDO. TACHIRA', value: 410 },
  { id: 'EDO. BOLIVAR', value: 380 },
  { id: 'EDO. ANZOATEGUI', value: 300 },
];

describe('end labels, never -0, wrapped table text and the map datum', () => {
  it('spreads close end labels apart and writes name and value with endLabel="both"', () => {
    const { container } = render(
      <LineChart
        categories={DAYS}
        series={[
          { name: 'Registrados', data: [400, 700, 1400, 900, 1100, 1000, 980, 963] },
          { name: 'Llegados', data: [380, 650, 1300, 880, 1050, 990, 950, 955] },
          { name: 'Incorporados', data: [300, 600, 1200, 850, 1000, 900, 930, 948] },
        ]}
        showEndValues
        endLabel="both"
        height={300}
      />,
    );
    const labels = Array.from(container.querySelectorAll('svg text.kc-value'));
    expect(labels.map((l) => l.textContent)).toEqual([
      'Registrados · 963',
      'Llegados · 955',
      'Incorporados · 948',
    ]);
    const ys = labels.map((l) => Number(l.getAttribute('y')));
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(14);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(14);
    expect(container.querySelectorAll('line.kc-line__end-guide').length).toBeGreaterThan(0);
  });

  it('never writes -0 in a waterfall and draws the zero step as a neutral line', () => {
    const { container } = render(
      <WaterfallChart
        categories={STEPS}
        data={[4672, -156, -0, -18, 4498]}
        totalIndexes={[0, 4]}
        showTable
      />,
    );
    expect(container.textContent).not.toMatch(/-0\b/);
    expect(container.querySelectorAll('.kc-waterfall__bar--zero')).toHaveLength(1);
    expect(container.querySelectorAll('.kc-waterfall__bar--up')).toHaveLength(0);
    const ticks = Array.from(container.querySelectorAll('text.kc-tick')).filter((t) =>
      STEPS.includes(t.querySelector('title')?.textContent ?? ''),
    );
    expect(ticks.map((t) => t.querySelector('title')?.textContent)).toEqual(STEPS);
    expect(container.querySelectorAll('text.kc-tick tspan').length).toBeGreaterThan(0);
    expect(ticks.some((t) => t.textContent?.includes('…'))).toBe(false);
  });

  it('wraps a long text column and aligns the rows to the top', () => {
    const columns = [
      { key: 'name', header: 'Indicador' },
      { key: 'what', header: 'Qué cuenta', wrap: true, minWidth: '16ch', maxWidth: '420px' },
      { key: 'n', header: 'Valor', type: 'number' as const },
    ];
    const rows = [
      {
        id: 1,
        name: 'Registrados',
        what: 'Trámites que la estación guardó en el día, aunque todavía no hayan llegado a la sede.',
        n: 4672,
      },
    ];
    const { container, rerender } = render(<DataTable columns={columns} rows={rows} />);
    const root = container.querySelector('.kc-data-table')!;
    expect(root.classList.contains('kc-data-table--wrap')).toBe(true);
    const th = container.querySelectorAll('thead th')[1] as HTMLElement;
    expect(th.classList.contains('kc-data-table__cell--wrap')).toBe(true);
    expect(th.style.minWidth).toBe('16ch');
    expect(th.style.maxWidth).toBe('420px');
    const cells = container.querySelectorAll('tbody td');
    expect(cells[1].classList.contains('kc-data-table__cell--wrap')).toBe(true);
    expect(cells[2].classList.contains('kc-data-table__cell--wrap')).toBe(false);
    rerender(<DataTable columns={[{ key: 'name', header: 'Indicador' }]} rows={rows} />);
    expect(
      container.querySelector('.kc-data-table')!.classList.contains('kc-data-table--wrap'),
    ).toBe(false);
  });

  it('emits the consumer datum on click and counts the grey regions in the legend', () => {
    const events: MapRegionClickEvent[] = [];
    const { container, rerender } = render(
      <VenezuelaMap data={CATALOG} onRegionClick={(e) => events.push(e)} />,
    );
    const region = (id: string) => container.querySelector(`path[data-id="${id}"]`)!;
    fireEvent.click(region('VE-V'));
    fireEvent.click(region('VE-O'));
    expect(events[0].datum?.id).toBe('EDO. ZULIA');
    expect(events[0].datum?.value).toBe(954);
    expect(events[1].datum).toBeUndefined();
    expect(container.querySelector('.kc-map__legend-empty')?.textContent).toBe(
      'Sin datos: 19 de 26',
    );
    rerender(
      <VenezuelaMap
        data={CATALOG}
        onRegionClick={(e) => events.push(e)}
        emptyLegendFormat={(e, t) => `${t - e} con datos`}
      />,
    );
    expect(container.querySelector('.kc-map__legend-empty')?.textContent).toBe('7 con datos');
  });
});
