import { vi } from 'vitest';
import { Component, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { provideKaiCharts } from './core/config';
import { KcDataTable } from './data-table/data-table';
import { KcKpiCard } from './kpi-card/kpi-card';
import { KcLineChart } from './line-chart/line-chart';
import { KcMonthCalendar } from './month-calendar/month-calendar';
import { KcRankingTable } from './ranking-table/ranking-table';
import { KcVenezuelaMap } from './venezuela-map/venezuela-map';

const EVENTS = [
  { date: '2026-10-05', kind: 'journey' },
  { date: '2026-10-09', kind: 'journey' },
  { date: '2026-10-09', kind: 'closed' },
];
const KINDS = [
  { kind: 'journey', name: 'Jornadas', tone: 'info' as const },
  { kind: 'closed', name: 'Cierres', tone: 'success' as const },
];
const CATEGORIES = ['Lun', 'Mar'];
const SERIES = [{ name: 'Registrados', data: [10, 20] }];

@Component({
  imports: [KcMonthCalendar],
  template: `
    <kc-month-calendar id="plain" [year]="2026" [month]="10" [events]="events" [kinds]="kinds" />
    <kc-month-calendar
      id="custom"
      [year]="2026"
      [month]="10"
      [events]="events"
      [kinds]="kinds"
      today="2026-10-09"
      todayStyle="filled"
      navStyle="ghost"
      legendPosition="top"
      [showTotals]="false"
      [cellSize]="36"
      [dayRadius]="8"
      [navSize]="28"
      [dotSize]="5"
      [titleSize]="15"
      [weekdaySize]="11"
    />
    <kc-month-calendar
      id="none"
      [year]="2026"
      [month]="10"
      [events]="events"
      [kinds]="kinds"
      legendPosition="none"
    />
  `,
})
class Calendars {
  events = EVENTS;
  kinds = KINDS;
}

@Component({
  imports: [KcBarChart, KcLineChart],
  template: `
    <kc-bar-chart id="dark" [categories]="categories" [series]="series" />
    <kc-bar-chart id="light" [categories]="categories" [series]="series" tooltipTheme="light" />
    <kc-line-chart id="line" [categories]="categories" [series]="series" tooltipTheme="light" />
  `,
})
class Tooltips {
  categories = CATEGORIES;
  series = SERIES;
}

@Component({
  imports: [KcBarChart],
  template: `
    <kc-bar-chart id="themed" [categories]="categories" [series]="series" />
    <kc-bar-chart id="forced" [categories]="categories" [series]="series" tooltipTheme="dark" />
  `,
})
class ThemedTooltips {
  categories = CATEGORIES;
  series = SERIES;
}

const TABLE_COLUMNS = [
  { key: 'docs', header: 'Trámites' },
  { key: 'share', header: 'Parte', format: { style: 'percent' as const } },
];
const TABLE_ROWS = [
  { label: 'Zulia', values: { docs: 5260, share: 0.31 } },
  { label: 'Miranda', values: { docs: 4940, share: 0.29 } },
];
const DATA_COLUMNS = [
  { key: 'office', header: 'Oficina', type: 'text' as const },
  { key: 'docs', header: 'Trámites', type: 'number' as const },
];
const DATA_ROWS = [
  { office: 'Centro', docs: 120 },
  { office: 'Norte', docs: 80 },
];

@Component({
  imports: [KcRankingTable, KcDataTable],
  template: `
    <kc-ranking-table id="rank-plain" [columns]="columns" [rows]="rows" />
    <kc-ranking-table
      id="rank-custom"
      [columns]="columns"
      [rows]="rows"
      headerCase="normal"
      zebra
      boldValues
      [headerSize]="11"
      [cellSize]="13"
    />
    <kc-data-table id="data-plain" [columns]="dataColumns" [rows]="dataRows" />
    <kc-data-table
      id="data-custom"
      [columns]="dataColumns"
      [rows]="dataRows"
      headerCase="normal"
      zebra
      boldValues
      [headerSize]="11"
      [cellSize]="13"
    />
  `,
})
class Tables {
  columns = TABLE_COLUMNS;
  rows = TABLE_ROWS;
  dataColumns = DATA_COLUMNS;
  dataRows = DATA_ROWS;
}

const MAP_DATA = [
  { id: 'VE-V', value: 100 },
  { id: 'VE-M', value: 300 },
  { id: 'VE-A', value: 500 },
];

@Component({
  imports: [KcVenezuelaMap],
  template: `
    <kc-venezuela-map id="map-plain" [data]="data" color="#2563eb" />
    <kc-venezuela-map
      id="map-linear"
      [data]="data"
      [colorScale]="{ from: '#dbeafe', to: '#1d4ed8' }"
      hoverStyle="outline"
      legendPosition="top"
      emptyColor="#eee"
      borderColor="#333"
      [borderWidth]="2"
    />
    <kc-venezuela-map id="map-steps" [data]="data" [colorScale]="['#aaa', '#bbb', '#ccc']" />
  `,
})
class Maps {
  data = MAP_DATA;
}

const DAYS = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'];
const FORECAST_SERIES = [
  {
    name: 'Acumulado',
    data: [260, 590, 940, 1290, 1640, 1990, 2340, 2690],
    forecastFrom: 4,
  },
  { name: 'Meta del día', data: [152, 152, 190, 190, 228, 228, 228, 190], dash: 'dashed' as const },
];

@Component({
  imports: [KcLineChart],
  template: `
    <kc-line-chart id="forecast" [categories]="days" [series]="series" area [partialFrom]="3" />
    <kc-line-chart id="line-plain" [categories]="days" [series]="plain" />
  `,
})
class Forecast {
  days = DAYS;
  series = FORECAST_SERIES;
  plain = [{ name: 'A', data: [1, 2, 3, 4, 5, 6, 7, 8] }];
}

const NOTES = [
  {
    category: '9 dic',
    label: 'Falla del lector de huellas (estación 6)',
    tone: 'warning' as const,
  },
  { category: '11 dic', label: 'Inician 2 jornadas', tone: 'info' as const },
  { category: '11 dic', label: 'Llega el kit 0.1.69', detail: 'Estación 2' },
  { category: 'nunca', label: 'Ignorada' },
];
const NOTE_DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic'];

@Component({
  imports: [KcBarChart, KcLineChart],
  template: `
    <kc-bar-chart
      id="bar-notes"
      [categories]="days"
      [series]="series"
      [annotations]="notes"
      showAnnotationList
      (annotationClick)="clicked = $event"
    />
    <kc-line-chart id="line-notes" [categories]="days" [series]="series" [annotations]="notes" />
    <kc-bar-chart id="bar-none" [categories]="days" [series]="series" />
  `,
})
class Annotated {
  days = NOTE_DAYS;
  series = [{ name: 'Trámites', data: [10, 12, 6, 7, 20] }];
  notes = NOTES;
  clicked: unknown = null;
}

@Component({
  imports: [KcKpiCard],
  template: `
    <kc-kpi-card id="kpi-plain" label="Trámites registrados" [value]="4672" [trend]="0.04" />
    <kc-kpi-card
      id="kpi-full"
      label="Trámites registrados"
      [value]="4672"
      [target]="5181"
      [spark]="spark"
      sparkPartialLast
      [trend]="0.04"
    />
    <kc-kpi-card id="kpi-over" label="A" [value]="108" [target]="100" />
  `,
})
class Kpis {
  spark = [3100, 3350, null, 3900, 4100, 4400, 4672];
}

async function mount(host: Type<unknown>, theme?: unknown) {
  await TestBed.configureTestingModule({
    imports: [host],
    providers: theme ? [provideKaiCharts({ theme: theme as never })] : [],
  }).compileComponents();
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, fixture };
}

