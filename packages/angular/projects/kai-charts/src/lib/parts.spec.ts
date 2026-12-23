import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KC_PARTS, kcParts, type KcComponentName } from 'kai-charts-core';
import { KcAlertList } from './alert-list/alert-list';
import { KcTimetable } from './timetable/timetable';
import { KcPensumGrid } from './pensum-grid/pensum-grid';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcDataTable } from './data-table/data-table';
import { KcFunnelChart } from './funnel-chart/funnel-chart';
import { KcKpiCard } from './kpi-card/kpi-card';
import { KcLineChart } from './line-chart/line-chart';
import { KcMonthCalendar } from './month-calendar/month-calendar';
import { KcPeriodPicker } from './period-picker/period-picker';
import { KcProgressList } from './progress-list/progress-list';
import { KcRankingList } from './ranking-list/ranking-list';
import { KcRankingTable } from './ranking-table/ranking-table';
import { KcRingChart } from './ring-chart/ring-chart';
import { KcScatterChart } from './scatter-chart/scatter-chart';
import { KcHeatmap } from './heatmap/heatmap';
import { KcGaugeChart } from './gauge-chart/gauge-chart';
import { KcVenezuelaMap } from './venezuela-map/venezuela-map';
import { KcWaterfallChart } from './waterfall-chart/waterfall-chart';

/** Same lists as the React `parts.spec.tsx`: both renderers draw the same parts. */
const PARTS_EXPECTED: Record<string, readonly string[]> = {
  'bar-chart': [
    'axis-label',
    'axis-line',
    'bar',
    'empty',
    'grid-line',
    'legend',
    'legend-item',
    'legend-marker',
    'loading',
    'marker',
    'mirror-table',
    'plot',
    'reference-label',
    'reference-line',
    'value-label',
  ],
  'line-chart': [
    'area',
    'axis-label',
    'axis-line',
    'empty',
    'grid-line',
    'legend',
    'legend-item',
    'legend-marker',
    'line',
    'loading',
    'mirror-table',
    'plot',
    'point',
    'reference-label',
    'reference-line',
    'value-label',
  ],
  'waterfall-chart': [
    'axis-label',
    'axis-line',
    'bar',
    'connector',
    'empty',
    'grid-line',
    'loading',
    'mirror-table',
    'missing',
    'plot',
    'value-label',
  ],
  'funnel-chart': ['bar', 'empty', 'loading', 'mirror-table', 'missing', 'plot', 'step-label'],
  heatmap: [
    'cell',
    'column-header',
    'column-total',
    'empty',
    'group-header',
    'legend',
    'legend-item',
    'legend-marker',
    'loading',
    'mirror-table',
    'plot',
    'row-header',
    'row-subtitle',
    'row-total',
    'scroll',
  ],
  'scatter-chart': [
    'axis-line',
    'axis-x',
    'axis-y',
    'empty',
    'grid-line',
    'legend',
    'legend-item',
    'legend-marker',
    'loading',
    'median',
    'median-label',
    'mirror-table',
    'note',
    'plot',
    'point',
    'reference-label',
    'reference-line',
    'size-legend',
  ],
  'gauge-chart': [
    'band',
    'band-label',
    'caption',
    'center-value',
    'loading',
    'mirror-table',
    'plot',
    'target',
    'target-label',
    'track',
    'value-arc',
  ],
  'ring-chart': [
    'arc',
    'center-label',
    'center-value',
    'empty',
    'legend',
    'legend-item',
    'legend-marker',
    'loading',
    'plot',
    'track',
    'trend',
  ],
  'kpi-card': ['caption', 'label', 'meta', 'trend', 'value'],
  'progress-list': [
    'bar',
    'empty',
    'item',
    'label',
    'loading',
    'projected',
    'target',
    'track',
    'value',
  ],
  'ranking-list': [
    'bar',
    'empty',
    'item',
    'label',
    'loading',
    'rank',
    'sublabel',
    'target',
    'track',
    'value',
  ],
  'ranking-table': [
    'bar',
    'cell',
    'empty',
    'header-cell',
    'loading',
    'rank',
    'row',
    'sort-button',
    'value',
  ],
  'month-calendar': [
    'caption',
    'day',
    'dot',
    'legend',
    'legend-item',
    'legend-marker',
    'loading',
    'nav-button',
    'title',
    'weekday',
  ],
  'period-picker': ['chip', 'label', 'nav-button'],
  'venezuela-map': ['capital', 'legend', 'loading', 'marker', 'plot', 'region'],
  'data-table': [
    'badge',
    'caption',
    'cell',
    'cell-bar',
    'clear-search',
    'empty',
    'export-button',
    'header-cell',
    'header-row',
    'loading',
    'match',
    'no-results',
    'page-button',
    'page-info',
    'pager',
    'progress',
    'row',
    'scroll',
    'search',
    'sort-button',
    'sticky-cell',
    'toolbar',
    'total-cell',
    'totals',
  ],
  'alert-list': [
    'count',
    'csv',
    'empty',
    'icon',
    'item',
    'list',
    'loading',
    'more',
    'title',
    'who',
    'why',
  ],
  timetable: [
    'block',
    'csv',
    'day-button',
    'day-header',
    'day-switch',
    'empty',
    'event',
    'grid-line',
    'legend',
    'legend-item',
    'loading',
    'mirror-table',
    'now-line',
    'plot',
    'subtitle',
    'time-label',
    'title',
  ],
  'pensum-grid': [
    'code',
    'column',
    'column-footer',
    'column-header',
    'credits',
    'csv',
    'empty',
    'grade',
    'legend',
    'legend-item',
    'legend-marker',
    'loading',
    'name',
    'scroll',
    'tile',
  ],
};

