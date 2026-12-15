import { render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { KaiChartsProvider } from './config';
import { DataTable } from './data-table';
import { LineChart } from './line-chart';
import { RankingList } from './ranking-list';
import { RingChart } from './ring-chart';

const DAYS = ['lun', 'mar', 'mié'];
const SERIES = [
  { name: 'Actas', data: [3, 5, 4] },
  { name: 'Citas', data: [2, 4, 3] },
];

describe('theme provider (C14.1)', () => {
  it('sets the tokens on the root of every component', () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: { fontSize: 13, palette: ['#4f46e5'], track: '#eee' } }}>
        <BarChart categories={DAYS} series={SERIES} />
        <RingChart items={[{ name: 'A', value: 0.5 }]} />
        <DataTable columns={[{ key: 'a', header: 'A' }]} rows={[{ id: 1, a: 'x' }]} />
      </KaiChartsProvider>,
    );
    for (const selector of ['.kc-bar-chart', '.kc-ring', '.kc-data-table']) {
      const root = container.querySelector<HTMLElement>(selector)!;
      expect(root.style.getPropertyValue('--kc-font-size')).toBe('13px');
      expect(root.style.getPropertyValue('--kc-color-1')).toBe('#4f46e5');
      expect(root.style.getPropertyValue('--kc-track')).toBe('#eee');
    }
  });

  it("preset 'soft': no grid nor value axis, gradient bars, legend on top with circles", () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: 'soft' }}>
        <BarChart categories={DAYS} series={SERIES} />
        <LineChart categories={DAYS} series={SERIES} />
        <RankingList items={[{ label: 'A', value: 3 }]} />
      </KaiChartsProvider>,
    );
    const bar = container.querySelector<HTMLElement>('.kc-bar-chart')!;
    expect(bar.querySelectorAll('.kc-grid')).toHaveLength(0);
    expect(bar.querySelector('.kc-bar-gradient, linearGradient')).not.toBeNull();
    expect(
      bar.querySelector('.kc-legend--top.kc-legend--start.kc-legend--marker-circle'),
    ).not.toBeNull();
    expect(bar.style.getPropertyValue('--kc-tick-color')).toBe('#98a2b3');
    expect(bar.style.getPropertyValue('--kc-tick-font-size')).toBe('12px');
    const line = container.querySelector<HTMLElement>('.kc-line-chart')!;
    expect(line.style.getPropertyValue('--kc-line-width')).toBe('4');
    expect(line.style.getPropertyValue('--kc-tick-font-size')).toBe('12px');
    const ranking = container.querySelector<HTMLElement>('.kc-ranking')!;
    expect(ranking.style.getPropertyValue('--kc-gradient-from-opacity')).toBe('0.35');
    expect(line.querySelectorAll('.kc-grid')).toHaveLength(0);
    expect(
      container.querySelector('.kc-ranking--gradient, .kc-ranking__bar--gradient'),
    ).not.toBeNull();
  });

  it('a prop and the component style win over the theme', () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: 'soft' }}>
        <BarChart
          categories={DAYS}
          series={SERIES}
          showGrid
          legendPosition="bottom"
          style={{ ['--kc-tick-color' as string]: 'red' }}
        />
      </KaiChartsProvider>,
    );
    const bar = container.querySelector<HTMLElement>('.kc-bar-chart')!;
    expect(bar.querySelectorAll('.kc-grid').length).toBeGreaterThan(0);
    expect(bar.querySelector('.kc-legend--top')).toBeNull();
    expect(bar.style.getPropertyValue('--kc-tick-color')).toBe('red');
  });

  it('without a theme the root keeps its own style only', () => {
    const { container } = render(<BarChart categories={DAYS} series={SERIES} />);
    expect(container.querySelector('.kc-bar-chart')!.getAttribute('style')).toBeNull();
  });
});