function openTooltip(chart: Element, fixture: { detectChanges(): void }): Element | null {
  const shape = chart.querySelector('[role="img"]')!;
  shape.dispatchEvent(new FocusEvent('focus'));
  fixture.detectChanges();
  return chart.querySelector('.kc-tooltip');
}

describe('calendar customisation (C14.8)', () => {
  it('without inputs: same classes, no style, legend under the grid with totals', async () => {
    const { root } = await mount(Calendars);
    const plain = root.querySelector('#plain')!;
    expect(plain.className).toBe('kc-chart kc-calendar');
    expect(plain.getAttribute('style')).toBeNull();
    const children = Array.from(plain.children).map((el) => el.tagName);
    expect(children.indexOf('TABLE')).toBeLessThan(children.indexOf('UL'));
    expect(plain.querySelectorAll('.kc-calendar__legend-total')).toHaveLength(2);
  });

  it('sizes become tokens; today filled, ghost nav, legend on top without totals', async () => {
    const { root } = await mount(Calendars);
    const custom = root.querySelector<HTMLElement>('#custom')!;
    expect(custom.classList).toContain('kc-calendar--today-filled');
    expect(custom.classList).toContain('kc-calendar--nav-ghost');
    expect(custom.classList).toContain('kc-calendar--legend-top');
    expect(custom.style.getPropertyValue('--kc-calendar-cell-size')).toBe('36px');
    expect(custom.style.getPropertyValue('--kc-calendar-day-radius')).toBe('8px');
    expect(custom.style.getPropertyValue('--kc-calendar-nav-size')).toBe('28px');
    expect(custom.style.getPropertyValue('--kc-calendar-dot-size')).toBe('5px');
    expect(custom.style.getPropertyValue('--kc-calendar-title-size')).toBe('15px');
    expect(custom.style.getPropertyValue('--kc-calendar-weekday-size')).toBe('11px');
    const children = Array.from(custom.children).map((el) => el.tagName);
    expect(children.indexOf('UL')).toBeLessThan(children.indexOf('TABLE'));
    expect(custom.querySelectorAll('.kc-calendar__legend')).toHaveLength(1);
    expect(custom.querySelector('.kc-calendar__legend-total')).toBeNull();
    expect(custom.querySelector('.kc-calendar__day--today')).not.toBeNull();
  });

  it("legendPosition='none' removes the legend", async () => {
    const { root } = await mount(Calendars);
    const none = root.querySelector('#none')!;
    expect(none.querySelector('.kc-calendar__legend')).toBeNull();
    expect(none.classList).not.toContain('kc-calendar--legend-top');
  });
});