const DAYS = ['8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const SERIES = [
  { name: 'Registrados', data: [10, 12, 14, 13, 15, 16, 9] },
  { name: 'Llegados', data: [8, 11, 12, 12, 14, 15, 8] },
];
class Data {
  days = DAYS;
  series = SERIES;
  references = [{ value: 12, label: 'Meta' }];
  markers = [{ name: 'p90', data: [12, 13, 15, 14, 16, 17, 10] }];
  steps = [
    { label: 'Recibidas', value: 100 },
    { label: 'Revisadas', value: null },
    { label: 'Firmadas', value: 40, sublabel: 'en la Sala' },
  ];
  rings = [
    { name: 'Zulia', value: 0.7 },
    { name: 'Lara', value: 0.4 },
  ];
  progress = [{ label: 'Jornada A', value: 20, max: 50, target: 38, projected: 30 }];
  ranking = [{ label: 'Jornada A', value: 20, target: 38, sublabel: 'Zulia' }];
  tableColumns = [{ key: 'n', header: 'Trámites', bar: true }];
  tableRows = [{ label: 'Zulia', values: { n: 3 } }];
  events = [{ date: '2026-12-08', kind: 'jornada', count: 2 }];
  kinds = [{ kind: 'jornada', name: 'Jornadas' }];
  period = { from: '2026-10-12', to: '2026-10-18' };
  mapData = [{ id: 'VE-V', value: 5 }];
  mapMarkers = [{ id: 'm1', lat: 10.5, lng: -66.9, label: 'Sede' }];
  dtColumns = [
    { key: 'name', header: 'Oficina' },
    { key: 'state', header: 'Estado', type: 'badge' as const, badgeColors: { Activa: 'success' } },
    { key: 'n', header: 'Cantidad', type: 'number' as const, total: true, bar: true },
    { key: 'n', header: 'Avance', type: 'progress' as const, progress: { max: 12 } },
  ];
  dtRows = Array.from({ length: 12 }, (_, i) => ({
    id: i,
    name: `Oficina ${i + 1}`,
    state: 'Activa',
    n: i,
  }));
  oneColumn = [{ key: 'name', header: 'Oficina' }];
  oneRow = [{ id: 1, name: 'A' }];
}

@Component({
  imports: [KcBarChart],
  template: `
    <kc-bar-chart
      [categories]="days"
      [series]="series"
      showValues
      showTable
      [referenceLines]="references"
      [markers]="markers"
    />
    <kc-bar-chart [categories]="[]" [series]="[]" />
    <kc-bar-chart [categories]="days" [series]="series" loading />
  `,
})
class BarHost extends Data {}

@Component({
  imports: [KcLineChart],
  template: `
    <kc-line-chart
      [categories]="days"
      [series]="series"
      area
      showEndValues
      showTable
      [referenceLines]="references"
    />
    <kc-line-chart [categories]="[]" [series]="[]" />
    <kc-line-chart [categories]="days" [series]="series" loading />
  `,
})
class LineHost extends Data {}

@Component({
  imports: [KcWaterfallChart],
  template: `
    <kc-waterfall-chart
      [categories]="['Inicio', 'Altas', 'Bajas', 'Fin']"
      [data]="[10, 5, null, 12]"
      [totalIndexes]="[3]"
      showTable
    />
    <kc-waterfall-chart [categories]="[]" [data]="[]" />
    <kc-waterfall-chart [categories]="['A']" [data]="[1]" loading />
  `,
})
class WaterfallHost extends Data {}

