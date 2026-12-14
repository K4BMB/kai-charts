import { fireEvent, render } from '@testing-library/react';
import type { PeriodChange } from 'kai-charts-core';
import { DataTable } from './data-table';
import { FunnelChart } from './funnel-chart';
import { LineChart } from './line-chart';
import { PeriodPicker } from './period-picker';
import { WaterfallChart } from './waterfall-chart';

const DAYS = Array.from(
  { length: 90 },
  (_, i) => `${(i % 30) + 1} ${['ago', 'sep', 'oct'][Math.floor(i / 30)]}`,
);
const LONG = 'Etapa con un nombre bastante largo para ver que el porcentaje no se pierde';

describe('dense axes, funnel lines, waterfall axis, currency labels, rolling periods', () => {
  it('draws only the category labels that fit on a 90-day line chart (R6)', () => {
    const { container } = render(
      <LineChart
        categories={DAYS}
        series={[{ name: 'Actas', data: DAYS.map((_, i) => (i * 37) % 500) }]}
      />,
    );
    const labels = Array.from(container.querySelectorAll('text.kc-tick')).filter(
      (t) => t.getAttribute('text-anchor') === 'middle',
    );
    expect(labels.length).toBeGreaterThan(3);
    expect(labels.length).toBeLessThan(90);
    expect(container.querySelectorAll('.kc-line__point, circle').length).toBeGreaterThan(0);
  });

  it('splits a funnel text below its bar in two lines (R1.1)', () => {
    const { container } = render(
      <FunnelChart
        steps={[
          { label: 'Recibidas', value: 1_000_000 },
          { label: LONG, value: 10_000 },
        ]}
      />,
    );
    const text = Array.from(container.querySelectorAll('text.kc-funnel__text')).find((t) =>
      t.querySelector('tspan'),
    )!;
    const lines = Array.from(text.querySelectorAll('tspan')).map((s) => s.textContent);
    expect(lines[0]).toBe(LONG);
    expect(lines[1]).toMatch(/^10\.000 · 1\s?%$/);
  });

  it('formats the waterfall value axis with axisFormat', () => {
    const { container } = render(
      <WaterfallChart
        categories={['Ingreso', 'Gasto', 'Utilidad']}
        data={[1_600_000, -400_000, 1_200_000]}
        axisFormat={(v) => `${v / 1_000_000} M`}
      />,
    );
    const ticks = Array.from(container.querySelectorAll('text.kc-tick'))
      .map((t) => t.textContent ?? '')
      .filter((t) => /\d/.test(t));
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.every((t) => t.endsWith(' M'))).toBe(true);
  });

  it('prints the currency label given in currencyLabels', () => {
    const { container } = render(
      <DataTable
        columns={[{ key: 'amount', header: 'Monto', type: 'money', currency: 'VES' }]}
        rows={[{ id: 1, amount: 1234.5 }]}
        currencyLabels={{ VES: 'Bs' }}
      />,
    );
    const cell = container.querySelector('td.kc-data-table__cell')!;
    expect(cell.textContent?.replace(/\u00a0/g, ' ')).toBe('Bs 1.234,50');
  });

  it('applies the last 30 days ending today from its chip', () => {
    const changes: PeriodChange[] = [];
    const { container } = render(
      <PeriodPicker
        today="2026-12-11"
        value={{ from: '2026-01-01', to: '2026-01-31' }}
        presets={['month', 'last30', 'last90', 'custom']}
        onValueChange={(change) => changes.push(change)}
      />,
    );
    const chip = Array.from(container.querySelectorAll('.kc-period__chip')).find(
      (c) => c.textContent?.trim() === 'Últimos 30 días',
    )!;
    fireEvent.click(chip);
    expect(changes.at(-1)).toEqual({ from: '2026-11-12', to: '2026-12-11', preset: 'last30' });
  });
});
