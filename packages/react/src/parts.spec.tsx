import { render } from '@testing-library/react';
import { KC_PARTS, kcParts, type KcComponentName } from 'kai-charts-core';
import type { ReactElement } from 'react';
import { BarChart } from './bar-chart';
import { DataTable } from './data-table';
import { FunnelChart } from './funnel-chart';
import { ScatterChart } from './scatter-chart';
import { Heatmap } from './heatmap';
import { Timetable } from './timetable';
import { PensumGrid } from './pensum-grid';
import { GaugeChart } from './gauge-chart';
import { KpiCard } from './kpi-card';
import { LineChart } from './line-chart';
import { MonthCalendar } from './month-calendar';
import { PeriodPicker } from './period-picker';
import { ProgressList } from './progress-list';
import { RankingList } from './ranking-list';
import { AlertList } from './alert-list';
import { RankingTable } from './ranking-table';
import { RingChart } from './ring-chart';
import { VenezuelaMap } from './venezuela-map';
import { WaterfallChart } from './waterfall-chart';

const DAYS = ['8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const SERIES = [
  { name: 'Registrados', data: [10, 12, 14, 13, 15, 16, 9] },
  { name: 'Llegados', data: [8, 11, 12, 12, 14, 15, 8] },
];

/**
 * Parts each component draws in `parts.spec` (same cases in both renderers): a part that disappears
 * or changes its name fails the test. Interaction-only parts (tooltips, the custom calendars of the
 * period picker, its error) are listed in `KC_PARTS` only.
 */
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
    'column-group',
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
  'kpi-card': ['caption', 'empty', 'label', 'meta', 'trend', 'value'],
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
};

/** Each component drawn with most of its features, with no data and loading. */
const GAUGE_BANDS = [
  { from: 0, to: 50, label: 'Bajo', tone: 'danger' as const },
  { from: 50, to: 80, label: 'Aceptable', tone: 'warning' as const },
  { from: 80, to: 100, label: 'Bueno', tone: 'success' as const },
];

