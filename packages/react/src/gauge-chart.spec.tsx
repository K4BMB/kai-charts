import { fireEvent, render } from '@testing-library/react';
import { GaugeChart } from './gauge-chart';

const BANDS = [
  { from: 0, to: 50, label: 'Bajo', tone: 'danger' as const },
  { from: 50, to: 80, label: 'Aceptable', tone: 'warning' as const },
  { from: 80, to: 100, label: 'Bueno', tone: 'success' as const },
];
const pct = (v: number) =>
  new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 1 })
    .format(v / 100)
    .replace(/\u00a0/g, ' ');
const text = (el: Element | null) => el?.textContent?.replace(/\u00a0/g, ' ');

describe('GaugeChart (R12)', () => {
  it('72,5: number, band label under it, goal line and meter semantics', () => {
    const { container } = render(
      <GaugeChart
        value={72.5}
        bands={BANDS}
        target={{ value: 80 }}
        caption="terminan sin ir a la Sala"
        label="Precisión"
      />,
    );
    const meter = container.querySelector('[role="meter"]')!;
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
    expect(meter.getAttribute('aria-valuenow')).toBe('72.5');
    expect(meter.getAttribute('aria-label')).toBe('Precisión');
    expect(text(container.querySelector('[data-kc-part="center-value"]'))).toBe(pct(72.5));
    expect(text(container.querySelector('[data-kc-part="band-label"]'))).toBe('Aceptable');
    expect(text(container.querySelector('[data-kc-part="caption"]'))).toBe(
      'terminan sin ir a la Sala',
    );
    expect(text(container.querySelector('[data-kc-part="target-label"]'))).toBe(`Meta ${pct(80)}`);
    expect(container.querySelectorAll('[data-kc-part="band"]')).toHaveLength(3);
    expect(container.querySelector('.kc-gauge__band--active')).not.toBeNull();
  });

  it('112: aria-valuenow is clamped, the number, the text and the mirror table say 112 %', () => {
    const { container } = render(
      <GaugeChart value={112} bands={BANDS} showTable label="Precisión" />,
    );
    const meter = container.querySelector('[role="meter"]')!;
    expect(meter.getAttribute('aria-valuenow')).toBe('100');
    expect(meter.getAttribute('aria-valuetext')!.replace(/\u00a0/g, ' ')).toBe(
      `${pct(112)}, Bueno, por encima del máximo`,
    );
    expect(text(container.querySelector('[data-kc-part="center-value"]'))).toBe(pct(112));
    const cells = [...container.querySelectorAll('.kc-table td')].map((td) => text(td));
    expect(cells).toEqual([pct(112), 'Bueno']);
  });

  it('null: only the track with «Sin datos»; click and keys report the value and its band', () => {
    const onGaugeClick = vi.fn();
    const { container, rerender } = render(<GaugeChart value={null} onGaugeClick={onGaugeClick} />);
    expect(container.querySelector('.kc-gauge')!.classList).toContain('kc-gauge--no-data');
    expect(container.querySelector('[data-kc-part="value-arc"]')).toBeNull();
    expect(container.querySelector('[data-kc-part="track"]')).not.toBeNull();
    expect(text(container.querySelector('[data-kc-part="center-value"]'))).toBe('Sin datos');
    expect(container.querySelector('[role="meter"]')!.hasAttribute('aria-valuenow')).toBe(false);
    rerender(<GaugeChart value={90} bands={BANDS} onGaugeClick={onGaugeClick} />);
    fireEvent.click(container.querySelector('[role="meter"]')!);
    fireEvent.keyDown(container.querySelector('[role="meter"]')!, { key: 'Enter' });
    expect(onGaugeClick).toHaveBeenCalledTimes(2);
    expect(onGaugeClick).toHaveBeenLastCalledWith(90, BANDS[2]);
  });

  it('track color token and custom format', () => {
    const { container } = render(
      <GaugeChart
        value={3.2}
        min={0}
        max={5}
        sweep={240}
        trackColor="#e5e7eb"
        valueFormat={{ maximumFractionDigits: 1 }}
      />,
    );
    const root = container.querySelector<HTMLElement>('.kc-gauge')!;
    expect(root.style.getPropertyValue('--kc-gauge-track')).toBe('#e5e7eb');
    expect(text(container.querySelector('[data-kc-part="center-value"]'))).toBe('3,2');
  });
});