@Component({
  imports: [KcFunnelChart],
  template: `
    <kc-funnel-chart [steps]="steps" showTable />
    <kc-funnel-chart [steps]="[]" />
    <kc-funnel-chart [steps]="[{ label: 'A', value: 1 }]" loading />
  `,
})
class FunnelHost extends Data {}

@Component({
  imports: [KcHeatmap],
  template: `
    <kc-heatmap
      [rows]="['a', 'b']"
      [columns]="['x', 'y']"
      [data]="[
        [0, 1],
        [1, 0],
      ]"
      [categories]="[
        { value: 0, label: 'Ok' },
        { value: 1, label: 'Mal' },
      ]"
      [rowGroups]="[{ label: 'G', rows: 2 }]"
      [rowSubtitles]="['n = 1', 'n = 2']"
      rowTotals
      columnTotals
      showTable
    />
    <kc-heatmap [rows]="[]" [columns]="[]" [data]="[]" />
    <kc-heatmap [rows]="['a']" [columns]="['x']" [data]="[[1]]" loading />
  `,
})
class HeatmapHost extends Data {}

@Component({
  imports: [KcScatterChart],
  template: `
    <kc-scatter-chart
      [series]="scatter"
      yScale="log"
      showMedian
      showSizeLegend
      showTable
      [referenceLines]="[{ value: 50, label: 'Plazo' }]"
    />
    <kc-scatter-chart [series]="[]" />
    <kc-scatter-chart [series]="scatter" loading />
  `,
})
class ScatterHost extends Data {
  scatter = [
    {
      name: 'A',
      points: [
        { x: 1, y: 10, size: 5 },
        { x: 2, y: 0, size: 2 },
      ],
    },
    { name: 'B', points: [{ x: 1, y: 100, size: 50 }] },
  ];
}

@Component({
  imports: [KcRingChart],
  template: `
    <kc-ring-chart [items]="rings" centerLabel="Avance" centerValue="55%" [centerTrend]="0.05" />
    <kc-ring-chart [items]="[]" />
    <kc-ring-chart [items]="[{ name: 'A', value: 1 }]" loading />
  `,
})
class RingHost extends Data {}

@Component({
  imports: [KcGaugeChart],
  template: `
    <kc-gauge-chart
      [value]="72.5"
      [bands]="gaugeBands"
      [target]="{ value: 80 }"
      caption="del mes"
      label="Precisión"
      showTable
    />
    <kc-gauge-chart [value]="50" loading />
  `,
})
class GaugeHost extends Data {
  gaugeBands = [
    { from: 0, to: 50, label: 'Bajo', tone: 'danger' as const },
    { from: 50, to: 80, label: 'Aceptable', tone: 'warning' as const },
    { from: 80, to: 100, label: 'Bueno', tone: 'success' as const },
  ];
}

@Component({
  imports: [KcKpiCard],
  template: `
    <kc-kpi-card label="Actas" [value]="1200" subtext="del mes" [trend]="0.08" />
    <kc-kpi-card label="Actas" [value]="1200" loading />
  `,
})
class KpiHost extends Data {}

@Component({
  imports: [KcProgressList],
  template: `
    <kc-progress-list [items]="progress" />
    <kc-progress-list [items]="[]" />
    <kc-progress-list [items]="[{ label: 'A', value: 1 }]" loading />
  `,
})
class ProgressHost extends Data {}

@Component({
  imports: [KcRankingList],
  template: `
    <kc-ranking-list [items]="ranking" />
    <kc-ranking-list [items]="[]" />
    <kc-ranking-list [items]="[{ label: 'A', value: 1 }]" loading />
  `,
})
class RankingHost extends Data {}

@Component({
  imports: [KcRankingTable],
  template: `
    <kc-ranking-table [columns]="tableColumns" [rows]="tableRows" />
    <kc-ranking-table [columns]="[{ key: 'n', header: 'Trámites' }]" [rows]="[]" />
    <kc-ranking-table [columns]="[{ key: 'n', header: 'Trámites' }]" [rows]="[]" loading />
  `,
})
class RankingTableHost extends Data {}

@Component({
  imports: [KcMonthCalendar],
  template: `
    <kc-month-calendar
      [year]="2026"
      [month]="12"
      [events]="events"
      [kinds]="kinds"
      footer="Cumplimiento: 89 %"
    />
    <kc-month-calendar [year]="2026" [month]="12" loading />
  `,
})
class CalendarHost extends Data {}

@Component({
  imports: [KcPeriodPicker],
  template: `<kc-period-picker [value]="period" today="2026-11-18" />`,
})
class PeriodHost extends Data {}