describe('tooltip theme (C14.9)', () => {
  it('dark by default; tooltipTheme="light" adds kc-tooltip--light in bars and lines', async () => {
    const { root, fixture } = await mount(Tooltips);
    expect(openTooltip(root.querySelector('#dark')!, fixture)!.classList).not.toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(root.querySelector('#light')!, fixture)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(root.querySelector('#line')!, fixture)!.classList).toContain(
      'kc-tooltip--light',
    );
  });

  it('the theme sets the default and the input wins', async () => {
    const { root, fixture } = await mount(ThemedTooltips, { tooltipTheme: 'light' });
    expect(openTooltip(root.querySelector('#themed')!, fixture)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(root.querySelector('#forced')!, fixture)!.classList).not.toContain(
      'kc-tooltip--light',
    );
  });
});

describe('table customisation (C14.6)', () => {
  it('header case, zebra, bold values and sizes; defaults keep the DOM', async () => {
    const { root } = await mount(Tables);
    for (const name of ['rank', 'data']) {
      const base = name === 'rank' ? 'kc-ranking-table' : 'kc-data-table';
      const plain = root.querySelector<HTMLElement>(`#${name}-plain`)!;
      expect(plain.classList).not.toContain(`${base}--zebra`);
      expect(plain.classList).not.toContain(`${base}--header-normal`);
      expect(plain.classList).not.toContain(`${base}--bold-values`);
      expect(plain.getAttribute('style')).toBeNull();
      const custom = root.querySelector<HTMLElement>(`#${name}-custom`)!;
      expect(custom.classList).toContain(`${base}--header-normal`);
      expect(custom.classList).toContain(`${base}--zebra`);
      expect(custom.classList).toContain(`${base}--bold-values`);
      expect(custom.style.getPropertyValue('--kc-table-header-size')).toBe('11px');
      expect(custom.style.getPropertyValue('--kc-table-cell-size')).toBe('13px');
    }
  });
});

