import { TestBed } from '@angular/core/testing';
import { PeriodChange } from 'kai-charts-core';
import { KcDataTable } from './data-table/data-table';
import { KcFunnelChart } from './funnel-chart/funnel-chart';
import { KcLineChart } from './line-chart/line-chart';
import { KcPeriodPicker } from './period-picker/period-picker';
import { KcWaterfallChart } from './waterfall-chart/waterfall-chart';

const DAYS = Array.from(
  { length: 90 },
  (_, i) => `${(i % 30) + 1} ${['ago', 'sep', 'oct'][Math.floor(i / 30)]}`,
);
const LONG = 'Etapa con un nombre bastante largo para ver que el porcentaje no se pierde';

describe('dense axes, funnel lines, waterfall axis, currency labels, rolling periods', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KcLineChart, KcFunnelChart, KcWaterfallChart, KcDataTable, KcPeriodPicker],
    }).compileComponents();
  });

  it('draws only the category labels that fit on a 90-day line chart (R6)', () => {
    const fixture = TestBed.createComponent(KcLineChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', [
      { name: 'Actas', data: DAYS.map((_, i) => (i * 37) % 500) },
    ]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const labels = Array.from(root.querySelectorAll('text.kc-tick')).filter(
      (t) => t.getAttribute('text-anchor') === 'middle',
    );
    expect(labels.length).toBeGreaterThan(3);
    expect(labels.length).toBeLessThan(90);
  });

  it('splits a funnel text below its bar in two lines (R1.1)', () => {
    const fixture = TestBed.createComponent(KcFunnelChart);
    fixture.componentRef.setInput('steps', [
      { label: 'Recibidas', value: 1_000_000 },
      { label: LONG, value: 10_000 },
    ]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const text = Array.from(root.querySelectorAll('text.kc-funnel__text')).find((t) =>
      t.querySelector('tspan'),
    )!;
    const lines = Array.from(text.querySelectorAll('tspan')).map((s) => s.textContent?.trim());
    expect(lines[0]).toBe(LONG);
    expect(lines[1]).toMatch(/^10\.000 · 1\s?%$/);
  });

  it('formats the waterfall value axis with axisFormat', () => {
    const fixture = TestBed.createComponent(KcWaterfallChart);
    fixture.componentRef.setInput('categories', ['Ingreso', 'Gasto', 'Utilidad']);
    fixture.componentRef.setInput('data', [1_600_000, -400_000, 1_200_000]);
    fixture.componentRef.setInput('axisFormat', (v: number) => `${v / 1_000_000} M`);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const ticks = Array.from(root.querySelectorAll('text.kc-tick'))
      .map((t) => t.textContent?.trim() ?? '')
      .filter((t) => /\d/.test(t));
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.every((t) => t.endsWith(' M'))).toBe(true);
  });

  it('prints the currency label given in currencyLabels', () => {
    const fixture = TestBed.createComponent(KcDataTable);
    fixture.componentRef.setInput('columns', [
      { key: 'amount', header: 'Monto', type: 'money', currency: 'VES' },
    ]);
    fixture.componentRef.setInput('rows', [{ id: 1, amount: 1234.5 }]);
    fixture.componentRef.setInput('currencyLabels', { VES: 'Bs' });
    fixture.detectChanges();
    const cell = (fixture.nativeElement as HTMLElement).querySelector('td.kc-data-table__cell')!;
    expect(cell.textContent?.trim().replace(/\u00a0/g, ' ')).toBe('Bs 1.234,50');
  });

  it('applies the last 30 days ending today from its chip', () => {
    const fixture = TestBed.createComponent(KcPeriodPicker);
    const changes: PeriodChange[] = [];
    fixture.componentInstance.valueChange.subscribe((c) => changes.push(c));
    fixture.componentRef.setInput('today', '2026-12-11');
    fixture.componentRef.setInput('value', { from: '2026-01-01', to: '2026-01-31' });
    fixture.componentRef.setInput('presets', ['month', 'last30', 'last90', 'custom']);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const chip = Array.from(root.querySelectorAll<HTMLElement>('.kc-period__chip')).find(
      (c) => c.textContent?.trim() === 'Últimos 30 días',
    )!;
    chip.click();
    fixture.detectChanges();
    expect(changes.at(-1)).toEqual({ from: '2026-11-12', to: '2026-12-11', preset: 'last30' });
  });
});