@Component({
  imports: [KcVenezuelaMap],
  template: `
    <kc-venezuela-map [data]="mapData" [markers]="mapMarkers" />
    <kc-venezuela-map [data]="[]" loading />
  `,
})
class MapHost extends Data {}

@Component({
  imports: [KcDataTable],
  template: `
    <kc-data-table
      [columns]="dtColumns"
      [rows]="dtRows"
      [pageSize]="5"
      exportFileName="x"
      searchable
      highlightMatches
      search="ofi"
      stickyColumns="1"
      caption="Oficinas"
    />
    <kc-data-table [columns]="oneColumn" [rows]="[]" />
    <kc-data-table [columns]="oneColumn" [rows]="oneRow" search="zzz" />
    <kc-data-table [columns]="oneColumn" [rows]="[]" loading />
  `,
})
class DataTableHost extends Data {}

@Component({
  imports: [KcAlertList],
  template: `
    <kc-alert-list [items]="alerts" [limit]="1" csv />
    <kc-alert-list [items]="[]" />
    <kc-alert-list [items]="alerts" loading />
  `,
})
class AlertHost extends Data {
  alerts = [
    { id: 'a', severity: 'critical' as const, title: 'A', why: 'b', who: 'c', count: 2 },
    { id: 'b', severity: 'notice' as const, title: 'B', href: '#b' },
  ];
}

@Component({
  imports: [KcTimetable],
  template: `
    <kc-timetable [events]="classes" density="comfortable" nowLine now="09:15" csv showTable />
    <kc-timetable [events]="classes" density="compact" [day]="0" />
    <kc-timetable [events]="[]" />
    <kc-timetable [events]="classes" loading />
  `,
})
class TimetableHost extends Data {
  classes = [
    {
      id: 1,
      day: 0,
      start: '08:00',
      end: '09:30',
      title: 'Matemática',
      subtitle: 'Aula 1',
      group: 'A',
    },
    { id: 2, day: 0, start: '09:00', end: '10:00', title: 'Física', group: 'B' },
    { id: 3, day: 2, start: '14:00', end: '15:00', title: 'Inglés', group: 'A' },
  ];
}

@Component({
  imports: [KcPensumGrid],
  template: `
    <kc-pensum-grid [semesters]="['1', '2']" [subjects]="subjects" [currentSemester]="1" csv />
    <kc-pensum-grid [subjects]="[]" />
    <kc-pensum-grid [subjects]="subjects" loading />
  `,
})
class PensumHost extends Data {
  subjects = [
    { code: 'A', name: 'Uno', semester: 0, credits: 4, status: 'approved' as const, grade: 15 },
    {
      code: 'B',
      name: 'Dos',
      semester: 1,
      credits: 3,
      status: 'pending' as const,
      prerequisites: ['A'],
    },
  ];
}

const HOSTS: Record<Exclude<KcComponentName, 'state-map'>, Type<unknown>> = {
  'bar-chart': BarHost,
  'line-chart': LineHost,
  'waterfall-chart': WaterfallHost,
  'funnel-chart': FunnelHost,
  'scatter-chart': ScatterHost,
  heatmap: HeatmapHost,
  'ring-chart': RingHost,
  'gauge-chart': GaugeHost,
  'kpi-card': KpiHost,
  'progress-list': ProgressHost,
  'ranking-list': RankingHost,
  'ranking-table': RankingTableHost,
  'month-calendar': CalendarHost,
  'period-picker': PeriodHost,
  'venezuela-map': MapHost,
  'data-table': DataTableHost,
  'alert-list': AlertHost,
  timetable: TimetableHost,
  'pensum-grid': PensumHost,
};

describe('stable data-kc-part names (R13.2)', () => {
  for (const [name, host] of Object.entries(HOSTS) as [
    Exclude<KcComponentName, 'state-map'>,
    Type<unknown>,
  ][]) {
    it(`${name}: every part is documented in KC_PARTS and none disappeared`, async () => {
      await TestBed.configureTestingModule({ imports: [host] }).compileComponents();
      const fixture = TestBed.createComponent(host);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const found = new Set<string>();
      (fixture.nativeElement as HTMLElement)
        .querySelectorAll('[data-kc-part]')
        .forEach((el) => kcParts(el.getAttribute('data-kc-part')).forEach((p) => found.add(p)));
      const parts = [...found].sort();
      const documented = new Set<string>(KC_PARTS[name]);
      expect(parts.filter((p) => !documented.has(p))).toEqual([]);
      expect(parts).toEqual(PARTS_EXPECTED[name]);
    });
  }
});
