import { TestBed } from '@angular/core/testing';
import { KcDataTable } from './data-table/data-table';
import { KcLineChart } from './line-chart/line-chart';
import { KcVenezuelaMap, type MapRegionClickEvent } from './venezuela-map/venezuela-map';
import { KcWaterfallChart } from './waterfall-chart/waterfall-chart';

const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const STEPS = [
  'Registrados en la estación',
  'Aún en su cola',
  'Faltan según su cierre',
  'En revisión en la sede',
  'Incorporados',
];
const CATALOG = [
  { id: 'EDO. ZULIA', value: 954 },
  { id: 'EDO. MIRANDA', value: 812 },
  { id: 'EDO. LARA', value: 640 },
  { id: 'EDO. CARABOBO', value: 590 },
  { id: 'EDO. TACHIRA', value: 410 },
  { id: 'EDO. BOLIVAR', value: 380 },
  { id: 'EDO. ANZOATEGUI', value: 300 },
];

describe('end labels, never -0, wrapped table text and the map datum', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KcLineChart, KcWaterfallChart, KcDataTable, KcVenezuelaMap],
    }).compileComponents();
  });

  it('spreads close end labels apart and writes name and value with endLabel="both"', () => {
    const fixture = TestBed.createComponent(KcLineChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', [
      { name: 'Registrados', data: [400, 700, 1400, 900, 1100, 1000, 980, 963] },
      { name: 'Llegados', data: [380, 650, 1300, 880, 1050, 990, 950, 955] },
      { name: 'Incorporados', data: [300, 600, 1200, 850, 1000, 900, 930, 948] },
    ]);
    fixture.componentRef.setInput('showEndValues', true);
    fixture.componentRef.setInput('endLabel', 'both');
    fixture.componentRef.setInput('height', 300);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const labels = Array.from(root.querySelectorAll('svg text.kc-value'));
    expect(labels.map((l) => l.textContent?.trim())).toEqual([
      'Registrados · 963',
      'Llegados · 955',
      'Incorporados · 948',
    ]);
    const ys = labels.map((l) => Number(l.getAttribute('y')));
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(14);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(14);
    expect(root.querySelectorAll('line.kc-line__end-guide').length).toBeGreaterThan(0);
  });

  it('never writes -0 in a waterfall and draws the zero step as a neutral line', () => {
    const fixture = TestBed.createComponent(KcWaterfallChart);
    fixture.componentRef.setInput('categories', STEPS);
    fixture.componentRef.setInput('data', [4672, -156, -0, -18, 4498]);
    fixture.componentRef.setInput('totalIndexes', [0, 4]);
    fixture.componentRef.setInput('showTable', true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).not.toMatch(/-0\b/);
    expect(root.querySelectorAll('.kc-waterfall__bar--zero')).toHaveLength(1);
    expect(root.querySelectorAll('.kc-waterfall__bar--up')).toHaveLength(0);
    const ticks = Array.from(root.querySelectorAll('text.kc-tick')).filter((t) =>
      t.querySelector('title'),
    );
    const names = ticks
      .map((t) => t.querySelector('title')?.textContent)
      .filter((n) => STEPS.includes(n ?? ''));
    expect(names).toEqual(STEPS);
    expect(root.querySelectorAll('text.kc-tick tspan').length).toBeGreaterThan(0);
    expect(ticks.some((t) => t.textContent?.includes('…'))).toBe(false);
  });

  it('wraps a long text column and aligns the rows to the top', () => {
    const fixture = TestBed.createComponent(KcDataTable);
    fixture.componentRef.setInput('columns', [
      { key: 'name', header: 'Indicador' },
      { key: 'what', header: 'Qué cuenta', wrap: true, minWidth: '16ch', maxWidth: '420px' },
      { key: 'n', header: 'Valor', type: 'number' },
    ]);
    fixture.componentRef.setInput('rows', [
      {
        id: 1,
        name: 'Registrados',
        what: 'Trámites que la estación guardó en el día, aunque todavía no hayan llegado a la sede.',
        n: 4672,
      },
    ]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.classList.contains('kc-data-table--wrap')).toBe(true);
    const th = root.querySelectorAll('thead th')[1] as HTMLElement;
    expect(th.classList.contains('kc-data-table__cell--wrap')).toBe(true);
    expect(th.style.minWidth).toBe('16ch');
    expect(th.style.maxWidth).toBe('420px');
    const cells = root.querySelectorAll('tbody td');
    expect(cells[1].classList.contains('kc-data-table__cell--wrap')).toBe(true);
    expect(cells[2].classList.contains('kc-data-table__cell--wrap')).toBe(false);
    fixture.componentRef.setInput('columns', [{ key: 'name', header: 'Indicador' }]);
    fixture.detectChanges();
    expect(root.classList.contains('kc-data-table--wrap')).toBe(false);
  });

  it('emits the consumer datum on click and counts the grey regions in the legend', () => {
    const fixture = TestBed.createComponent(KcVenezuelaMap);
    fixture.componentRef.setInput('data', CATALOG);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const events: MapRegionClickEvent[] = [];
    fixture.componentInstance.regionClick.subscribe((e) => events.push(e));
    const region = (id: string) => root.querySelector(`[data-id="${id}"]`) as SVGPathElement;
    region('VE-V').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    region('VE-O').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(events[0].datum?.id).toBe('EDO. ZULIA');
    expect(events[0].datum?.value).toBe(954);
    expect(events[1].datum).toBeUndefined();
    expect(root.querySelector('.kc-map__legend-empty')?.textContent?.trim()).toBe(
      'Sin datos: 19 de 26',
    );
    fixture.componentRef.setInput(
      'emptyLegendFormat',
      (e: number, t: number) => `${t - e} con datos`,
    );
    fixture.detectChanges();
    expect(root.querySelector('.kc-map__legend-empty')?.textContent?.trim()).toBe('7 con datos');
  });
});