describe('map scale and borders (C14.7)', () => {
  const region = (root: Element, id: string) =>
    Array.from(root.querySelectorAll<SVGPathElement>('.kc-map__region')).find((p) =>
      p.getAttribute('aria-label')!.startsWith(id),
    )!;

  it('without inputs: color + opacity and a plain legend bar', async () => {
    const { root } = await mount(Maps);
    const plain = root.querySelector<HTMLElement>('#map-plain')!;
    const caracas = region(plain, 'Distrito Capital');
    expect(caracas.style.fill).toBe('rgb(37, 99, 235)');
    expect(caracas.getAttribute('fill-opacity')).toBe('1');
    expect(
      plain.querySelector<HTMLElement>('.kc-map__legend-bar')!.getAttribute('style'),
    ).toBeNull();
    expect(plain.classList).not.toContain('kc-map--hover-outline');
    expect(plain.style.getPropertyValue('--kc-map-border-width')).toBe('');
  });

  it('linear scale paints real colors, gradient legend on top, outline hover and border tokens', async () => {
    const { root } = await mount(Maps);
    const map = root.querySelector<HTMLElement>('#map-linear')!;
    expect(region(map, 'Distrito Capital').style.fill).toBe('rgb(29, 78, 216)');
    expect(region(map, 'Zulia').style.fill).toBe('rgb(219, 234, 254)');
    expect(region(map, 'Miranda').getAttribute('style')).toContain('color-mix');
    expect(map.querySelector<HTMLElement>('.kc-map__legend-bar')!.style.background).toContain(
      'linear-gradient',
    );
    const children = Array.from(map.children).map((el) => el.className);
    expect(children.findIndex((c) => c.includes('kc-map__legend'))).toBeLessThan(
      children.findIndex((c) => c.includes('kc-plot')),
    );
    expect(map.classList).toContain('kc-map--hover-outline');
    expect(map.classList).toContain('kc-map--legend-top');
    expect(map.style.getPropertyValue('--kc-map-empty')).toBe('#eee');
    expect(map.style.getPropertyValue('--kc-map-border')).toBe('#333');
    expect(map.style.getPropertyValue('--kc-map-border-width')).toBe('2');
  });

  it('an array of colors draws one legend class per color', async () => {
    const { root } = await mount(Maps);
    const map = root.querySelector<HTMLElement>('#map-steps')!;
    expect(map.querySelectorAll('.kc-map__legend-class')).toHaveLength(3);
    expect(map.querySelector('.kc-map__legend-bar')).toBeNull();
    expect(region(map, 'Distrito Capital').style.fill).toBe('rgb(204, 204, 204)');
  });
});

describe('KPI spark and target (C6)', () => {
  const percent = (v: number) =>
    new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 0 }).format(v);

  it('without the inputs: no spark, no target; the aria-label is the title (C19)', async () => {
    const { root } = await mount(Kpis);
    const plain = root.querySelector('#kpi-plain')!;
    expect(plain.querySelector('.kc-kpi__spark')).toBeNull();
    expect(plain.querySelector('.kc-kpi__target')).toBeNull();
    expect(plain.getAttribute('aria-label')).toBe('Trámites registrados');
  });

  it('spark with a gap and a hollow last dot, target bar and text, aria-label', async () => {
    const { root } = await mount(Kpis);
    const full = root.querySelector('#kpi-full')!;
    const spark = full.querySelector('.kc-kpi__spark')!;
    expect(spark.querySelector('path')!.getAttribute('d')!.match(/M/g)).toHaveLength(2);
    expect(spark.querySelector('circle')!.classList).toContain('kc-kpi__spark-dot--partial');
    const target = full.querySelector<HTMLElement>('.kc-kpi__target')!;
    expect(target.classList).not.toContain('kc-kpi__target--over');
    expect(target.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe(
      `${(4672 / 5181) * 100}%`,
    );
    const text = `${percent(4672 / 5181)} de la meta`;
    expect(target.querySelector('.kc-kpi__target-text')!.textContent).toBe(text);
    expect(full.getAttribute('aria-label')).toBe(
      `Trámites registrados: 4.672; ${text}; tendencia en alza`,
    );
  });

  it('over the goal: full bar, «+8% sobre la meta»', async () => {
    const { root } = await mount(Kpis);
    const over = root.querySelector('#kpi-over')!.querySelector<HTMLElement>('.kc-kpi__target')!;
    expect(over.classList).toContain('kc-kpi__target--over');
    expect(over.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe('100%');
    expect(over.querySelector('.kc-kpi__target-text')!.textContent).toBe(
      `+${percent(0.08)} sobre la meta`,
    );
  });
});

