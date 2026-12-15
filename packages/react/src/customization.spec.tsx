import { render } from '@testing-library/react';
import { KpiCard } from './kpi-card';
import { ProgressList } from './progress-list';
import { RankingList } from './ranking-list';
import { RingChart } from './ring-chart';

const RANKING = [
  { label: 'Zulia', value: 5260 },
  { label: 'Miranda', value: 4940 },
  { label: 'Carabobo', value: 3540 },
];
const PROGRESS = [
  { label: 'Actas', value: 0.82, caption: 'del mes' },
  { label: 'Citas', value: 0.4 },
];
const RINGS = [
  { name: 'Saldo', value: 0.917 },
  { name: 'Emitidas', value: 0.942 },
];

describe('KPI compact and sizes (C14.5)', () => {
  it('compact: one row with the label and the note truncated, full text in title', () => {
    const { container } = render(
      <KpiCard label="Trámites del día" value={128} subtext="vs ayer" variant="compact" />,
    );
    const root = container.querySelector('.kc-kpi')!;
    expect(root.classList).toContain('kc-kpi--compact');
    expect(root.classList).toContain('kc-kpi--truncate');
    expect(root.querySelector('.kc-kpi__label')!.getAttribute('title')).toBe('Trámites del día');
    expect(root.querySelector('.kc-kpi__subtext')!.getAttribute('title')).toBe('vs ayer');
  });

  it('sizes and colors become tokens; truncate={false} turns truncation off', () => {
    const { container } = render(
      <KpiCard
        label="A"
        value={1}
        variant="compact"
        truncate={false}
        iconCircleSize={40}
        iconSize={18}
        accentSurface="#eef2ff"
        labelSize={13}
        valueSize={22}
        metaSize={11}
      />,
    );
    const root = container.querySelector<HTMLElement>('.kc-kpi')!;
    expect(root.classList).not.toContain('kc-kpi--truncate');
    expect(root.style.getPropertyValue('--kc-kpi-icon-circle-size')).toBe('40px');
    expect(root.style.getPropertyValue('--kc-kpi-icon-size')).toBe('18px');
    expect(root.style.getPropertyValue('--kc-kpi-accent-surface')).toBe('#eef2ff');
    expect(root.style.getPropertyValue('--kc-kpi-label-size')).toBe('13px');
    expect(root.style.getPropertyValue('--kc-kpi-value-size')).toBe('22px');
    expect(root.style.getPropertyValue('--kc-kpi-meta-size')).toBe('11px');
    expect(root.querySelector('.kc-kpi__label')!.hasAttribute('title')).toBe(false);
  });

  it('without the new inputs the DOM is the same as before', () => {
    const { container } = render(<KpiCard label="A" value={1} subtext="b" />);
    const root = container.querySelector('.kc-kpi')!;
    expect(root.className).toBe('kc-chart kc-kpi');
    expect(root.getAttribute('style')).toBeNull();
    expect(root.querySelector('[title]')).toBeNull();
  });
});

