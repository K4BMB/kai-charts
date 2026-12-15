import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { LegendItem, TooltipRow } from 'kai-charts-core';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcMonthCalendar } from './month-calendar/month-calendar';
import { KcRingChart } from './ring-chart/ring-chart';

@Component({
  imports: [KcBarChart, KcRingChart, KcMonthCalendar],
  template: `
    <kc-bar-chart
      [categories]="['Lun', 'Mar']"
      [series]="[
        { name: 'Masivo', data: [10, 20] },
        { name: 'Ciudadano', data: [1, 2] },
      ]"
      [tooltipRows]="rows"
      [legendFormat]="legend"
    />
    <kc-ring-chart
      [items]="[
        { name: 'A', value: 50 },
        { name: 'B', value: 25 },
      ]"
      [legendFormat]="legend"
    />
    <kc-month-calendar
      [year]="2026"
      [month]="11"
      [events]="[{ date: '2026-11-03', kind: 'ok', count: 1500 }]"
      [kinds]="[{ kind: 'ok', name: 'Con datos' }]"
      showTotals
      [valueFormat]="money"
    />
  `,
})
class Host {
  rows = (ctx: { title: string; rows: TooltipRow[] }): TooltipRow[] => [
    ...ctx.rows,
    { name: 'Total', value: String(ctx.rows.length), active: false },
  ];
  legend = (item: LegendItem, index: number) => `${index + 1}. ${item.name}`;
  money = (v: number) => `${v} Bs`;
}

describe('formats (R13.4): tooltipRows, legendFormat, calendar valueFormat', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('legendFormat rewrites the legend items (bar) and replaces name + value (ring)', async () => {
    const { el } = await mount();
    const bar = Array.from(
      el.querySelectorAll('kc-bar-chart .kc-legend__item span:last-child'),
    ).map((s) => s.textContent?.trim());
    expect(bar).toEqual(['1. Masivo', '2. Ciudadano']);
    const ring = Array.from(el.querySelectorAll('.kc-ring__legend-name')).map((s) =>
      s.textContent?.trim(),
    );
    expect(ring).toEqual(['1. A', '2. B']);
    expect(el.querySelector('.kc-ring__legend-value')).toBeNull();
  });

  it('tooltipRows receives the library rows and returns the rows shown', async () => {
    const { el, fixture } = await mount();
    const bar = el.querySelector<SVGElement>('kc-bar-chart .kc-bar')!;
    bar.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    const rows = Array.from(el.querySelectorAll('kc-bar-chart .kc-tooltip__row'));
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows[rows.length - 1].textContent).toContain('Total');
  });

  it('valueFormat formats the calendar totals', async () => {
    const { el } = await mount();
    expect(el.querySelector('.kc-calendar__legend-total')?.textContent?.trim()).toBe('1500 Bs');
  });
});
