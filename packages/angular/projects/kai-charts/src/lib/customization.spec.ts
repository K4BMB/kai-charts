import { Component, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcKpiCard } from './kpi-card/kpi-card';
import { KcProgressList } from './progress-list/progress-list';
import { KcRankingList } from './ranking-list/ranking-list';
import { KcRingChart } from './ring-chart/ring-chart';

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

@Component({
  imports: [KcKpiCard],
  template: `
    <kc-kpi-card
      id="compact"
      label="Trámites del día"
      [value]="128"
      subtext="vs ayer"
      variant="compact"
    />
    <kc-kpi-card
      id="sized"
      label="A"
      [value]="1"
      variant="compact"
      [truncate]="false"
      [iconCircleSize]="40"
      [iconSize]="18"
      accentSurface="#eef2ff"
      [labelSize]="13"
      [valueSize]="22"
      [metaSize]="11"
    />
    <kc-kpi-card id="plain" label="A" [value]="1" subtext="b" />
  `,
})
class Kpis {}

@Component({
  imports: [KcRankingList, KcProgressList],
  template: `
    <kc-ranking-list
      id="custom"
      [items]="ranking"
      rankStyle="plain"
      valueColor="row"
      [dividers]="false"
      [trackHeight]="8"
      [trackRadius]="2"
      [labelSize]="14"
      [valueSize]="15"
      [sublabelSize]="11"
      [rowGapPx]="12"
      [rankSize]="28"
      rankFirstColor="#4f46e5"
      rankColor="#475467"
      rankSurface="#fff"
    />
    <kc-ranking-list id="none" [items]="ranking" rankStyle="none" />
    <kc-ranking-list id="plain" [items]="ranking" />
    <kc-progress-list
      id="progress"
      [items]="progress"
      valueColor="text"
      [dividers]="false"
      [trackHeight]="8"
    />
    <kc-progress-list id="progress-plain" [items]="progress" />
  `,
})
class Lists {
  ranking = RANKING;
  progress = PROGRESS;
}

@Component({
  imports: [KcRingChart],
  template: `
    <kc-ring-chart id="half" [items]="rings" [startAngle]="-90" [endAngle]="90" lineCap="butt" />
    <kc-ring-chart
      id="custom"
      [items]="rings"
      trackColor="rgb(152, 162, 179)"
      centerLabel="Avance"
      centerValue="72%"
      [centerLabelSize]="12"
      [centerValueSize]="20"
      centerValueColor="#4f46e5"
      legendPosition="right"
    />
    <kc-ring-chart id="none" [items]="rings" legendPosition="none" />
    <kc-ring-chart id="plain" [items]="rings" />
  `,
})
class Rings {
  rings = RINGS;
}

