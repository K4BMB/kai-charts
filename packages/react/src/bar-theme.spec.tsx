import { render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { ProgressList } from './progress-list';
import { RankingList } from './ranking-list';

const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic'];
const DATA = [120, 180, 175, 190, 760, 1120, 1210];
const SERIES = [{ name: 'Trámites', data: DATA }];

const widths = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('path.kc-bar')).map((p) => {
    // barRadius 0: `M x0,y0 H x1 V y1 H x0 Z`
    const [x0, , x1] = (p.getAttribute('d') ?? '').match(/-?\d+(\.\d+)?/g)!.map(Number);
    return Math.round((x1 - x0) * 100) / 100;
  });

describe('bar thickness, gaps and gradient', () => {
  it('barThicknessPx draws 28 px columns', () => {
    const { container } = render(
      <BarChart categories={DAYS} series={SERIES} barThicknessPx={28} barRadius={0} />,
    );
    expect(new Set(widths(container))).toEqual(new Set([28]));
  });

  it('fill gradient: one linearGradient per series, unique per chart, used by every bar', () => {
    const { container } = render(
      <>
        <BarChart categories={DAYS} series={SERIES} fill="gradient" />
        <BarChart
          categories={DAYS}
          series={SERIES}
          fill="gradient"
          gradient={{ direction: 'across', from: 0.2, to: 0.9 }}
        />
      </>,
    );
    const [a, b] = Array.from(container.querySelectorAll('.kc-bar-chart'));
    const ga = a.querySelectorAll('linearGradient.kc-bar-gradient');
    expect(ga).toHaveLength(1);
    const id = ga[0].getAttribute('id')!;
    expect(id).toMatch(/^kc-grad-[\w-]+-0-p$/);
    expect(b.querySelector('linearGradient')!.getAttribute('id')).not.toBe(id);
    const stops = ga[0].querySelectorAll('stop');
    expect(stops[0].getAttribute('stop-opacity')).toBe('0.35');
    expect(stops[1].getAttribute('stop-opacity')).toBe('1');
    expect((stops[0] as SVGStopElement).style.stopColor).not.toBe('');
    for (const p of Array.from(a.querySelectorAll<SVGPathElement>('path.kc-bar'))) {
      expect(p.style.fill).toBe(`url("#${id}")`);
    }
    expect(b.querySelector('linearGradient')!.getAttribute('x2')).toBe('1');
  });

  it('per series gradient and solid default: no defs without options', () => {
    const plain = render(<BarChart categories={DAYS} series={SERIES} />);
    expect(plain.container.querySelector('defs')).toBeNull();
    const mixed = render(
      <BarChart
        categories={DAYS}
        series={[
          { name: 'A', data: DATA },
          { name: 'B', data: DATA, fill: 'gradient' },
        ]}
      />,
    );
    expect(mixed.container.querySelectorAll('linearGradient')).toHaveLength(1);
    const filled = Array.from(
      mixed.container.querySelectorAll<SVGPathElement>('path.kc-bar'),
    ).filter((p) => p.style.fill.startsWith('url('));
    expect(filled.map((p) => p.getAttribute('data-series'))).toEqual(DAYS.map(() => '1'));
  });

  it('lists: barFill gradient adds the modifier and only the opacities given', () => {
    const { container } = render(
      <>
        <RankingList
          items={[{ label: 'A', value: 3 }]}
          barFill="gradient"
          gradient={{ from: 0.2 }}
        />
        <ProgressList items={[{ label: 'A', value: 3 }]} />
        <ProgressList items={[{ label: 'A', value: 3 }]} barFill="gradient" />
      </>,
    );
    const ranking = container.querySelector<HTMLElement>('.kc-ranking')!;
    expect(ranking.classList).toContain('kc-ranking--gradient');
    expect(ranking.style.getPropertyValue('--kc-gradient-from-opacity')).toBe('0.2');
    expect(ranking.style.getPropertyValue('--kc-gradient-to-opacity')).toBe('');
    const [plain, gradient] = Array.from(container.querySelectorAll<HTMLElement>('.kc-progress'));
    expect(plain.classList).not.toContain('kc-progress--gradient');
    expect(gradient.classList).toContain('kc-progress--gradient');
  });
});
