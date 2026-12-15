import { fireEvent, render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { LineChart } from './line-chart';

const days = ['D1', 'D2', 'D3', 'D4'];

describe('mirror table «(proyectado)» and «Nota», tooltipShared (0.19)', () => {
  it('projected cells say «(proyectado)» and the «Nota» column lists the annotations per category', () => {
    const { container } = render(
      <>
        <LineChart
          className="line"
          categories={days}
          series={[
            { name: 'Acumulado', data: [10, 20, 30, 40], forecastFrom: 2 },
            { name: 'Meta', data: [12, 24, 36, 48] },
          ]}
          annotations={[
            { category: 'D2', label: 'Falla' },
            { category: 'D2', label: 'Corte' },
          ]}
          showTable
        />
        <BarChart
          className="bar-plain"
          categories={days}
          series={[{ name: 'A', data: [1, 2, 3, 4] }]}
          showTable
        />
      </>,
    );
    const line = container.querySelector('.line')!;
    const headers = Array.from(line.querySelectorAll('.kc-table thead th')).map(
      (h) => h.textContent,
    );
    expect(headers).toEqual(['Categoría', 'Acumulado', 'Meta', 'Nota']);
    const rows = Array.from(line.querySelectorAll('.kc-table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => td.textContent),
    );
    expect(rows[1]).toEqual(['20', '24', 'Falla; Corte']);
    expect(rows[2]).toEqual(['30 (proyectado)', '36', '']);
    expect(rows[3][0]).toBe('40 (proyectado)');
    const plain = container.querySelector('.bar-plain')!;
    expect(plain.querySelectorAll('.kc-table thead th')).toHaveLength(2);
    expect(plain.querySelector('.kc-table tbody td')?.textContent).toBe('1');
  });

  it('tooltipShared: moving over the plot opens one tooltip with every series and no active row', () => {
    const { container } = render(
      <>
        <LineChart
          className="line"
          categories={days}
          series={[
            { name: 'A', data: [10, 20, 30, 40] },
            { name: 'B', data: [12, 24, 36, 48] },
          ]}
          tooltipShared
        />
        <BarChart
          className="bar"
          categories={days}
          series={[
            { name: 'A', data: [1, 2, 3, 4] },
            { name: 'B', data: [2, 3, 4, 5] },
          ]}
          tooltipShared
        />
        <BarChart
          className="bar-plain"
          categories={days}
          series={[{ name: 'A', data: [1, 2, 3, 4] }]}
        />
      </>,
    );
    for (const cls of ['.line', '.bar']) {
      const svg = container.querySelector<SVGSVGElement>(`${cls} svg.kc-svg`)!;
      svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 300 }) as DOMRect;
      fireEvent.mouseMove(svg, { clientX: 590, clientY: 100 });
      const tip = container.querySelector(`${cls} .kc-tooltip`)!;
      expect(tip).not.toBeNull();
      expect(tip.querySelector('.kc-tooltip__title')?.textContent).toBe('D4');
      expect(tip.querySelectorAll('.kc-tooltip__row')).toHaveLength(2);
      expect(tip.querySelector('.kc-tooltip__row--active')).toBeNull();
      fireEvent.mouseLeave(svg);
      expect(container.querySelector(`${cls} .kc-tooltip`)).toBeNull();
    }
    const plain = container.querySelector<SVGSVGElement>('.bar-plain svg.kc-svg')!;
    plain.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 300 }) as DOMRect;
    fireEvent.mouseMove(plain, { clientX: 300, clientY: 100 });
    expect(container.querySelector('.bar-plain .kc-tooltip')).toBeNull();
  });
});