const CASES: Record<Exclude<KcComponentName, 'state-map'>, ReactElement[]> = {
  'bar-chart': [
    <BarChart
      categories={DAYS}
      series={SERIES}
      showValues
      showTable
      referenceLines={[{ value: 12, label: 'Meta' }]}
      markers={[{ name: 'p90', data: [12, 13, 15, 14, 16, 17, 10] }]}
    />,
    <BarChart categories={[]} series={[]} />,
    <BarChart categories={DAYS} series={SERIES} loading />,
  ],
  'line-chart': [
    <LineChart
      categories={DAYS}
      series={SERIES}
      area
      showEndValues
      showTable
      referenceLines={[{ value: 12, label: 'Meta' }]}
    />,
    <LineChart categories={[]} series={[]} />,
    <LineChart categories={DAYS} series={SERIES} loading />,
  ],
  'waterfall-chart': [
    <WaterfallChart
      categories={['Inicio', 'Altas', 'Bajas', 'Fin']}
      data={[10, 5, null, 12]}
      totalIndexes={[3]}
      showTable
    />,
    <WaterfallChart categories={[]} data={[]} />,
    <WaterfallChart categories={['A']} data={[1]} loading />,
  ],
  heatmap: [
    <Heatmap
      key="a"
      rows={['a', 'b']}
      columns={['x', 'y']}
      data={[
        [0, 1],
        [1, 0],
      ]}
      categories={[
        { value: 0, label: 'Ok' },
        { value: 1, label: 'Mal' },
      ]}
      rowGroups={[{ label: 'G', rows: 2 }]}
      columnGroups={[{ label: 'H', columns: 2 }]}
      rowSubtitles={['n = 1', 'n = 2']}
      rowTotals
      columnTotals
      showTable
    />,
    <Heatmap key="b" rows={[]} columns={[]} data={[]} />,
    <Heatmap key="c" rows={['a']} columns={['x']} data={[[1]]} loading />,
  ],
  'scatter-chart': [
    <ScatterChart
      key="a"
      series={[
        {
          name: 'A',
          points: [
            { x: 1, y: 10, size: 5 },
            { x: 2, y: 0, size: 2 },
          ],
        },
        { name: 'B', points: [{ x: 1, y: 100, size: 50 }] },
      ]}
      yScale="log"
      showMedian
      showSizeLegend
      showTable
      referenceLines={[{ value: 50, label: 'Plazo' }]}
    />,
    <ScatterChart key="b" series={[]} />,
    <ScatterChart key="c" series={[{ name: 'A', points: [{ x: 1, y: 1 }] }]} loading />,
  ],
  'funnel-chart': [
    <FunnelChart
      steps={[
        { label: 'Recibidas', value: 100 },
        { label: 'Revisadas', value: null },
        { label: 'Firmadas', value: 40, sublabel: 'en la Sala' },
      ]}
      showTable
    />,
    <FunnelChart steps={[]} />,
    <FunnelChart steps={[{ label: 'A', value: 1 }]} loading />,
  ],
  'ring-chart': [
    <RingChart
      items={[
        { name: 'Zulia', value: 0.7 },
        { name: 'Lara', value: 0.4 },
      ]}
      centerLabel="Avance"
      centerValue="55%"
      centerTrend={0.05}
    />,
    <RingChart items={[]} />,
    <RingChart items={[{ name: 'A', value: 1 }]} loading />,
  ],
  'gauge-chart': [
    <GaugeChart
      value={72.5}
      bands={GAUGE_BANDS}
      target={{ value: 80 }}
      caption="del mes"
      label="Precisión"
      showTable
    />,
    <GaugeChart value={50} loading />,
  ],
  'kpi-card': [
    <KpiCard label="Actas" value={1200} subtext="del mes" trend={0.08} />,
    <KpiCard label="Actas" value={1200} loading />,
    <KpiCard label="Actas" value={0} emptyText="Sin actas" />,
  ],
  'progress-list': [
    <ProgressList
      items={[{ label: 'Jornada A', value: 20, max: 50, target: 38, projected: 30 }]}
    />,
    <ProgressList items={[]} />,
    <ProgressList items={[{ label: 'A', value: 1 }]} loading />,
  ],
  'ranking-list': [
    <RankingList items={[{ label: 'Jornada A', value: 20, target: 38, sublabel: 'Zulia' }]} />,
    <RankingList items={[]} />,
    <RankingList items={[{ label: 'A', value: 1 }]} loading />,
  ],
  'alert-list': [
    <AlertList
      items={[
        { id: 'a', severity: 'critical', title: 'A', why: 'por', who: 'quien', count: 2 },
        { id: 'b', severity: 'notice', title: 'B' },
      ]}
      limit={1}
      csv
    />,
    <AlertList items={[]} />,
    <AlertList items={[{ id: 'a', severity: 'notice', title: 'A' }]} loading />,
  ],
  'ranking-table': [
    <RankingTable
      columns={[{ key: 'n', header: 'Trámites', bar: true }]}
      rows={[{ label: 'Zulia', values: { n: 3 } }]}
    />,
    <RankingTable columns={[{ key: 'n', header: 'Trámites' }]} rows={[]} />,
    <RankingTable columns={[{ key: 'n', header: 'Trámites' }]} rows={[]} loading />,
  ],
  'month-calendar': [
    <MonthCalendar
      year={2026}
      month={12}
      events={[{ date: '2026-12-08', kind: 'jornada', count: 2 }]}
      kinds={[{ kind: 'jornada', name: 'Jornadas' }]}
      footer="Cumplimiento: 89 %"
    />,
    <MonthCalendar year={2026} month={12} loading />,
  ],
  'period-picker': [
    <PeriodPicker value={{ from: '2026-10-12', to: '2026-10-18' }} today="2026-11-18" />,
  ],
  'venezuela-map': [
    <VenezuelaMap
      data={[{ id: 'VE-V', value: 5 }]}
      markers={[{ id: 'm1', lat: 10.5, lng: -66.9, label: 'Sede' }]}
    />,
    <VenezuelaMap data={[]} loading />,
  ],
  timetable: [
    <Timetable
      events={[
        {
          id: 1,
          day: 0,
          start: '08:00',
          end: '10:00',
          title: 'Matemática',
          subtitle: 'A-1',
          group: 'A',
        },
        { id: 2, day: 0, start: '09:00', end: '11:00', title: 'Física', group: 'B' },
      ]}
      nowLine
      now="09:15"
      density="comfortable"
      csv
      showTable
    />,
    <Timetable
      events={[{ id: 1, day: 1, start: '08:00', end: '10:00', title: 'Matemática' }]}
      density="compact"
      day={1}
    />,
    <Timetable events={[]} />,
    <Timetable events={[]} loading />,
  ],
  'pensum-grid': [
    <PensumGrid
      key="a"
      semesters={['1', '2']}
      subjects={[
        { code: 'A', name: 'Álgebra', semester: 0, credits: 4, status: 'approved', grade: 15 },
        {
          code: 'B',
          name: 'Cálculo',
          semester: 1,
          credits: 4,
          status: 'pending',
          prerequisites: ['A'],
        },
      ]}
      currentSemester={1}
      csv
    />,
    <PensumGrid key="b" subjects={[]} />,
    <PensumGrid key="c" subjects={[]} loading />,
  ],
  'data-table': [
    <DataTable
      columns={[
        { key: 'name', header: 'Oficina' },
        { key: 'state', header: 'Estado', type: 'badge', badgeColors: { Activa: 'success' } },
        { key: 'n', header: 'Cantidad', type: 'number', total: true, bar: true },
        { key: 'n', header: 'Avance', type: 'progress', progress: { max: 12 } },
      ]}
      rows={Array.from({ length: 12 }, (_, i) => ({
        id: i,
        name: `Oficina ${i + 1}`,
        state: 'Activa',
        n: i,
      }))}
      pageSize={5}
      exportFileName="x"
      searchable
      highlightMatches
      search="ofi"
      stickyColumns={1}
      caption="Oficinas"
    />,
    <DataTable columns={[{ key: 'name', header: 'Oficina' }]} rows={[]} />,
    <DataTable
      columns={[{ key: 'name', header: 'Oficina' }]}
      rows={[{ id: 1, name: 'A' }]}
      search="zzz"
    />,
    <DataTable columns={[{ key: 'name', header: 'Oficina' }]} rows={[]} loading />,
  ],
};

function partsOf(elements: ReactElement[]): string[] {
  const found = new Set<string>();
  for (const element of elements) {
    const { container, unmount } = render(element);
    container
      .querySelectorAll('[data-kc-part]')
      .forEach((el) => kcParts(el.getAttribute('data-kc-part')).forEach((p) => found.add(p)));
    unmount();
  }
  return [...found].sort();
}

describe('stable data-kc-part names (R13.2)', () => {
  for (const [name, elements] of Object.entries(CASES) as [
    Exclude<KcComponentName, 'state-map'>,
    ReactElement[],
  ][]) {
    it(`${name}: every part is documented in KC_PARTS and none disappeared`, () => {
      const found = partsOf(elements);
      const documented = new Set<string>(KC_PARTS[name]);
      expect(found.filter((p) => !documented.has(p))).toEqual([]);
      expect(found).toEqual(PARTS_EXPECTED[name]);
    });
  }
});