describe('lists (C14.6)', () => {
  it('rankStyle, value color, dividers and sizes', () => {
    const { container } = render(
      <RankingList
        items={RANKING}
        rankStyle="plain"
        valueColor="row"
        dividers={false}
        trackHeight={8}
        trackRadius={2}
        labelSize={14}
        valueSize={15}
        sublabelSize={11}
        rowGapPx={12}
        rankSize={28}
        rankFirstColor="#4f46e5"
        rankColor="#475467"
        rankSurface="#fff"
      />,
    );
    const root = container.querySelector<HTMLElement>('.kc-ranking')!;
    for (const name of [
      'kc-ranking--rank-plain',
      'kc-ranking--value-row',
      'kc-ranking--no-dividers',
    ]) {
      expect(root.classList).toContain(name);
    }
    expect(root.style.getPropertyValue('--kc-list-track-height')).toBe('8px');
    expect(root.style.getPropertyValue('--kc-list-track-radius')).toBe('2px');
    expect(root.style.getPropertyValue('--kc-list-row-gap')).toBe('12px');
    expect(root.style.getPropertyValue('--kc-rank-size')).toBe('28px');
    expect(root.style.getPropertyValue('--kc-rank-first-bg')).toBe('#4f46e5');
    expect(root.style.getPropertyValue('--kc-rank-color')).toBe('#475467');
    expect(root.style.getPropertyValue('--kc-rank-bg')).toBe('#fff');
    expect(root.querySelectorAll('.kc-ranking__rank')).toHaveLength(3);
  });

  it("rankStyle='none' hides the rank; defaults keep the DOM", () => {
    const none = render(<RankingList items={RANKING} rankStyle="none" />).container;
    expect(none.querySelectorAll('.kc-ranking__rank')).toHaveLength(0);
    const plain = render(<RankingList items={RANKING} />).container;
    const root = plain.querySelector('.kc-ranking')!;
    expect(root.className).toBe('kc-chart kc-ranking');
    expect(root.getAttribute('style')).toBeNull();
    expect(root.querySelectorAll('.kc-ranking__rank')).toHaveLength(3);
  });

  it('progress list: value in the text color, sizes and no dividers', () => {
    const { container } = render(
      <ProgressList items={PROGRESS} valueColor="text" dividers={false} trackHeight={8} />,
    );
    const root = container.querySelector<HTMLElement>('.kc-progress')!;
    expect(root.classList).toContain('kc-progress--value-text');
    expect(root.classList).toContain('kc-progress--no-dividers');
    expect(root.style.getPropertyValue('--kc-list-track-height')).toBe('8px');
    const plain = render(<ProgressList items={PROGRESS} />).container.querySelector(
      '.kc-progress',
    )!;
    expect(plain.className).toBe('kc-chart kc-progress');
    expect(plain.getAttribute('style')).toBeNull();
  });
});

describe('ring (C14.4)', () => {
  it('half ring: the track gets its length and the same start as the arcs', () => {
    const { container } = render(
      <RingChart items={RINGS} startAngle={-90} endAngle={90} lineCap="butt" />,
    );
    const root = container.querySelector<HTMLElement>('.kc-ring')!;
    expect(root.classList).toContain('kc-ring--partial');
    expect(root.style.getPropertyValue('--kc-ring-line-cap')).toBe('butt');
    const track = root.querySelector('.kc-ring__track')!;
    const arc = root.querySelector('.kc-ring__arc')!;
    expect(track.getAttribute('stroke-dasharray')).toMatch(/^[\d.]+ [\d.]+$/);
    expect(track.getAttribute('transform')).toBe(arc.getAttribute('transform'));
    expect(arc.getAttribute('transform')).toMatch(/^rotate\(-180 /);
    expect(root.querySelector('svg')!.getAttribute('viewBox')).toBe('0 1 200 100');
  });

  it('track color, center sizes and legend position', () => {
    const { container } = render(
      <RingChart
        items={RINGS}
        trackColor="rgb(152, 162, 179)"
        centerLabel="Avance"
        centerValue="72%"
        centerLabelSize={12}
        centerValueSize={20}
        centerValueColor="#4f46e5"
        legendPosition="right"
      />,
    );
    const root = container.querySelector<HTMLElement>('.kc-ring')!;
    expect(root.classList).toContain('kc-ring--legend-right');
    expect(root.querySelector<SVGElement>('.kc-ring__track')!.style.stroke).toBe(
      'rgb(152, 162, 179)',
    );
    expect(root.style.getPropertyValue('--kc-ring-label-size')).toBe('12px');
    expect(root.style.getPropertyValue('--kc-ring-value-size')).toBe('20px');
    expect(root.style.getPropertyValue('--kc-ring-value-color')).toBe('#4f46e5');
    const none = render(<RingChart items={RINGS} legendPosition="none" />).container;
    expect(none.querySelector('.kc-ring__legend')).toBeNull();
  });

  it('without the new inputs: full tracks without dash, arcs from the top', () => {
    const { container } = render(<RingChart items={RINGS} />);
    const root = container.querySelector('.kc-ring')!;
    expect(root.className).toBe('kc-chart kc-ring');
    const track = root.querySelector('.kc-ring__track')!;
    expect(track.hasAttribute('stroke-dasharray')).toBe(false);
    expect(track.hasAttribute('transform')).toBe(false);
    expect(root.querySelector('.kc-ring__arc')!.getAttribute('transform')).toBe(
      'rotate(-90 100 100)',
    );
  });
});