async function mount(host: Type<unknown>) {
  await TestBed.configureTestingModule({ imports: [host] }).compileComponents();
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('KPI compact and sizes (C14.5)', () => {
  it('compact truncates with the full text in title; sizes become tokens; same DOM without them', async () => {
    const root = await mount(Kpis);
    const compact = root.querySelector('#compact')!;
    expect(compact.classList).toContain('kc-kpi--compact');
    expect(compact.classList).toContain('kc-kpi--truncate');
    expect(compact.querySelector('.kc-kpi__label')!.getAttribute('title')).toBe('Trámites del día');
    expect(compact.querySelector('.kc-kpi__subtext')!.getAttribute('title')).toBe('vs ayer');

    const sized = root.querySelector<HTMLElement>('#sized')!;
    expect(sized.classList).not.toContain('kc-kpi--truncate');
    expect(sized.style.getPropertyValue('--kc-kpi-icon-circle-size')).toBe('40px');
    expect(sized.style.getPropertyValue('--kc-kpi-icon-size')).toBe('18px');
    expect(sized.style.getPropertyValue('--kc-kpi-accent-surface')).toBe('#eef2ff');
    expect(sized.style.getPropertyValue('--kc-kpi-label-size')).toBe('13px');
    expect(sized.style.getPropertyValue('--kc-kpi-value-size')).toBe('22px');
    expect(sized.style.getPropertyValue('--kc-kpi-meta-size')).toBe('11px');

    const plain = root.querySelector('#plain')!;
    expect(plain.className).toBe('kc-chart kc-kpi kc-kpi--plain');
    expect(plain.getAttribute('style')).toBeNull();
    expect(plain.querySelector('[title]')).toBeNull();
  });
});

describe('lists (C14.6)', () => {
  it('rankStyle, value color, dividers and sizes; defaults keep the DOM', async () => {
    const root = await mount(Lists);
    const custom = root.querySelector<HTMLElement>('#custom')!;
    for (const name of [
      'kc-ranking--rank-plain',
      'kc-ranking--value-row',
      'kc-ranking--no-dividers',
    ]) {
      expect(custom.classList).toContain(name);
    }
    expect(custom.style.getPropertyValue('--kc-list-track-height')).toBe('8px');
    expect(custom.style.getPropertyValue('--kc-list-track-radius')).toBe('2px');
    expect(custom.style.getPropertyValue('--kc-list-row-gap')).toBe('12px');
    expect(custom.style.getPropertyValue('--kc-rank-size')).toBe('28px');
    expect(custom.style.getPropertyValue('--kc-rank-first-bg')).toBe('#4f46e5');
    expect(custom.style.getPropertyValue('--kc-rank-color')).toBe('#475467');
    expect(custom.style.getPropertyValue('--kc-rank-bg')).toBe('#fff');
    expect(custom.querySelectorAll('.kc-ranking__rank')).toHaveLength(3);
    expect(root.querySelectorAll('#none .kc-ranking__rank')).toHaveLength(0);

    const plain = root.querySelector('#plain')!;
    expect(plain.className).toBe('kc-chart kc-ranking');
    expect(plain.getAttribute('style')).toBeNull();

    const progress = root.querySelector<HTMLElement>('#progress')!;
    expect(progress.classList).toContain('kc-progress--value-text');
    expect(progress.classList).toContain('kc-progress--no-dividers');
    expect(progress.style.getPropertyValue('--kc-list-track-height')).toBe('8px');
    const progressPlain = root.querySelector('#progress-plain')!;
    expect(progressPlain.className).toBe('kc-chart kc-progress');
    expect(progressPlain.getAttribute('style')).toBeNull();
  });
});

describe('ring (C14.4)', () => {
  it('half ring, track color, center sizes and legend position; defaults keep the DOM', async () => {
    const root = await mount(Rings);
    const half = root.querySelector<HTMLElement>('#half')!;
    expect(half.classList).toContain('kc-ring--partial');
    expect(half.style.getPropertyValue('--kc-ring-line-cap')).toBe('butt');
    const track = half.querySelector('.kc-ring__track')!;
    const arc = half.querySelector('.kc-ring__arc')!;
    expect(track.getAttribute('stroke-dasharray')).toMatch(/^[\d.]+ [\d.]+$/);
    expect(track.getAttribute('transform')).toBe(arc.getAttribute('transform'));
    expect(arc.getAttribute('transform')).toMatch(/^rotate\(-180 /);
    expect(half.querySelector('svg')!.getAttribute('viewBox')).toBe('0 1 200 100');

    const custom = root.querySelector<HTMLElement>('#custom')!;
    expect(custom.classList).toContain('kc-ring--legend-right');
    expect(custom.querySelector<SVGElement>('.kc-ring__track')!.style.stroke).toBe(
      'rgb(152, 162, 179)',
    );
    expect(custom.style.getPropertyValue('--kc-ring-label-size')).toBe('12px');
    expect(custom.style.getPropertyValue('--kc-ring-value-size')).toBe('20px');
    expect(custom.style.getPropertyValue('--kc-ring-value-color')).toBe('#4f46e5');
    expect(root.querySelector('#none .kc-ring__legend')).toBeNull();

    const plain = root.querySelector('#plain')!;
    expect(plain.className).toBe('kc-chart kc-ring');
    const plainTrack = plain.querySelector('.kc-ring__track')!;
    expect(plainTrack.hasAttribute('stroke-dasharray')).toBe(false);
    expect(plainTrack.hasAttribute('transform')).toBe(false);
    expect(plain.querySelector('.kc-ring__arc')!.getAttribute('transform')).toBe(
      'rotate(-90 100 100)',
    );
  });
});