describe('dashed series and forecast (C2)', () => {
  it('dotted forecast stretch, hollow points, «Proyectado» row, dashed series and swatch', async () => {
    const { root, fixture } = await mount(Forecast);
    const chart = root.querySelector('#forecast')!;
    expect(chart.querySelectorAll('.kc-line--forecast')).toHaveLength(1);
    expect(chart.querySelectorAll('.kc-line--partial')).toHaveLength(2);
    expect(chart.querySelectorAll('.kc-line--dashed')).toHaveLength(1);
    expect(chart.querySelectorAll('.kc-area--forecast')).toHaveLength(1);
    const points = chart.querySelectorAll('.kc-point[data-series="0"]');
    expect(points[4].classList).toContain('kc-point--forecast');
    expect(points[3].classList).not.toContain('kc-point--forecast');
    expect(points[4].getAttribute('aria-label')).toContain('(Proyectado)');
    points[4].dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    const names = Array.from(chart.querySelectorAll('.kc-tooltip__name')).map((n) => n.textContent);
    expect(names[0]).toBe('Acumulado · Proyectado');
    expect(chart.querySelectorAll('.kc-legend__swatch--dashed').length).toBeGreaterThanOrEqual(1);
    // C2.1: the partial swatch is dashed with a hollow dot, the projection has its own item.
    expect(chart.querySelectorAll('.kc-legend__swatch--dashed-hollow')).toHaveLength(1);
    expect(chart.querySelectorAll('.kc-legend__swatch--dotted-hollow')).toHaveLength(1);
    const legendNames = Array.from(chart.querySelectorAll('.kc-legend__item')).map((i) =>
      i.textContent?.trim(),
    );
    expect(legendNames).toContain('Proyección');
    expect(legendNames).toContain('Parcial');

    const plain = root.querySelector('#line-plain')!;
    expect(plain.querySelector('.kc-line--forecast')).toBeNull();
    expect(plain.querySelector('.kc-line--dashed')).toBeNull();
    expect(plain.querySelector('.kc-point--forecast')).toBeNull();
  });
});

describe('annotations (C3)', () => {
  it('two flags (one shared), lines, tooltip, list, click; nothing without annotations', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { root, fixture } = await mount(Annotated);
    const bar = root.querySelector('#bar-notes')!;
    const flags = bar.querySelectorAll('.kc-annotation');
    expect(flags).toHaveLength(2);
    expect(bar.querySelectorAll('.kc-annotation__line')).toHaveLength(2);
    expect(flags[0].querySelector('.kc-annotation__number')!.textContent?.trim()).toBe('1');
    expect(flags[1].querySelector('.kc-annotation__number')!.textContent?.trim()).toBe('2');
    expect(flags[0].getAttribute('aria-label')).toBe(
      '9 dic: Falla del lector de huellas (estación 6)',
    );
    expect(flags[0].getAttribute('role')).toBe('img');
    expect(flags[0].getAttribute('tabindex')).toBe('0');
    expect(warn).toHaveBeenCalled();
    flags[1].dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    const tooltip = bar.querySelector('.kc-tooltip')!;
    expect(tooltip.querySelector('.kc-tooltip__title')!.textContent).toBe('11 dic');
    expect(tooltip.querySelectorAll('.kc-tooltip__row')).toHaveLength(2);
    const list = bar.querySelectorAll('.kc-annotation-list__item');
    expect(list).toHaveLength(3);
    // C3.1: the list repeats the flag number; a grouped flag shows «×2» beside its number.
    expect(
      Array.from(list).map((i) =>
        i.querySelector('.kc-annotation-list__number')?.textContent?.trim(),
      ),
    ).toEqual(['1', '2', '2']);
    expect(flags[1].querySelector('.kc-annotation__count')?.textContent?.trim()).toBe('×2');
    expect(flags[0].querySelector('.kc-annotation__count')).toBeNull();
    expect(list[2].textContent).toContain('Estación 2');
    flags[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    const host = fixture.componentInstance as Annotated;
    expect(host.clicked).toEqual({ item: NOTES[0], index: 0 });

    expect(root.querySelector('#line-notes')!.querySelectorAll('.kc-annotation')).toHaveLength(2);
    const none = root.querySelector('#bar-none')!;
    expect(none.querySelector('.kc-annotation')).toBeNull();
    expect(none.querySelector('.kc-annotation-list')).toBeNull();
    warn.mockRestore();
  });
});
