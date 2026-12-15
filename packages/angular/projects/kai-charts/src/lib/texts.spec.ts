import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KC_TEXTS, type KcTexts } from 'kai-charts-core';
import { KcBarChart } from './bar-chart/bar-chart';
import { provideKaiCharts } from './core/config';
import { KcDataTable } from './data-table/data-table';
import { KcFunnelChart } from './funnel-chart/funnel-chart';
import { KcLineChart } from './line-chart/line-chart';
import { KcMonthCalendar } from './month-calendar/month-calendar';
import { KcPeriodPicker } from './period-picker/period-picker';
import { KcProgressList } from './progress-list/progress-list';
import { KcRankingList } from './ranking-list/ranking-list';
import { KcRankingTable } from './ranking-table/ranking-table';
import { KcStateMap } from './state-map/state-map';
import { KcVenezuelaMap } from './venezuela-map/venezuela-map';
import { KcWaterfallChart } from './waterfall-chart/waterfall-chart';

/** Every text replaced by `⟦key⟧` (functions too). */
const MARKED = Object.fromEntries(
  Object.entries(KC_TEXTS).map(([key, value]) => [
    key,
    typeof value === 'function' ? () => `⟦${key}⟧` : `⟦${key}⟧`,
  ]),
) as unknown as KcTexts;

/** The Spanish defaults: fixed strings as whole words, and what the functions write. */
const DEFAULTS: RegExp[] = [
  ...Object.values(KC_TEXTS)
    .filter((v): v is string => typeof v === 'string')
    .map(
      (v) =>
        new RegExp(`(^|[^\\p{L}])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u'),
    ),
  /\d+–\d+ de \d+/,
  /Sin datos: \d+ de \d+/,
  /del inicio/,
  /respecto del anterior/,
  /Sem \d+/,
  /\bT\d \d{4}\b/,
];

@Component({
  imports: [
    KcBarChart,
    KcLineChart,
    KcFunnelChart,
    KcWaterfallChart,
    KcDataTable,
    KcMonthCalendar,
    KcPeriodPicker,
    KcProgressList,
    KcRankingList,
    KcRankingTable,
    KcVenezuelaMap,
    KcStateMap,
  ],
  template: `
    <kc-bar-chart [categories]="days" [series]="series" [partialFrom]="6" showTable />
    <kc-bar-chart [categories]="[]" [series]="[]" />
    <kc-bar-chart [categories]="days" [series]="series" loading />
    <kc-line-chart [categories]="days" [series]="series" [partialFrom]="6" showTable />
    <kc-funnel-chart [steps]="steps" showTable />
    <kc-waterfall-chart
      [categories]="['Inicio', 'Altas', 'Bajas', 'Fin']"
      [data]="[10, 5, null, 12]"
      [totalIndexes]="[3]"
      showTable
    />
    <kc-data-table [columns]="columns" [rows]="rows" [pageSize]="5" exportFileName="x" />
    <kc-month-calendar [year]="2026" [month]="12" />
    <kc-period-picker [value]="{ from: '2026-10-12', to: '2026-10-18' }" today="2026-11-18" />
    <kc-progress-list [items]="progress" />
    <kc-ranking-list [items]="ranking" />
    <kc-ranking-table [columns]="[{ key: 'n', header: 'Trámites' }]" [rows]="tableRows" />
    <kc-venezuela-map [data]="[{ id: 'VE-V', value: 5 }]" />
    <kc-state-map state="Narnia" />
  `,
})
class Everything {
  days = ['8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
  series = [{ name: 'Registrados', data: [10, 12, 14, 13, 15, 16, 9] }];
  steps = [
    { label: 'Recibidas', value: 100 },
    { label: 'Revisadas', value: null },
    { label: 'Firmadas', value: 40, sublabel: 'en la Sala' },
  ];
  columns = [
    { key: 'name', header: 'Oficina' },
    { key: 'n', header: 'Cantidad', type: 'number' as const, total: true },
  ];
  rows = Array.from({ length: 12 }, (_, i) => ({ id: i, name: `Oficina ${i + 1}`, n: i }));
  progress = [{ label: 'Jornada A', value: 20, max: 50, target: 38, projected: 30 }];
  ranking = [{ label: 'Jornada A', value: 20, target: 38 }];
  tableRows = [{ label: 'Zulia', values: { n: 3 } }];
}

function strings(root: HTMLElement): string {
  const parts = [root.textContent ?? ''];
  root.querySelectorAll('[aria-label], [title]').forEach((el) => {
    parts.push(el.getAttribute('aria-label') ?? '', el.getAttribute('title') ?? '');
  });
  // Region names are data, not texts of the library («Distrito Capital»).
  return parts.join('\n').replaceAll('Distrito Capital', '');
}

describe('KcTexts (R13.1)', () => {
  it('criterion 1: with every text replaced, no Spanish default is left in the DOM', async () => {
    await TestBed.configureTestingModule({
      imports: [Everything],
      providers: [provideKaiCharts({ texts: MARKED })],
    }).compileComponents();
    const fixture = TestBed.createComponent(Everything);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 50));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    // Custom mode shows the «from» and «to» calendars.
    const chips = root.querySelectorAll<HTMLButtonElement>('.kc-period__chip');
    chips[chips.length - 1].click();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 50));
    fixture.detectChanges();
    const text = strings(root);
    expect(DEFAULTS.filter((re) => re.test(text)).map(String)).toEqual([]);
    for (const key of [
      'partialLabel',
      'emptyText',
      'pageRange',
      'exportLabel',
      'previousMonth',
      'fromLabel',
      'presetWeek',
      'stateUnavailable',
      'mapEmpty',
      'stepHeader',
      'cumulativeHeader',
      'rankingNameHeader',
    ]) {
      expect(text).toContain(`⟦${key}⟧`);
    }
  }, 20_000);

  it('criterion 2: a partial dictionary changes only those keys', async () => {
    await TestBed.configureTestingModule({
      imports: [KcDataTable],
      providers: [provideKaiCharts({ texts: { exportLabel: 'Export CSV' } })],
    }).compileComponents();
    const fixture = TestBed.createComponent(KcDataTable);
    fixture.componentRef.setInput('columns', [{ key: 'name', header: 'Oficina' }]);
    fixture.componentRef.setInput(
      'rows',
      Array.from({ length: 12 }, (_, i) => ({ id: i, name: `Oficina ${i + 1}` })),
    );
    fixture.componentRef.setInput('pageSize', 5);
    fixture.componentRef.setInput('exportFileName', 'x');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.kc-data-table__export')!.textContent?.trim()).toBe('Export CSV');
    expect(root.querySelector('.kc-data-table__page-info')!.textContent?.trim()).toBe('1–5 de 12');
    expect(root.querySelector('.kc-data-table__pager')!.getAttribute('aria-label')).toBe(
      'Paginación',
    );
  });

  it('the component input still wins over the global text', async () => {
    await TestBed.configureTestingModule({
      imports: [KcDataTable],
      providers: [provideKaiCharts({ texts: { exportLabel: 'Export CSV' } })],
    }).compileComponents();
    const fixture = TestBed.createComponent(KcDataTable);
    fixture.componentRef.setInput('columns', [{ key: 'name', header: 'Oficina' }]);
    fixture.componentRef.setInput('rows', [{ id: 1, name: 'Oficina 1' }]);
    fixture.componentRef.setInput('exportFileName', 'x');
    fixture.componentRef.setInput('exportLabel', 'Mine');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.kc-data-table__export')!.textContent?.trim()).toBe('Mine');
  });
});
