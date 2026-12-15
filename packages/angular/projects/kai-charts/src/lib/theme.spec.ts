import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { provideKaiCharts } from './core/config';
import { KcDataTable } from './data-table/data-table';
import { KcLineChart } from './line-chart/line-chart';
import { KcRankingList } from './ranking-list/ranking-list';
import { KcRingChart } from './ring-chart/ring-chart';

const DAYS = ['lun', 'mar', 'mié'];
const SERIES = [
  { name: 'Actas', data: [3, 5, 4] },
  { name: 'Citas', data: [2, 4, 3] },
];

@Component({
  imports: [KcBarChart, KcRingChart, KcDataTable],
  template: `
    <kc-bar-chart [categories]="days" [series]="series" />
    <kc-ring-chart [items]="[{ name: 'A', value: 0.5 }]" />
    <kc-data-table [columns]="[{ key: 'a', header: 'A' }]" [rows]="[{ id: 1, a: 'x' }]" />
  `,
})
class Tokens {
  days = DAYS;
  series = SERIES;
}

@Component({
  imports: [KcBarChart, KcLineChart, KcRankingList],
  template: `
    <kc-bar-chart [categories]="days" [series]="series" />
    <kc-line-chart [categories]="days" [series]="series" />
    <kc-ranking-list [items]="[{ label: 'A', value: 3 }]" />
  `,
})
class Soft {
  days = DAYS;
  series = SERIES;
}

@Component({
  imports: [KcBarChart],
  template: `
    <kc-bar-chart
      [categories]="days"
      [series]="series"
      showGrid
      legendPosition="bottom"
      style="--kc-tick-color: red; --kc-tick-font-size: 15px"
    />
  `,
})
class Wins {
  days = DAYS;
  series = SERIES;
}

async function mount<T>(host: new () => T, theme?: unknown) {
  await TestBed.configureTestingModule({
    imports: [host],
    providers: theme ? [provideKaiCharts({ theme: theme as never })] : [],
  }).compileComponents();
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('theme provider (C14.1)', () => {
  it('sets the tokens on the root of every component', async () => {
    const root = await mount(Tokens, { fontSize: 13, palette: ['#4f46e5'], track: '#eee' });
    for (const selector of ['kc-bar-chart', 'kc-ring-chart', 'kc-data-table']) {
      const el = root.querySelector<HTMLElement>(selector)!;
      expect(el.style.getPropertyValue('--kc-font-size')).toBe('13px');
      expect(el.style.getPropertyValue('--kc-color-1')).toBe('#4f46e5');
      expect(el.style.getPropertyValue('--kc-track')).toBe('#eee');
    }
  });

  it("preset 'soft': no grid nor value axis, gradient bars, legend on top with circles", async () => {
    const root = await mount(Soft, 'soft');
    const bar = root.querySelector<HTMLElement>('kc-bar-chart')!;
    expect(bar.querySelectorAll('.kc-grid')).toHaveLength(0);
    expect(bar.querySelector('.kc-bar-gradient, linearGradient')).not.toBeNull();
    expect(
      bar.querySelector('.kc-legend--top.kc-legend--start.kc-legend--marker-circle'),
    ).not.toBeNull();
    expect(bar.style.getPropertyValue('--kc-tick-color')).toBe('#98a2b3');
    // Tokens the component also binds (tickFontSize, gradient) keep the theme value when unset.
    expect(bar.style.getPropertyValue('--kc-tick-font-size')).toBe('12px');
    const line = root.querySelector<HTMLElement>('kc-line-chart')!;
    expect(line.style.getPropertyValue('--kc-line-width')).toBe('4');
    expect(line.style.getPropertyValue('--kc-tick-font-size')).toBe('12px');
    const ranking = root.querySelector<HTMLElement>('kc-ranking-list')!;
    expect(ranking.style.getPropertyValue('--kc-gradient-from-opacity')).toBe('0.35');
    expect(line.querySelectorAll('.kc-grid')).toHaveLength(0);
    expect(root.querySelector('.kc-ranking--gradient')).not.toBeNull();
  });

  it('an input and the style written on the element win over the theme', async () => {
    const root = await mount(Wins, 'soft');
    const bar = root.querySelector<HTMLElement>('kc-bar-chart')!;
    expect(bar.querySelectorAll('.kc-grid').length).toBeGreaterThan(0);
    expect(bar.querySelector('.kc-legend--top')).toBeNull();
    expect(bar.style.getPropertyValue('--kc-tick-color')).toBe('red');
    expect(bar.style.getPropertyValue('--kc-tick-font-size')).toBe('15px');
  });

  it('without a theme the host keeps no style attribute', async () => {
    const root = await mount(Soft);
    expect(root.querySelector('kc-bar-chart')!.getAttribute('style')).toBeNull();
  });
});
