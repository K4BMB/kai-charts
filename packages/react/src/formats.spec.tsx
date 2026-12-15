import { fireEvent, render } from '@testing-library/react';
import type { LegendItem, TooltipRow } from 'kai-charts-core';
import { BarChart } from './bar-chart';
import { MonthCalendar } from './month-calendar';
import { RingChart } from './ring-chart';

const rows = (ctx: { title: string; rows: TooltipRow[] }): TooltipRow[] => [
  ...ctx.rows,
  { name: 'Total', value: String(ctx.rows.length), active: false },
];
const legend = (item: LegendItem, index: number) => `${index + 1}. ${item.name}`;

describe('formats (R13.4): tooltipRows, legendFormat, calendar valueFormat', () => {
  it('legendFormat rewrites the legend items (bar) and replaces name + value (ring)', () => {
    const { container } = render(
      <>
        <BarChart
          categories={['Lun', 'Mar']}
          series={[
            { name: 'Masivo', data: [10, 20] },
            { name: 'Ciudadano', data: [1, 2] },
          ]}
          legendFormat={legend}
        />
        <RingChart
          items={[
            { name: 'A', value: 50 },
            { name: 'B', value: 25 },
          ]}
          legendFormat={legend}
        />
      </>,
    );
    const bar = Array.from(
      container.querySelectorAll('.kc-bar-chart .kc-legend__item span:last-child'),
    ).map((s) => s.textContent);
    expect(bar).toEqual(['1. Masivo', '2. Ciudadano']);
    const ring = Array.from(container.querySelectorAll('.kc-ring__legend-name')).map(
      (s) => s.textContent,
    );
    expect(ring).toEqual(['1. A', '2. B']);
    expect(container.querySelector('.kc-ring__legend-value')).toBeNull();
  });

  it('tooltipRows receives the library rows and returns the rows shown', () => {
    const { container } = render(
      <BarChart
        categories={['Lun']}
        series={[{ name: 'Masivo', data: [10] }]}
        tooltipRows={rows}
      />,
    );
    fireEvent.mouseEnter(container.querySelector('.kc-bar')!);
    const shown = Array.from(container.querySelectorAll('.kc-tooltip__row'));
    expect(shown.length).toBeGreaterThanOrEqual(2);
    expect(shown[shown.length - 1].textContent).toContain('Total');
  });

  it('valueFormat formats the calendar totals', () => {
    const { container } = render(
      <MonthCalendar
        year={2026}
        month={11}
        events={[{ date: '2026-11-03', kind: 'ok', count: 1500 }]}
        kinds={[{ kind: 'ok', name: 'Con datos' }]}
        showTotals
        valueFormat={(v) => `${v} Bs`}
      />,
    );
    expect(container.querySelector('.kc-calendar__legend-total')?.textContent).toBe('1500 Bs');
  });
});
