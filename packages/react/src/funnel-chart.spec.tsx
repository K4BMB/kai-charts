import { fireEvent, render } from '@testing-library/react';
import type { FunnelStep } from 'kai-charts-core';
import { FunnelChart } from './funnel-chart';

const STEPS: FunnelStep[] = [
  { label: 'Recibidas', value: 100_000 },
  { label: 'Verificación', value: 99_500 },
  { label: '1.ª transcripción', value: 95_000 },
  { label: '2.ª transcripción', value: 94_800 },
  { label: '3.ª transcripción', value: 70_000 },
  { label: 'Sala Resolutoria', value: 46_000 },
  { label: 'Finalizadas', value: 58_000 },
];

describe('FunnelChart', () => {
  it('draws one focusable bar per step and the change between steps', () => {
    const { container } = render(<FunnelChart steps={STEPS} label="Actas por etapa" />);
    const svg = container.querySelector('svg.kc-svg')!;
    expect(svg.getAttribute('role')).toBe('group');
    expect(svg.getAttribute('aria-label')).toBe('Actas por etapa');
    const bars = container.querySelectorAll('rect.kc-funnel__bar');
    expect(bars).toHaveLength(7);
    expect(bars[0].getAttribute('role')).toBe('img');
    expect(bars[0].getAttribute('tabindex')).toBe('0');
    expect(Number(bars[5].getAttribute('width'))).toBeLessThan(
      Number(bars[6].getAttribute('width')),
    );
    const deltas = container.querySelectorAll('text.kc-funnel__delta');
    expect(deltas).toHaveLength(6);
    expect(deltas[5].classList).toContain('kc-funnel__delta--up');
    expect(deltas[5].textContent).toMatch(/^\+12\.000 · \+26,1\s?%$/);
    expect(deltas[1].textContent).toMatch(/^−4\.500 · −4,5\s?%$/);
  });

  it('emits the step on click, Enter and Space', () => {
    const calls: [string, number][] = [];
    const { container } = render(
      <FunnelChart steps={STEPS} onStepClick={(step, index) => calls.push([step.label, index])} />,
    );
    const bars = container.querySelectorAll('rect.kc-funnel__bar');
    fireEvent.click(bars[6]);
    fireEvent.keyDown(bars[2], { key: 'Enter' });
    fireEvent.keyDown(bars[3], { key: ' ' });
    expect(calls).toEqual([
      ['Finalizadas', 6],
      ['1.ª transcripción', 2],
      ['2.ª transcripción', 3],
    ]);
  });

  it('renders a mirror table with value and shares, and the loading and empty states', () => {
    const { container, rerender } = render(
      <FunnelChart steps={STEPS} label="Actas por etapa" showTable />,
    );
    expect(container.querySelector('caption')?.textContent).toBe('Actas por etapa');
    const headers = Array.from(container.querySelectorAll('thead th')).map((t) => t.textContent);
    expect(headers).toEqual(['Paso', 'Valor', 'Del inicio', 'Del anterior']);
    const last = Array.from(container.querySelectorAll('tbody tr')[6].children).map(
      (c) => c.textContent,
    );
    expect(last[0]).toBe('Finalizadas');
    expect(last[1]).toBe('58.000');
    expect(last[2]).toMatch(/^58\s?%$/);
    rerender(<FunnelChart steps={STEPS} loading />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    rerender(<FunnelChart steps={[]} emptyText="Sin actas" />);
    expect(container.textContent).toContain('Sin actas');
  });

  it('reads a null step as «sin dato» and keeps it focusable', () => {
    const { container } = render(
      <FunnelChart
        steps={[
          { label: 'A', value: 10 },
          { label: 'B', value: null },
        ]}
      />,
    );
    const missing = container.querySelector('text.kc-funnel__missing')!;
    expect(missing.textContent).toBe('B · sin dato');
    expect(missing.getAttribute('tabindex')).toBe('0');
  });
});
