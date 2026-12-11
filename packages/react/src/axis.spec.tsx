import { render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { KpiCard } from './kpi-card';
import { LineChart } from './line-chart';

const LONG = [
  'Transcripción 1',
  'Transcripción 2',
  'Transcripción 3',
  'Transcripción 4',
  'Transcripción 5',
  'Transcripción 6',
];
const STAGES = ['Verificación', 'Sala Resolutoria de la Comisión Nacional', 'Finalizadas'];

const categoryTicks = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<SVGTextElement>('text.kc-tick')).filter((t) =>
    t.querySelector('title'),
  );

describe('axis labels and value axis (bar and line charts)', () => {
  it('rotates category labels that do not fit their band and keeps them whole', () => {
    const { container } = render(
      <BarChart categories={LONG} series={[{ name: 'Actas', data: [1, 2, 3, 4, 5, 6] }]} />,
    );
    const ticks = categoryTicks(container).filter((t) => t.getAttribute('transform'));
    expect(ticks).toHaveLength(6);
    expect(ticks[0].getAttribute('transform')).toMatch(/^rotate\(-35 /);
    expect(ticks[0].getAttribute('text-anchor')).toBe('end');
    expect(ticks[0].textContent).toContain('Transcripción 1');
    expect(ticks[0].textContent).not.toContain('…');
  });

  it('wraps long names of a horizontal bar chart into two lines', () => {
    const { container } = render(
      <BarChart
        orientation="horizontal"
        height={300}
        categories={STAGES}
        series={[{ name: 'Min', data: [0.8, 2.7, 1.2] }]}
      />,
    );
    const wrapped = categoryTicks(container).find((t) => t.querySelector('tspan'))!;
    const lines = Array.from(wrapped.querySelectorAll('tspan')).map((s) => s.textContent);
    expect(lines).toEqual(['Sala Resolutoria de la', 'Comisión Nacional']);
    expect(wrapped.querySelector('title')?.textContent).toBe(STAGES[1]);
    expect(wrapped.querySelectorAll('tspan')[1].getAttribute('dy')).toBe('1.2em');
  });

  it('formats the value axis with axisFormat and colors bars by sign', () => {
    const { container } = render(
      <BarChart
        categories={['A', 'B', 'C']}
        series={[{ name: 'Neto', data: [1200, -800, 400] }]}
        axisFormat={(v) => `${v / 1000}k`}
        colorBySign
      />,
    );
    const valueTicks = Array.from(
      container.querySelectorAll<SVGTextElement>('text.kc-tick[text-anchor="end"]'),
    ).map((t) => t.textContent);
    expect(valueTicks.length).toBeGreaterThan(1);
    expect(valueTicks.every((t) => t?.endsWith('k'))).toBe(true);
    const fills = Array.from(container.querySelectorAll<SVGPathElement>('path.kc-bar')).map(
      (b) => b.style.fill,
    );
    expect(fills[0]).toContain('--kc-positive');
    expect(fills[1]).toContain('--kc-negative');
  });

  it('formats the line-chart value axis with axisFormat', () => {
    const { container } = render(
      <LineChart
        categories={['ene', 'feb', 'mar']}
        series={[{ name: 'Monto', data: [1500, 2500, 2000] }]}
        axisFormat={(v) => `${v / 1000}k`}
      />,
    );
    const valueTicks = Array.from(
      container.querySelectorAll('text.kc-tick[text-anchor="end"]'),
    ).map((t) => t.textContent);
    expect(valueTicks.every((t) => t?.endsWith('k'))).toBe(true);
  });

  it('draws the card frame with variant="card"', () => {
    const { container, rerender } = render(<KpiCard label="Viajes" value={12} />);
    expect(container.firstElementChild?.classList).not.toContain('kc-kpi--card');
    rerender(<KpiCard label="Viajes" value={12} variant="card" />);
    expect(container.firstElementChild?.classList).toContain('kc-kpi--card');
  });
});
