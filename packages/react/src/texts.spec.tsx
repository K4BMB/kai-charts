import { fireEvent, render } from '@testing-library/react';
import { KC_TEXTS, type KcTexts } from 'kai-charts-core';
import type { ReactNode } from 'react';
import { BarChart } from './bar-chart';
import { KaiChartsProvider } from './config';
import { DataTable } from './data-table';
import { FunnelChart } from './funnel-chart';
import { LineChart } from './line-chart';
import { MonthCalendar } from './month-calendar';
import { PeriodPicker } from './period-picker';
import { ProgressList } from './progress-list';
import { RankingList } from './ranking-list';
import { RankingTable } from './ranking-table';
import { StateMap } from './state-map';
import { VenezuelaMap } from './venezuela-map';
import { WaterfallChart } from './waterfall-chart';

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

const DAYS = ['8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const SERIES = [{ name: 'Registrados', data: [10, 12, 14, 13, 15, 16, 9] }];
const COLUMNS = [
  { key: 'name', header: 'Oficina' },
  { key: 'n', header: 'Cantidad', type: 'number' as const, total: true },
];
const ROWS = Array.from({ length: 12 }, (_, i) => ({ id: i, name: `Oficina ${i + 1}`, n: i }));

function everything(): ReactNode {
  return (
    <>
      <BarChart categories={DAYS} series={SERIES} partialFrom={6} showTable />
      <BarChart categories={[]} series={[]} />
      <BarChart categories={DAYS} series={SERIES} loading />
      <LineChart categories={DAYS} series={SERIES} partialFrom={6} showTable />
      <FunnelChart
        steps={[
          { label: 'Recibidas', value: 100 },
          { label: 'Revisadas', value: null },
          { label: 'Firmadas', value: 40, sublabel: 'en la Sala' },
        ]}
        showTable
      />
      <WaterfallChart
        categories={['Inicio', 'Altas', 'Bajas', 'Fin']}
        data={[10, 5, null, 12]}
        totalIndexes={[3]}
        showTable
      />
      <DataTable columns={COLUMNS} rows={ROWS} pageSize={5} exportFileName="x" />
      <MonthCalendar year={2026} month={12} />
      <PeriodPicker value={{ from: '2026-10-12', to: '2026-10-18' }} today="2026-11-18" />
      <ProgressList
        items={[{ label: 'Jornada A', value: 20, max: 50, target: 38, projected: 30 }]}
      />
      <RankingList items={[{ label: 'Jornada A', value: 20, target: 38 }]} />
      <RankingTable
        columns={[{ key: 'n', header: 'Trámites' }]}
        rows={[{ label: 'Zulia', values: { n: 3 } }]}
      />
      <VenezuelaMap data={[{ id: 'VE-V', value: 5 }]} showTable />
      <StateMap state="Narnia" />
    </>
  );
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
  it('criterion 1: with every text replaced, no Spanish default is left in the DOM', () => {
    const { container } = render(
      <KaiChartsProvider config={{ texts: MARKED }}>{everything()}</KaiChartsProvider>,
    );
    // Custom mode shows the «from» and «to» calendars.
    const chips = container.querySelectorAll<HTMLButtonElement>('.kc-period__chip');
    fireEvent.click(chips[chips.length - 1]);
    const text = strings(container);
    const left = DEFAULTS.filter((re) => re.test(text)).map(String);
    expect(left).toEqual([]);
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

  it('criterion 2: a partial dictionary changes only those keys', () => {
    const { container } = render(
      <KaiChartsProvider config={{ texts: { exportLabel: 'Export CSV' } }}>
        <DataTable columns={COLUMNS} rows={ROWS} pageSize={5} exportFileName="x" />
      </KaiChartsProvider>,
    );
    expect(container.querySelector('.kc-data-table__export')!.textContent).toBe('Export CSV');
    expect(container.querySelector('.kc-data-table__page-info')!.textContent).toBe('1–5 de 12');
    expect(container.querySelector('.kc-data-table__pager')!.getAttribute('aria-label')).toBe(
      'Paginación',
    );
  });

  it('the component input still wins and providers nest', () => {
    const { container } = render(
      <KaiChartsProvider config={{ texts: { exportLabel: 'Export CSV', emptyText: 'No data' } }}>
        <KaiChartsProvider config={{ texts: { exportLabel: 'Download' } }}>
          <DataTable columns={COLUMNS} rows={[]} exportFileName="x" />
          <DataTable columns={COLUMNS} rows={ROWS} exportFileName="x" exportLabel="Mine" />
        </KaiChartsProvider>
      </KaiChartsProvider>,
    );
    const buttons = container.querySelectorAll('.kc-data-table__export');
    expect(buttons[0].textContent).toBe('Download');
    expect(buttons[1].textContent).toBe('Mine');
    expect(container.querySelector('.kc-data-table__empty')!.textContent).toBe('No data');
  });
});
