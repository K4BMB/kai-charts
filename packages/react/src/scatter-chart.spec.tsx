import { fireEvent, render } from '@testing-library/react';
import { vi } from 'vitest';
import { ScatterChart } from './scatter-chart';

const MASSIVE = Array.from({ length: 10 }, (_, i) => ({
  x: i + 1,
  y: 200 + i * 20,
  size: 100 + i * 50,
}));
const CITIZEN = [
  ...Array.from({ length: 10 }, (_, i) => ({ x: i + 1, y: 0.5 + i * 0.1, size: 1 + i })),
  { x: 5, y: 0, size: 3 },
];
const SERIES = [
  { name: 'Masivo', points: MASSIVE },
  { name: 'Ciudadano', points: CITIZEN },
];

describe('ScatterChart (R11)', () => {
  it('draws one marker per point with a shape per series, medians, note, size legend and table', () => {
    const { container } = render(
      <ScatterChart
        series={SERIES}
        yScale="log"
        yTicks={[1, 10, 100, 1000]}
        showMedian
        showTable
        showSizeLegend
        label="Tiempos"
      />,
    );
    expect(container.querySelectorAll('circle.kc-scatter__point')).toHaveLength(10);
    expect(container.querySelectorAll('path.kc-scatter__point')).toHaveLength(10);
    expect(container.querySelectorAll('.kc-scatter__median')).toHaveLength(2);
    expect(container.querySelector('.kc-scatter__median-label')?.textContent).toMatch(
      /^Mediana Masivo = /,
    );
    expect(container.querySelector('.kc-scatter__note')?.textContent).toBe(
      '1 punto con valor ≤ 0 no se dibuja en escala logarítmica',
    );
    expect(container.querySelector('.kc-scatter__sizes')).not.toBeNull();
    expect(container.querySelectorAll('.kc-table tbody tr')).toHaveLength(21);
    expect(container.querySelectorAll('.kc-legend__item')).toHaveLength(2);
    const ticks = Array.from(container.querySelectorAll('[data-kc-part="axis-y"] text')).map(
      (t) => t.textContent,
    );
    expect(ticks).toEqual(['1', '10', '100', '1.000']);
  });

  it('keyboard: one tab stop, arrows walk the points, Enter emits, Escape leaves', () => {
    const onPointClick = vi.fn();
    const { container } = render(
      <ScatterChart series={SERIES} yScale="log" onPointClick={onPointClick} />,
    );
    const group = container.querySelector<SVGGElement>('.kc-scatter__points')!;
    expect(group.getAttribute('tabindex')).toBe('0');
    expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    fireEvent.focus(group);
    expect(group.getAttribute('aria-activedescendant')).toBe('kc-scatter-0-0');
    expect(container.querySelector('.kc-tooltip')?.textContent).toContain('Masivo');
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(group.getAttribute('aria-activedescendant')).toBe('kc-scatter-0-1');
    fireEvent.keyDown(group, { key: 'ArrowDown' });
    expect(group.getAttribute('aria-activedescendant')).toBe('kc-scatter-1-1');
    fireEvent.keyDown(group, { key: 'Enter' });
    expect(onPointClick).toHaveBeenCalledWith({ series: SERIES[1], point: CITIZEN[1], index: 1 });
    fireEvent.keyDown(group, { key: 'Escape' });
    expect(container.querySelector('.kc-tooltip')).toBeNull();
  });

  it('the legend hides a series by name', () => {
    const { container } = render(<ScatterChart series={SERIES} />);
    fireEvent.click(container.querySelector('.kc-legend__item')!);
    expect(container.querySelectorAll('circle.kc-scatter__point')).toHaveLength(0);
    expect(container.querySelectorAll('path.kc-scatter__point')).toHaveLength(11);
  });
});
