import { fireEvent, render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { LineChart } from './line-chart';

const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie'];
const STEPS = [
  'Verificación',
  '1.ª transcripción',
  '2.ª transcripción',
  '3.ª transcripción',
  'Sala',
];
const expected = [100, 100, 100, 100, 100, 100, null, 100];
const actual = [102, 120, 125, 130, 95, 70, 80, 140];
const TRIPS = expected.map((_, i) => `V${i + 1}`);

describe('reference lines, markers and reference band', () => {
  it('draws a labelled goal line on bars, outside the legend and inside the table (R5)', () => {
    const { container } = render(
      <BarChart
        categories={DAYS}
        series={[{ name: 'Actas', data: [95, 130, 110, 80, 125] }]}
        referenceLines={[{ value: 120, label: 'Meta' }]}
        showTable
      />,
    );
    expect(container.querySelectorAll('line.kc-reference')).toHaveLength(1);
    expect(container.querySelector('text.kc-reference__label')?.textContent).toBe('Meta: 120');
    expect(container.querySelector('.kc-legend')).toBeNull();
    const headers = Array.from(container.querySelectorAll('thead th')).map((t) => t.textContent);
    expect(headers).toContain('Meta');
  });

  it('draws a goal line on lines too', () => {
    const { container } = render(
      <LineChart
        categories={DAYS}
        series={[{ name: 'Actas', data: [95, 130, 110, 80, 125] }]}
        referenceLines={[{ value: 120, label: 'Meta' }]}
      />,
    );
    expect(container.querySelectorAll('line.kc-reference')).toHaveLength(1);
  });

  it('marks the p90 of each step, lists it in the legend, the tooltip and the table (R2)', () => {
    const { container } = render(
      <BarChart
        categories={STEPS}
        series={[{ name: 'Mediana', data: [0.8, 3.4, 3.4, 3.5, 2.7] }]}
        markers={[{ name: 'p90', data: [2.1, 8.0, 7.9, 9.2, 12.5] }]}
        showTable
      />,
    );
    expect(container.querySelectorAll('line.kc-marker--tick')).toHaveLength(5);
    const legend = Array.from(container.querySelectorAll('.kc-legend__item')).map(
      (b) => b.textContent,
    );
    expect(legend).toEqual(['Mediana', 'p90']);
    expect(container.querySelector('.kc-legend__swatch--tick')).not.toBeNull();
    const headers = Array.from(container.querySelectorAll('thead th')).map((t) => t.textContent);
    expect(headers).toEqual(expect.arrayContaining(['Mediana', 'p90']));
    fireEvent.focus(container.querySelectorAll('path.kc-bar')[4]);
    expect(container.querySelector('.kc-tooltip')?.textContent).toContain('p90');
    // the legend hides and shows the marks like a series
    fireEvent.click(container.querySelectorAll('.kc-legend__item')[1]);
    expect(container.querySelectorAll('line.kc-marker--tick')).toHaveLength(0);
  });

  it('draws the band, the points outside, the sustained alert and reports them', () => {
    const reports: number[][] = [];
    const { container } = render(
      <LineChart
        categories={TRIPS}
        series={[
          { name: 'Tabulado', data: expected },
          { name: 'GPS', data: actual },
        ]}
        reference={{ series: 'Tabulado', tolerancePercent: 10 }}
        highlightOutside
        consecutiveAlert={3}
        onOutsideChange={(indexes) => reports.push(indexes)}
      />,
    );
    expect(container.querySelector('path.kc-line__band')).not.toBeNull();
    expect(container.querySelectorAll('circle.kc-point--outside')).toHaveLength(5);
    expect(container.querySelectorAll('path.kc-line__alert')).toHaveLength(1);
    expect(reports.at(-1)).toEqual([1, 2, 3, 5, 7]);
    fireEvent.focus(container.querySelectorAll('circle.kc-point')[0]);
    expect(container.querySelector('.kc-tooltip')?.textContent).toContain('Banda');
  });
});
