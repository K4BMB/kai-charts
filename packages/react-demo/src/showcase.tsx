import { SoftThemeSample, ThemeSample } from './theme-sample';
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  type VisibleRange,
  AlertList,
  BarChart,
  DataTable,
  FunnelChart,
  KaiChartsProvider,
  GaugeChart,
  Heatmap,
  KpiCard,
  LineChart,
  MonthCalendar,
  PeriodPicker,
  ProgressList,
  RankingList,
  RankingTable,
  RingChart,
  ScatterChart,
  STATE_MAPS,
  CohortMatrix,
  PensumGrid,
  Timetable,
  StateMap,
  VenezuelaMap,
  WaterfallChart,
  loadStateMap,
  type AlertSelectEvent,
  type AlertSort,
  type CalendarDayView,
  type ChartPointEvent,
  type DataTableRow,
  type FunnelStep,
  type PeriodPreset,
  type MapDatum,
  type MapRegionClickEvent,
  type MonthChangeEvent,
  type PeriodChange,
  type PeriodShortcut,
  type PeriodValue,
  type ProgressItem,
  type RankingItem,
  type RegionMapGeometry,
  type RingItem,
  type ScatterPointEvent,
  type SortChangeEvent,
  type PensumSubjectClickEvent,
  type TimetableEventClickEvent,
  type TableRow,
  type WaterfallStepEvent,
  type GaugeBand,
  type HeatmapCellEvent,
  type TooltipRowsFn,
} from 'kai-charts-react';
import { KpiIcon } from './kpi-icon';
import {
  APPROVAL_BY_PERIOD,
  CAREERS_ENROLLED,
  COHORT_AVERAGE,
  COHORT_GRADES,
  RISK_SCATTER,
  COHORT_STATUS_SCATTER,
  COHORT_STATUS_SHAPES,
  PENSUM_SEMESTERS,
  RETENTION_COHORTS,
  RETENTION_PERIODS,
  PENSUM_SUBJECTS,
  WEEK_SCHEDULE,
  WEEK_SCHEDULE_DAYS,
  TERM_FUNNEL,
  TIMETABLE,
  TODAY_ALERTS,
  NINETY_DAYS,
  NINETY_DAYS_LINE,
  AGE_RANGE,
  CALENDAR_EVENTS,
  CALENDAR_KINDS,
  CITIZENS_BY_STATE,
  ARRIVAL_SEQUENCE,
  CUMULATIVE_DAYS,
  CUMULATIVE_GOAL,
  CUMULATIVE_SERIES,
  KPI_SPARK,
  KPI_TARGET,
  MAP_SCALE_STEPS,
  WEEK_NOTES,
  DEMO_TODAY,
  DENSITY,
  KPIS,
  LINE_SAMPLE,
  DISTANCE_BAND,
  DISTANCE_CHECK,
  GOAL_LINES,
  MINUTES_BY_STEP,
  MINUTES_P90,
  BALANCE_DATA,
  BALANCE_STEPS,
  BALANCE_TOTALS,
  CATALOG_STATES,
  DICTIONARY_COLUMNS,
  DICTIONARY_ROWS,
  END_VALUES,
  OFFICE_COLUMNS,
  OFFICE_ROWS,
  OFFICE_SEARCH_COLUMNS,
  EN_OFFICE_COLUMNS,
  EN_TEXTS,
  JOURNEY_PERFORMANCE,
  JOURNEY_PROGRESS,
  TODAY_PARTIAL,
  TODAY_PARTIAL_FROM,
  TODAY_PARTIAL_LABEL,
  RECORDS_90_DAYS,
  RECORDS_PER_PERSON,
  MONTHLY_VARIATION,
  NO_DATA,
  PROCESS_STEPS,
  RECORDS_BY_MONTH,
  PROCEDURES_BY_DAY,
  PROCEDURES_BY_TYPE,
  PROCEDURES_BY_TYPE_PHASE_1,
  RANKING_TABLE_COLUMNS,
  RANKING_TABLE_ROWS,
  REPORT_COLUMNS,
  REPORT_PERIOD_START,
  RINGS,
  SYNC_STATE,
  WATERFALL_STEPS,
  reportFor,
  GAUGE_BANDS,
  GAUGE_TARGET,
  SCATTER_SERIES,
  HOURS_FORMAT,
  CUSTOM_TABLE_COLUMNS,
  CUSTOM_TABLE_ROWS,
  RECORDS_BY_REQUEST,
  HEATMAP_HOURS,
  HEATMAP_RETURNS,
  HEATMAP_STATUS,
  RETURN_PERCENT,
  CREATED_2W,
  JORNADA_SHORTCUT,
  MINUTES_FORMAT,
  TIME_MINUTES,
  TIME_STEPS,
  WEEKDAY_DATES,
  WEEKDAYS_2W,
  kmByPeriod,
  STACKED_KPIS,
} from './sample-data';
import { SHOWCASE_PAGES, type ShowcasePageId } from './showcase-pages';
import './showcase.css';

/** «Hoy, ayer y un atajo propio» (page `fechas`): the period card starts on the demo's today. */
const DATES_PERIOD_START: PeriodValue = { from: DEMO_TODAY, to: DEMO_TODAY };
const DATES_PRESETS: PeriodPreset[] = ['today', 'yesterday', 'last7', 'month', 'custom'];
const DATES_SHORTCUTS: PeriodShortcut[] = [JORNADA_SHORTCUT];
/** First day of the demo trips: the picker never leaves the data. */
const DATES_MIN = '2026-10-01';
const TIME_TOTALS = [12];
const DATES_KM = new Intl.NumberFormat('es-VE');
/** The «Fecha» row comes from the point's position: the two «lun» are told apart. */
const WEEKDAY_DATE_ROW: TooltipRowsFn = ({ rows, index }) => [
  ...rows,
  { name: 'Fecha', value: WEEKDAY_DATES[index ?? 0] },
];

export interface ShowcaseProps {
  /** Page of the Vitrina on screen (`#/vitrina/<page>`). */
  page: ShowcasePageId;
  loading: boolean;
  empty: boolean;
  showTable: boolean;
}

/** Last event received from any chart or list, normalised for the status line. */
interface LastEvent {
  label: string;
  source: string;
  value: number | string;
}

const PERCENT: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 0 };
const ARRIVAL_INTERVAL_MS = 400;
/** Delay before the simulation starts by itself after the page shows up, in ms. */
const ARRIVAL_DELAY_MS = 800;
/** Month shown by the calendar at start; `selected`/`today` fall inside it. */
const CALENDAR_START: MonthChangeEvent = { year: 2026, month: 10 };
const CALENDAR_DAY = '2026-10-09';
/** Initial sort of the ranking table (the host owns it and updates it on `onSortChange`). */
const TABLE_SORT: SortChangeEvent = { key: 'procedures', direction: 'desc' };

/** Adds the next state of the arrival sequence; returns the same array when complete. */
const OFFICE_BARS = {
  categories: OFFICE_ROWS.map((r) =>
    String(r.oficina).replace(/^(Unidad de |Oficina |Registro Civil )/, ''),
  ),
  series: [{ name: 'Recibidas', data: OFFICE_ROWS.map((r) => Number(r.recibidas)) }],
};

function nextArrival(current: MapDatum[]): MapDatum[] {
  const next = ARRIVAL_SEQUENCE[current.length];
  return next ? [...current, next] : current;
}

/** Deterministic value of the i-th municipality of the state map (below the national Top 5). */
const municipalityValue = (i: number) => 300 + ((i * 157) % 2500);

/**
 * State map card: the chosen state's geometry (one lazy chunk, cached by the core) and a
 * municipality arrival that starts by itself once the geometry is there. Changing the state
 * empties the map and restarts the arrival; stale chunk responses are ignored.
 */
function useStateArrival(stateId: string) {
  const [geometry, setGeometry] = useState<RegionMapGeometry | null>(null);
  const [data, setData] = useState<MapDatum[]>([]);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    let stale = false;
    setGeometry(null);
    setData([]);
    setSimulating(false);
    loadStateMap(stateId).then((result) => {
      if (stale) return;
      setGeometry(result);
    });
    return () => {
      stale = true;
    };
  }, [stateId]);
  // Auto-start shortly after the geometry arrives.
  useEffect(() => {
    if (!geometry) return undefined;
    const timer = setTimeout(() => setSimulating(true), ARRIVAL_DELAY_MS);
    return () => clearTimeout(timer);
  }, [geometry]);
  useEffect(() => {
    if (!simulating || !geometry) return undefined;
    const regions = geometry.regions;
    const timer = setInterval(
      () =>
        setData((current) => {
          const region = regions[current.length];
          return region
            ? [...current, { id: region.id, value: municipalityValue(current.length) }]
            : current;
        }),
      ARRIVAL_INTERVAL_MS,
    );
    return () => clearInterval(timer);
  }, [simulating, geometry]);
  const complete = geometry !== null && data.length >= geometry.regions.length;
  useEffect(() => {
    if (complete) setSimulating(false);
  }, [complete]);

  const start = () => {
    setData([]);
    setSimulating(true);
  };
  const reset = () => {
    setSimulating(false);
    setData([]);
  };
  return { geometry, data, simulating, start, reset };
}

/** The reference blocks of the Angular demo (indicadores, mapa, barras y líneas, listas y anillos, reportes). */
/** Minutes with one decimal (median work time per step). */
const MINUTES: Intl.NumberFormatOptions = { maximumFractionDigits: 1 };

/** Minutes with one decimal (median and p90 of the work time per step). */
const MINUTES_NUMBER = new Intl.NumberFormat('es-VE', { maximumFractionDigits: 1 });
const minutesFormat = (value: number) => `${MINUTES_NUMBER.format(value)} min`;
/** One decimal for procedures per service point and day (38,4). */
const ONE_DECIMAL: Intl.NumberFormatOptions = { maximumFractionDigits: 1 };

/** Report: rolling presets, a compact axis for the waterfall and «Bs» for bolívares. */
const REPORT_PRESETS: PeriodPreset[] = [
  'week',
  'fortnight',
  'month',
  'last30',
  'last90',
  'quarter',
  'year',
  'custom',
];
const COMPACT_USD: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
};
const CURRENCY_LABELS: Record<string, string> = { VES: 'Bs' };
/** Hours with one decimal (scatter chart). */
const HOURS = new Intl.NumberFormat('es-VE', HOURS_FORMAT);
const PERCENT_FORMAT = new Intl.NumberFormat('es-VE', PERCENT);
/** Records of the week, per series and overall («Parte del total», «Masivo · 99 %»). */
const SERIES_TOTALS = RECORDS_BY_REQUEST.series.map((s) =>
  s.data.reduce<number>((sum, v) => sum + (v ?? 0), 0),
);
const WEEK_TOTAL = SERIES_TOTALS.reduce<number>((sum, v) => sum + v, 0);
const seriesShare = new Map<string, string>(
  RECORDS_BY_REQUEST.series.map((s, i) => [
    s.name,
    WEEK_TOTAL ? PERCENT_FORMAT.format((SERIES_TOTALS[i] ?? 0) / WEEK_TOTAL) : '—',
  ]),
);

export function Showcase({ page, loading, empty, showTable }: ShowcaseProps) {
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);
  // C18: the office chosen in the table; the bar chart dims the others.
  const [selectedOffice, setSelectedOffice] = useState<string | null>(null);
  // C20: range in view of the scrollable 90-day chart.
  const [ninetyRange, setNinetyRange] = useState<VisibleRange | null>(null);
  const selectedOfficeIndex = useMemo(() => {
    const i = OFFICE_ROWS.findIndex((r) => r.id === selectedOffice);
    return i >= 0 ? i : null;
  }, [selectedOffice]);
  /** Trips outside the band, from `onOutsideChange`. */
  const [outsideTrips, setOutsideTrips] = useState<string[]>([]);
  /** What the last click on the catalog map returned in `datum`. */
  const [catalogClick, setCatalogClick] = useState('ninguno');
  // The map starts EMPTY (all grey) and fills in state by state while the simulation runs.
  const [mapData, setMapData] = useState<MapDatum[]>([]);
  const [simulating, setSimulating] = useState(false);
  // Controlled calendar month and table sort: the components only ask, the host decides.
  const [calendarMonth, setCalendarMonth] = useState<MonthChangeEvent>(CALENDAR_START);
  const [tableSort, setTableSort] = useState<SortChangeEvent>(TABLE_SORT);
  const [alertSort, setAlertSort] = useState<AlertSort>('none');
  /** Day of the compact timetable in the phone frame (starts on the triple overlap). */
  const [compactDay, setCompactDay] = useState(2);
  const [pensumPath, setPensumPath] = useState<string | null>(null);
  /** Last cell clicked on the retention triangle: «Cohorte 2020-1 · P3 · 71 %». */
  const [retentionCell, setRetentionCell] = useState<string | null>(null);
  // State map card: the picked state (also set by clicking the national map: drill-down).
  const [stateId, setStateId] = useState('VE-V');
  const stateMap = useStateArrival(stateId);
  // Report card: the period filters the trips; the waterfall bridges the period's result.
  const [reportPeriod, setReportPeriod] = useState<PeriodValue>(REPORT_PERIOD_START);
  const report = useMemo(() => reportFor(reportPeriod), [reportPeriod]);
  // «Hoy, ayer y un atajo propio»: the picker's value is written back and filters the demo trips.
  const [datesPeriod, setDatesPeriod] = useState<PeriodValue>(DATES_PERIOD_START);
  const datesPreview = useMemo(() => kmByPeriod(datesPeriod), [datesPeriod]);

  // The simulation starts by itself shortly after the page shows up: that behaviour is what the
  // map exists for, so the visitor sees it without clicking anything.
  useEffect(() => {
    const timer = setTimeout(() => setSimulating(true), ARRIVAL_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  // Data arrival: one more state every 400 ms, in ARRIVAL_SEQUENCE order, until all 25 have a value.
  useEffect(() => {
    if (!simulating) return undefined;
    const timer = setInterval(() => setMapData(nextArrival), ARRIVAL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [simulating]);
  const mapComplete = mapData.length >= ARRIVAL_SEQUENCE.length;
  useEffect(() => {
    if (mapComplete) setSimulating(false);
  }, [mapComplete]);

  /** Replays the arrival from an empty map. */
  const startSimulation = () => {
    setMapData([]);
    setSimulating(true);
  };
  /** Stops the simulation and leaves the map grey again. */
  const resetMap = () => {
    setSimulating(false);
    setMapData([]);
  };

  const onBarClick = (e: ChartPointEvent) =>
    setLastEvent({ label: e.category, source: e.series, value: e.value });
  const onDensityClick = (item: ProgressItem) =>
    setLastEvent({ label: item.label, source: 'Densidad', value: item.value });
  const onCitizensClick = (item: RankingItem) =>
    setLastEvent({ label: item.label, source: 'Ciudadanos', value: item.value });
  const onRegionClick = (e: MapRegionClickEvent) => {
    setLastEvent({ label: e.name, source: 'Mapa', value: e.value ?? '—' });
    setStateId(e.id);
  };
  const onMunicipalityClick = (e: MapRegionClickEvent) =>
    setLastEvent({
      label: e.code ? `${e.name} (${e.code})` : e.name,
      source: 'Municipio',
      value: e.value ?? '—',
    });
  const onRingClick = (item: RingItem) =>
    setLastEvent({ label: item.name, source: 'Anillos', value: item.value });
  const onGaugeClick = (value: number | null, band: GaugeBand | null) =>
    setLastEvent({ label: band?.label ?? '—', source: 'Medidor', value: value ?? 'sin dato' });
  const onUnitClick = (row: TableRow) =>
    setLastEvent({ label: row.label, source: 'Unidad móvil', value: row.values.procedures ?? '—' });
  const onAlertSelect = ({ datum }: AlertSelectEvent) =>
    setLastEvent({ label: datum.title, source: 'Alerta', value: datum.count ?? 'sin dato' });
  const onDayClick = (day: CalendarDayView) =>
    setLastEvent({ label: day.iso, source: 'Día', value: day.events.length });
  const onPeriodChange = ({ from, to }: PeriodChange) => setReportPeriod({ from, to });
  const onDatesChange = ({ from, to }: PeriodChange) => setDatesPeriod({ from, to });
  const onTripClick = (row: DataTableRow) =>
    setLastEvent({ label: String(row['route']), source: 'Viaje', value: String(row['id']) });
  /** `onRegionClick` brings the consumer's own object (`datum`), catalog id included. */
  const onCatalogClick = (e: MapRegionClickEvent) => {
    setCatalogClick(
      e.datum
        ? `datum.id = «${e.datum.id}» · ${e.datum.value}`
        : `${e.name}, sin dato (datum = undefined)`,
    );
    setLastEvent({ label: e.name, source: 'Catálogo', value: e.value ?? '—' });
  };
  const onOutsideChange = (indexes: number[]) =>
    setOutsideTrips(indexes.map((i) => DISTANCE_CHECK.categories[i]));
  const onFunnelClick = (step: FunnelStep) =>
    setLastEvent({ label: step.label, source: 'Etapas', value: step.value ?? 'sin dato' });
  const onStepClick = (step: WaterfallStepEvent) =>
    setLastEvent({ label: step.category, source: 'Resultado', value: step.value ?? 'sin dato' });
  const onTimeStepClick = (step: WaterfallStepEvent) =>
    setLastEvent({ label: step.category, source: 'Minutos', value: step.value ?? 'sin dato' });
  const onScatterClick = (e: ScatterPointEvent) =>
    setLastEvent({
      label: `${e.series.name} · día ${String(e.point.x)}`,
      source: 'Dispersión',
      value: `${HOURS.format(e.point.y)} h`,
    });
  const onCohortClick = (e: ScatterPointEvent) =>
    setLastEvent({
      label: `${e.series.name} · ${e.point.label ?? ''}`,
      source: 'Dispersión §5',
      value: e.point.shapeKey ?? 'regular',
    });
  const onSubjectClick = ({ datum }: PensumSubjectClickEvent) =>
    setLastEvent({ label: datum.name, source: 'Pensum', value: datum.code });
  const onRetentionClick = (e: HeatmapCellEvent) => {
    const percent = e.value === null ? 'sin dato' : `${Math.round(e.value)} %`;
    setRetentionCell(`Cohorte ${e.rowLabel} · ${e.colLabel} · ${percent}`);
    setLastEvent({
      label: `Cohorte ${e.rowLabel} · ${e.colLabel}`,
      source: 'Retención',
      value: percent,
    });
  };
  const onClassClick = (e: TimetableEventClickEvent) =>
    setLastEvent({
      label: e.datum.title,
      source: 'Horario',
      value: `${WEEK_SCHEDULE_DAYS[e.datum.day]} ${e.datum.start}–${e.datum.end}`,
    });
  /** «Personalizada»: the row, the button inside the cell and the app's toolbar button. */
  const onOfficeRow = (row: DataTableRow) =>
    setLastEvent({ label: String(row['office']), source: 'Fila', value: 'onRowClick' });
  const onOfficeDetail = (row: DataTableRow) =>
    setLastEvent({
      label: String(row['office']),
      source: 'Ver detalle',
      value: 'botón de la celda',
    });
  const onHeatmapClick = (e: HeatmapCellEvent) =>
    setLastEvent({
      label: `${e.rowLabel} · ${e.colLabel}`,
      source: 'Matriz',
      value: e.category ? e.category.label : (e.value ?? 'sin dato'),
    });
  const onExcelClick = () =>
    setLastEvent({ label: 'Descargar Excel', source: 'toolbar', value: 'botón de la app' });
  /** Share of a day (tooltip) and of a series (legend) over all the procedures of the week. */
  const dayShare = (day: string) => {
    const i = RECORDS_BY_REQUEST.categories.indexOf(day);
    const own = RECORDS_BY_REQUEST.series.reduce<number>((sum, s) => sum + (s.data[i] ?? 0), 0);
    return WEEK_TOTAL ? PERCENT_FORMAT.format(own / WEEK_TOTAL) : '—';
  };
  /** Period of the English block (`KcTexts` card). */
  const [enPeriod, setEnPeriod] = useState<PeriodValue>({ from: '2026-11-16', to: '2026-11-22' });
  /** What the app received from the export button (`exportMode="event"`). */
  const [exportSummary, setExportSummary] = useState('ninguna todavía');
  const common = { loading, showTable, onBarClick };

  // A new page starts at the top. The ref holds the page on screen, so the first render (and
  // StrictMode's second effect run) keeps the browser's own scroll position.
  const shownPage = useRef(page);
  useEffect(() => {
    if (shownPage.current === page) return;
    shownPage.current = page;
    window.scrollTo({ top: 0 });
  }, [page]);

  const pageIndex = Math.max(
    0,
    SHOWCASE_PAGES.findIndex((p) => p.id === page),
  );
  const currentPage = SHOWCASE_PAGES[pageIndex];
  const prevPage = pageIndex > 0 ? SHOWCASE_PAGES[pageIndex - 1] : undefined;
  const nextPage =
    pageIndex < SHOWCASE_PAGES.length - 1 ? SHOWCASE_PAGES[pageIndex + 1] : undefined;

  return (
    <>
      <nav className="pages" aria-label="Páginas de la vitrina">
        {SHOWCASE_PAGES.map((p) => (
          <a
            key={p.id}
            className={p.id === page ? 'pages__link pages__link--active' : 'pages__link'}
            href={`#/vitrina/${p.id}`}
            aria-current={p.id === page ? 'page' : undefined}
          >
            {p.title} <span className="pages__count">{p.cards.length}</span>
          </a>
        ))}
      </nav>

      <main>
        <section className="block">
          <h2 className="block__title">{currentPage.title}</h2>
          <p className="block__lead">
            Componentes:{' '}
            {currentPage.components.map((name, i) => (
              <Fragment key={name}>
                {i > 0 && ' · '}
                <code>{name}</code>
              </Fragment>
            ))}
          </p>

          {page === 'indicadores' && (
            <>
              <div className="kpi-grid">
                {KPIS.map((k) => (
                  <div className="card" key={k.label}>
                    <KpiCard
                      label={k.label}
                      value={empty ? '—' : k.value}
                      subtext={k.subtext}
                      trend={k.trend}
                      invertTrend={k.invertTrend}
                      valueFormat={k.valueFormat}
                      loading={loading}
                      icon={<KpiIcon name={k.icon} />}
                    />
                  </div>
                ))}
              </div>
              <div className="grid">
                <section className="card">
                  <h2>Indicador con tendencia y meta</h2>
                  <p className="hint">
                    <code>spark</code> dibuja los últimos siete días (el hueco es un día sin dato y
                    el último punto, parcial, va hueco); <code>target</code> pone la barra de avance
                    y «90% de la meta».
                  </p>
                  <div className="kpi-row">
                    <KpiCard
                      label="Trámites registrados"
                      value={empty ? '—' : 4672}
                      loading={loading}
                      spark={KPI_SPARK}
                      sparkPartialLast
                      target={KPI_TARGET}
                      trend={0.04}
                      subtext="al corte"
                      variant="card"
                    />
                    <KpiCard
                      label="Actas cerradas"
                      value={empty ? '—' : 108}
                      loading={loading}
                      spark={[70, 82, 90, 95, 101, 108]}
                      target={100}
                      trend={0.07}
                      subtext="meta superada"
                      variant="card"
                    />
                  </div>
                </section>
                <section className="card card--wide">
                  <h2>Indicadores apilados y centrados (C19)</h2>
                  <p className="hint">
                    <code>layout="stacked"</code>: ícono junto al título y, centrados, el número, la
                    minitendencia con área (<code>sparkArea</code>), la barra hasta el tope y las
                    notas en una línea. <code>reserveSlots</code> guarda el lugar de la línea y de
                    la barra para que las seis tarjetas queden parejas; <code>targetValue</code>{' '}
                    mueve la barra de «36 de 38». Abajo, lo mismo en tema oscuro.
                  </p>
                  {(['light', 'dark'] as const).map((theme) => (
                    <div
                      key={theme}
                      className={
                        theme === 'dark' ? 'stacked-kpis stacked-kpis--dark' : 'stacked-kpis'
                      }
                    >
                      {STACKED_KPIS.map((k) => (
                        <KpiCard
                          key={k.label}
                          layout="stacked"
                          variant="card"
                          sparkArea
                          reserveSlots
                          label={k.label}
                          value={empty ? '—' : k.value}
                          targetValue={k.targetValue}
                          target={k.target}
                          spark={k.spark}
                          sparkPartialLast={k.sparkPartialLast ?? false}
                          trend={k.trend}
                          subtext={k.subtext}
                          color={k.color}
                          loading={loading}
                          icon={<KpiIcon name={k.icon} />}
                        />
                      ))}
                    </div>
                  ))}
                </section>
                <section className="card">
                  <h2>Indicador compacto</h2>
                  <p className="hint">
                    <code>variant="compact"</code>: círculo de 46 px, etiqueta de 14 px, valor de 24
                    px y la nota en una línea con «…» (el texto completo queda en <code>title</code>
                    ).
                  </p>
                  <div className="compact-kpis">
                    {KPIS.slice(0, 3).map((k) => (
                      <KpiCard
                        key={k.label}
                        variant="compact"
                        label={k.label}
                        value={empty ? '—' : k.value}
                        subtext={k.subtext}
                        trend={k.trend}
                        valueFormat={k.valueFormat}
                        loading={loading}
                        icon={<KpiIcon name={k.icon} />}
                      />
                    ))}
                  </div>
                </section>
                <section className="card card--wide">
                  <h2>KPI plano, vacío y con enlace (R4·R10·R11)</h2>
                  <p className="hint">
                    Tres tarjetas dentro de la tarjeta de la app: <code>variant="plain"</code> no
                    dibuja marco propio (R4); <code>emptyText</code> escribe «Sin clases cerradas en
                    este período» donde iría el 0 %, con ícono, etiqueta y huecos reservados (R10);{' '}
                    <code>footer</code> recibe tu propio enlace bajo la minitendencia y{' '}
                    <code>reserveSlots</code> guarda esa línea en las que no lo tienen (R11).
                  </p>
                  <div className="kpi-row">
                    <KpiCard
                      variant="plain"
                      label="Estudiantes sin foto"
                      value={empty ? '—' : 128}
                      loading={loading}
                      spark={[160, 152, 147, 140, 133, 128]}
                      trend={-0.04}
                      invertTrend
                      subtext="esta semana"
                      reserveSlots
                      icon={<KpiIcon name="users" />}
                      footer={<a href="#/vitrina/indicadores">Ver detalle</a>}
                    />
                    <KpiCard
                      variant="plain"
                      label="Asistencia registrada"
                      value={0}
                      loading={loading}
                      emptyText={empty ? 'Sin datos' : 'Sin clases cerradas en este período'}
                      reserveSlots
                      icon={<KpiIcon name="calendar" />}
                    />
                    <KpiCard
                      variant="plain"
                      label="Secciones con conflicto"
                      value={empty ? '—' : 6}
                      loading={loading}
                      trend={-0.14}
                      invertTrend
                      subtext="frente a la semana pasada"
                      spark={[11, 9, 9, 8, 7, 6]}
                      reserveSlots
                      icon={<KpiIcon name="alert" />}
                      footer={<a href="#/vitrina/matriz">Ver horario</a>}
                    />
                  </div>
                </section>
              </div>
            </>
          )}

          {page === 'mapas' && (
            <>
              <section className="card">
                <h2>Ciudadanos atendidos por estado</h2>
                <p className="hint">
                  Coropleta que se va llenando a medida que llegan los datos: arranca en gris y cada
                  estado se pinta cuando recibe su valor (aquí llega uno cada 0,4 s; la opacidad
                  crece con el valor). Guayana Esequiba es un estado más. Punto = capital del estado
                  (nombre en el tooltip). Marcadores por lat/lng y resaltado de estados, en el
                  Playground.
                </p>
                <div className="map-actions">
                  <button
                    type="button"
                    onClick={startSimulation}
                    disabled={simulating || empty || loading}
                  >
                    Simular llegada de datos
                  </button>
                  <button type="button" className="secondary" onClick={resetMap}>
                    Reiniciar
                  </button>
                </div>
                <div className="map-layout">
                  <VenezuelaMap
                    data={empty ? [] : mapData}
                    loading={loading}
                    showTable={showTable}
                    valueHeader="Ciudadanos"
                    label="Ciudadanos atendidos por estado"
                    onRegionClick={onRegionClick}
                  />
                  <RankingList
                    items={empty ? [] : CITIZENS_BY_STATE}
                    limit={5}
                    loading={loading}
                    label="Top 5 de estados por ciudadanos atendidos"
                    onItemClick={onCitizensClick}
                  />
                </div>
              </section>
              <section className="card">
                <h2>Municipios por estado</h2>
                <p className="hint">
                  Mismo mapa un nivel más abajo: cada estado se llena por municipios. Punto =
                  capital del estado; la capital de cada municipio y la cantidad de municipios van
                  en el tooltip. Guayana Esequiba y Dependencias Federales no tienen división
                  municipal oficial, así que se dibujan como una sola región.
                </p>
                <div className="map-actions">
                  <label className="state-picker">
                    Estado
                    <select
                      value={stateId}
                      onChange={(event) => setStateId(event.target.value)}
                      aria-label="Estado"
                    >
                      {STATE_MAPS.map((state) => (
                        <option key={state.id} value={state.id}>
                          {state.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={stateMap.start}
                    disabled={stateMap.simulating || !stateMap.geometry || empty || loading}
                  >
                    Simular llegada de datos
                  </button>
                  <button type="button" className="secondary" onClick={stateMap.reset}>
                    Reiniciar
                  </button>
                </div>
                <div className="map-layout map-layout--single">
                  <StateMap
                    className="state-map"
                    state={stateId}
                    geometry={stateMap.geometry ?? undefined}
                    data={empty ? [] : stateMap.data}
                    loading={loading}
                    showTable={showTable}
                    valueHeader="Ciudadanos"
                    label="Ciudadanos atendidos por municipio"
                    onRegionClick={onMunicipalityClick}
                  />
                </div>
              </section>
              <div className="grid">
                <section className="card">
                  <h2>Clic con tu propio dato</h2>
                  <p className="hint">
                    Los estados llegan con los nombres de un catálogo («EDO. ZULIA»): el clic
                    devuelve ese mismo objeto en <code>datum</code> y la leyenda cuenta los estados
                    grises. Último clic: <strong>{catalogClick}</strong>.
                  </p>
                  <VenezuelaMap
                    data={empty ? [] : CATALOG_STATES}
                    loading={loading}
                    showTable={showTable}
                    label="Trámites por estado (catálogo)"
                    onRegionClick={onCatalogClick}
                  />
                </section>
                <section className="card">
                  <h2>Mapa con escala por tramos</h2>
                  <p className="hint">
                    Cinco azules reales en vez de una opacidad (<code>colorScale</code>), leyenda
                    por clases, bordes de 1,5 px y realce por contorno al pasar el ratón (
                    <code>hoverStyle</code>).
                  </p>
                  <VenezuelaMap
                    data={empty ? [] : ARRIVAL_SEQUENCE}
                    loading={loading}
                    colorScale={MAP_SCALE_STEPS}
                    borderWidth={1.5}
                    hoverStyle="outline"
                    tooltipTheme="light"
                    label="Ciudadanos atendidos por estado"
                  />
                </section>
              </div>
            </>
          )}

          {page === 'barras' && (
            <div className="grid">
              <section className="card">
                <h2>Trámites por tipo</h2>
                <p className="hint">
                  Horizontal, una serie, valores visibles. Las etiquetas largas caben mejor así.
                </p>
                <BarChart
                  {...common}
                  orientation="horizontal"
                  categories={PROCEDURES_BY_TYPE.categories}
                  series={empty ? NO_DATA : PROCEDURES_BY_TYPE.series}
                  showValues
                  height={320}
                  label="Trámites por tipo"
                  categoryHeader="Tipo de trámite"
                />
              </section>
              <section className="card">
                <h2>Trámites por día</h2>
                <p className="hint">
                  Vertical, dos series agrupadas. Clic en la leyenda para ocultar una serie.
                </p>
                <BarChart
                  {...common}
                  categories={PROCEDURES_BY_DAY.categories}
                  series={empty ? NO_DATA : PROCEDURES_BY_DAY.series}
                  label="Trámites por día de jornada"
                  categoryHeader="Día"
                />
              </section>
              <section className="card">
                <h2>Estado de sincronización</h2>
                <p className="hint">
                  Apilado horizontal con colores propios por serie y total al final. Solo el extremo
                  lejano al eje se redondea (<code>barRadius</code>): las uniones entre segmentos y
                  la base quedan rectas, así cada pila se lee como una sola barra. También
                  configurables: <code>barWidth</code>, <code>showValueAxis</code> y{' '}
                  <code>showCategoryAxis</code>.
                </p>
                <BarChart
                  {...common}
                  orientation="horizontal"
                  stacked
                  showValues
                  barRadius={6}
                  categories={SYNC_STATE.categories}
                  series={empty ? NO_DATA : SYNC_STATE.series}
                  height={220}
                  label="Estado de sincronización por entidad"
                  categoryHeader="Entidad"
                />
              </section>
              <section className="card">
                <h2>Rango de edad</h2>
                <p className="hint">
                  Vertical, una serie, sin leyenda (automático) y con valores sobre las barras.
                </p>
                <BarChart
                  {...common}
                  showValues
                  categories={AGE_RANGE.categories}
                  series={empty ? NO_DATA : AGE_RANGE.series}
                  label="Ciudadanos por rango de edad"
                  categoryHeader="Rango"
                />
              </section>
              <section className="card">
                <h2>Variación mensual</h2>
                <p className="hint">
                  Valores negativos (eje con cero intermedio), formato Intl porcentual y color por
                  signo (<code>colorBySign</code>): verde sube, rojo baja.
                </p>
                <BarChart
                  {...common}
                  showValues
                  colorBySign
                  valueFormat={PERCENT}
                  categories={MONTHLY_VARIATION.categories}
                  series={empty ? NO_DATA : MONTHLY_VARIATION.series}
                  height={240}
                  label="Variación mensual de trámites"
                  categoryHeader="Mes"
                />
              </section>
              <section className="card">
                <h2>Jornada sin trámites aún</h2>
                <p className="hint">
                  Todo en cero no es “sin datos”: se dibuja el eje real con el catálogo. Pasa{' '}
                  <code>emptyText</code> para el estado vacío.
                </p>
                <BarChart
                  loading={loading}
                  showTable={showTable}
                  orientation="horizontal"
                  categories={PROCEDURES_BY_TYPE_PHASE_1.categories}
                  series={empty ? NO_DATA : PROCEDURES_BY_TYPE_PHASE_1.series}
                  height={320}
                  label="Trámites por tipo (jornada sin actas)"
                  categoryHeader="Tipo de trámite"
                  emptyText="Aún no hay trámites registrados"
                />
              </section>
              <section className="card">
                <h2>Ejes en pantallas pequeñas</h2>
                <p className="hint">
                  Los mismos gráficos a 340 px, el ancho de un teléfono: los meses giran −35° y los
                  nombres largos se parten en dos líneas, en vez de cortarse con «…».
                </p>
                <div className="phone-frame">
                  <BarChart
                    loading={loading}
                    onBarClick={onBarClick}
                    categories={RECORDS_BY_MONTH.categories}
                    series={empty ? NO_DATA : RECORDS_BY_MONTH.series}
                    showLegend={false}
                    height={220}
                    label="Actas por mes"
                    categoryHeader="Mes"
                    showTable={showTable}
                  />
                  <BarChart
                    loading={loading}
                    onBarClick={onBarClick}
                    orientation="horizontal"
                    categories={MINUTES_BY_STEP.categories}
                    series={empty ? NO_DATA : MINUTES_BY_STEP.series}
                    showLegend={false}
                    valueFormat={MINUTES}
                    showValues
                    height={260}
                    label="Minutos por etapa (mediana)"
                    categoryHeader="Etapa"
                    showTable={showTable}
                  />
                </div>
              </section>
              <section className="card">
                <h2>Minutos por etapa: mediana y p90</h2>
                <p className="hint">
                  La barra llega a la mediana y el rombo marca el p90 (<code>markers</code>) en la
                  misma escala; la leyenda, el tooltip y la tabla incluyen el p90.
                </p>
                <BarChart
                  {...common}
                  orientation="horizontal"
                  categories={MINUTES_BY_STEP.categories}
                  series={empty ? NO_DATA : MINUTES_BY_STEP.series}
                  markers={MINUTES_P90}
                  valueFormat={minutesFormat}
                  height={300}
                  label="Minutos de trabajo por etapa"
                  categoryHeader="Etapa"
                />
              </section>
              <section className="card">
                <h2>Qué pasó ese día</h2>
                <p className="hint">
                  Banderas numeradas sobre la categoría (<code>annotations</code>): una por día,
                  compartida cuando coinciden dos notas; pasa el ratón o enfoca para leerlas y
                  <code>showAnnotationList</code> las imprime debajo.
                </p>
                <BarChart
                  categories={TODAY_PARTIAL.categories}
                  series={empty ? NO_DATA : TODAY_PARTIAL.series}
                  loading={loading}
                  partialFrom={TODAY_PARTIAL_FROM}
                  partialLabel={TODAY_PARTIAL_LABEL}
                  annotations={WEEK_NOTES}
                  showAnnotationList
                  stacked
                  height={240}
                  label="Trámites por día con notas"
                  showTable={showTable}
                  onAnnotationClick={({ item, index }) =>
                    setLastEvent({
                      label: item.label,
                      source: `Nota ${index + 1}`,
                      value: index,
                    })
                  }
                />
              </section>
              <section className="card">
                <h2>Columnas de 28 px con degradado</h2>
                <p className="hint">
                  El grosor va en píxeles (<code>barThicknessPx</code>) y no cambia con el ancho ni
                  con la cantidad de días. El degradado (<code>fill="gradient"</code>) va de claro
                  en la base a intenso en la punta, con un <code>linearGradient</code> propio por
                  gráfico.
                </p>
                <BarChart
                  {...common}
                  categories={TODAY_PARTIAL.categories}
                  series={empty ? NO_DATA : TODAY_PARTIAL.series}
                  barThicknessPx={28}
                  fill="gradient"
                  barRadius={6}
                  showGrid={false}
                  showValueAxis={false}
                  height={220}
                  label="Trámites por día, columnas de 28 px"
                  categoryHeader="Día"
                />
              </section>
              <section className="card">
                <h2>Leyenda arriba, con círculos</h2>
                <p className="hint">
                  <code>legendPosition="top"</code>, <code>legendAlign="start"</code> y
                  <code>legendMarker="circle"</code>. Los ejes van en 13 px con{' '}
                  <code>tickFontSize</code>, y el gráfico deja el espacio justo para esa letra.
                </p>
                <BarChart
                  {...common}
                  categories={PROCEDURES_BY_DAY.categories}
                  series={empty ? NO_DATA : PROCEDURES_BY_DAY.series}
                  legendPosition="top"
                  legendAlign="start"
                  legendMarker="circle"
                  tickFontSize={13}
                  label="Trámites por día de jornada, leyenda arriba"
                  categoryHeader="Día"
                />
              </section>
              <section className="card">
                <h2>Muchos días: desplazable (C20)</h2>
                <p className="hint">
                  90 días con <code>scrollable</code>: cada fecha conserva 40 px (
                  <code>minBandPx</code>), el eje de valores queda fijo y el resto se desplaza
                  arrastrando, con el dedo, con Mayús + rueda o con el teclado (← → RePág AvPág
                  Inicio Fin). Arranca en los últimos días (<code>scrollStart="end"</code>);{' '}
                  <code>scrollButtons</code> añade ‹ ›.
                </p>
                <p className="status">
                  A la vista:{' '}
                  <strong>
                    {ninetyRange
                      ? `${NINETY_DAYS.categories[ninetyRange.from]} – ${NINETY_DAYS.categories[ninetyRange.to]}`
                      : '—'}
                  </strong>
                </p>
                <BarChart
                  categories={NINETY_DAYS.categories}
                  series={empty ? NO_DATA : NINETY_DAYS.series}
                  stacked
                  scrollable
                  scrollButtons
                  height={260}
                  label="Trámites finalizados por día"
                  loading={loading}
                  showTable={showTable}
                  onVisibleRangeChange={setNinetyRange}
                />
              </section>
              <section className="card">
                <h2>Etiquetas largas en barras horizontales (R1)</h2>
                <p className="hint">
                  Dos carreras que empiezan igual quedaban cortadas al mismo texto. Arriba,{' '}
                  <code>categoryLabelLines={'{2}'}</code>: el nombre se parte en una palabra y el
                  completo queda en <code>title</code>; abajo,{' '}
                  <code>categoryLabelWidth={'{230}'}</code> ensancha la columna para que entren en
                  una línea.
                </p>
                <BarChart
                  {...common}
                  categories={CAREERS_ENROLLED.categories}
                  series={empty ? NO_DATA : CAREERS_ENROLLED.series}
                  orientation="horizontal"
                  categoryLabelLines={2}
                  showValues
                  showLegend={false}
                  height={240}
                  label="Inscritos por carrera (dos líneas)"
                  categoryHeader="Carrera"
                />
                <BarChart
                  {...common}
                  categories={CAREERS_ENROLLED.categories}
                  series={empty ? NO_DATA : CAREERS_ENROLLED.series}
                  orientation="horizontal"
                  categoryLabelWidth={230}
                  categoryLabelLines={1}
                  showValues
                  showLegend={false}
                  height={200}
                  label="Inscritos por carrera (columna ancha)"
                  categoryHeader="Carrera"
                />
              </section>
              <section className="card">
                <h2>Etiquetas cortas sin girar (R2)</h2>
                <p className="hint">
                  Diecisiete cohortes: con <code>labelRotation="auto"</code> giran; con{' '}
                  <code>labelRotation={'{0}'}</code> siguen derechas y se muestra una de cada N, y
                  con <code>{'{45}'}</code> giran a ese ángulo solo cuando no caben.
                </p>
                <BarChart
                  {...common}
                  categories={COHORT_AVERAGE.categories}
                  series={empty ? NO_DATA : COHORT_AVERAGE.series}
                  labelRotation={0}
                  showLegend={false}
                  height={200}
                  label="Promedio por cohorte (sin girar)"
                  categoryHeader="Cohorte"
                />
                <BarChart
                  {...common}
                  categories={COHORT_AVERAGE.categories}
                  series={empty ? NO_DATA : COHORT_AVERAGE.series}
                  labelRotation={45}
                  showLegend={false}
                  height={200}
                  label="Promedio por cohorte (45°)"
                  categoryHeader="Cohorte"
                />
              </section>
            </div>
          )}

          {page === 'lineas' && (
            <>
              <div className="grid">
                <section className="card">
                  <h2>Ciudadanos atendidos por jornada</h2>
                  <p className="hint">
                    Curva monótona (sin rebotes), área suave y valor final de cada serie.
                  </p>
                  <LineChart
                    loading={loading}
                    showTable={showTable}
                    curve="smooth"
                    area
                    showEndValues
                    categories={LINE_SAMPLE.categories}
                    series={empty ? NO_DATA : LINE_SAMPLE.series}
                    label="Ciudadanos atendidos por jornada"
                    categoryHeader="Mes"
                    onPointClick={onBarClick}
                  />
                </section>
                <section className="card">
                  <h2>Meta por jornada</h2>
                  <p className="hint">
                    Línea de meta (<code>referenceLines</code>) en barras y en líneas: punteada, con
                    su etiqueta, y el eje la incluye aunque los datos queden por debajo.
                  </p>
                  <BarChart
                    {...common}
                    categories={RECORDS_PER_PERSON.categories}
                    series={empty ? NO_DATA : RECORDS_PER_PERSON.series}
                    referenceLines={GOAL_LINES}
                    showLegend={false}
                    height={220}
                    label="Actas por persona y jornada"
                    categoryHeader="Día"
                  />
                  <LineChart
                    loading={loading}
                    onPointClick={onBarClick}
                    categories={RECORDS_PER_PERSON.categories}
                    series={empty ? NO_DATA : RECORDS_PER_PERSON.series}
                    referenceLines={GOAL_LINES}
                    showLegend={false}
                    height={200}
                    label="Actas por persona y jornada (línea)"
                    categoryHeader="Día"
                    showTable={showTable}
                  />
                </section>
                <section className="card">
                  <h2>Hoy, al corte</h2>
                  <p className="hint">
                    Los datos se cortan el 14 dic a las 14:00: ese día va con trama en las barras y
                    punteado, con el punto hueco, en la línea (<code>partialFrom</code>). La
                    leyenda, el tooltip y la tabla dicen «Parcial · corte 14:00», así medio día no
                    parece una caída.
                  </p>
                  <BarChart
                    {...common}
                    categories={TODAY_PARTIAL.categories}
                    series={empty ? NO_DATA : TODAY_PARTIAL.series}
                    partialFrom={TODAY_PARTIAL_FROM}
                    partialLabel={TODAY_PARTIAL_LABEL}
                    height={220}
                    label="Trámites por día"
                    categoryHeader="Día"
                  />
                  <LineChart
                    loading={loading}
                    onPointClick={onBarClick}
                    categories={TODAY_PARTIAL.categories}
                    series={empty ? NO_DATA : TODAY_PARTIAL.series}
                    partialFrom={TODAY_PARTIAL_FROM}
                    partialLabel={TODAY_PARTIAL_LABEL}
                    height={200}
                    label="Trámites por día (línea)"
                    categoryHeader="Día"
                    showTable={showTable}
                  />
                </section>
                <section className="card">
                  <h2>Acumulado contra la meta</h2>
                  <p className="hint">
                    La línea real hasta el día 4, la proyección punteada hasta el cierre (
                    <code>forecastFrom</code>) y la meta del día como serie discontinua (
                    <code>dash</code>); la meta total como línea de referencia. Los puntos
                    proyectados dicen «Proyectado».
                  </p>
                  <LineChart
                    categories={CUMULATIVE_DAYS}
                    series={empty ? NO_DATA : CUMULATIVE_SERIES}
                    loading={loading}
                    referenceLines={CUMULATIVE_GOAL}
                    area
                    height={240}
                    label="Acumulado de la jornada contra la meta"
                    showTable={showTable}
                  />
                </section>
                <section className="card">
                  <h2>Actas por día (90 días)</h2>
                  <p className="hint">
                    Con muchas categorías el eje escribe solo las etiquetas que caben, una de cada
                    N, sin solaparse; el tooltip conserva la fecha de cada punto.
                  </p>
                  <LineChart
                    loading={loading}
                    showTable={showTable}
                    onPointClick={onBarClick}
                    categories={RECORDS_90_DAYS.categories}
                    series={empty ? NO_DATA : RECORDS_90_DAYS.series}
                    showLegend={false}
                    height={240}
                    label="Actas por día"
                    categoryHeader="Día"
                  />
                </section>
              </div>
              <section className="card">
                <h2>Distancia GPS frente a la tabulada</h2>
                <p className="hint">
                  Banda de ±10 % alrededor de la distancia tabulada (<code>reference</code>); los
                  viajes fuera se resaltan (<code>highlightOutside</code>) y tres seguidos forman
                  una alerta (<code>consecutiveAlert</code>). Fuera de banda:{' '}
                  {outsideTrips.join(', ') || 'ninguno'}.
                </p>
                <LineChart
                  loading={loading}
                  showTable={showTable}
                  onPointClick={onBarClick}
                  categories={DISTANCE_CHECK.categories}
                  series={empty ? NO_DATA : DISTANCE_CHECK.series}
                  reference={DISTANCE_BAND}
                  highlightOutside
                  consecutiveAlert={3}
                  height={260}
                  label="Distancia por viaje"
                  categoryHeader="Viaje"
                  onOutsideChange={onOutsideChange}
                />
              </section>
              <div className="grid">
                <section className="card">
                  <h2>Valores finales que no se pisan</h2>
                  <p className="hint">
                    Tres series que cierran cerca (963, 926 y 811): las etiquetas finales se separan
                    sin cambiar de orden, con una guía si se alejan más de 4 px de su punto, y{' '}
                    <code>endLabel="both"</code> escribe la serie y el valor, así la tarjeta no
                    necesita leyenda.
                  </p>
                  <LineChart
                    loading={loading}
                    showTable={showTable}
                    onPointClick={onBarClick}
                    categories={END_VALUES.categories}
                    series={empty ? NO_DATA : END_VALUES.series}
                    showEndValues
                    endLabel="both"
                    showLegend={false}
                    height={300}
                    label="Trámites por día"
                    categoryHeader="Día"
                  />
                </section>
                <section className="card">
                  <h2>Valores finales según el ancho</h2>
                  <p className="hint">
                    Con <code>endLabel="auto"</code>, el gráfico escribe la serie y el valor cuando
                    caben en el 30 % del ancho. Si no caben, como en el teléfono de abajo, solo el
                    valor; el nombre sigue en la leyenda y en el tooltip.
                  </p>
                  <LineChart
                    loading={loading}
                    onPointClick={onBarClick}
                    categories={END_VALUES.categories}
                    series={empty ? NO_DATA : END_VALUES.series}
                    showEndValues
                    endLabel="auto"
                    showLegend={false}
                    height={300}
                    label="Trámites por día, etiquetas automáticas"
                    categoryHeader="Día"
                    showTable={showTable}
                  />
                  <div className="phone-frame">
                    <LineChart
                      loading={loading}
                      onPointClick={onBarClick}
                      categories={END_VALUES.categories}
                      series={empty ? NO_DATA : END_VALUES.series}
                      showEndValues
                      endLabel="auto"
                      height={260}
                      label="Trámites por día (teléfono)"
                      categoryHeader="Día"
                      showTable={showTable}
                    />
                  </div>
                </section>
                <section className="card">
                  <h2>Letra de 13 px sin encimarse</h2>
                  <p className="hint">
                    El tema sube la letra a 13 px (<code>--kc-font-size</code>). El gráfico mide la
                    letra con la que dibuja y separa los valores finales por la altura real de su
                    caja: ninguno se cruza con otro.
                  </p>
                  <div style={{ '--kc-font-size': '13px' } as CSSProperties}>
                    <LineChart
                      loading={loading}
                      showTable={showTable}
                      onPointClick={onBarClick}
                      categories={END_VALUES.categories}
                      series={empty ? NO_DATA : END_VALUES.series}
                      showEndValues
                      endLabel="both"
                      showLegend={false}
                      height={300}
                      label="Trámites por día, letra de 13 px"
                      categoryHeader="Día"
                    />
                  </div>
                </section>
                <section className="card">
                  <h2>Dos lunes en la misma línea</h2>
                  <p className="hint">
                    <code>tooltipRows</code> recibe <code>index</code>: la fila “Fecha” sale de la
                    posición del punto, así los dos “lun” no se confunden
                  </p>
                  <LineChart
                    categories={WEEKDAYS_2W}
                    series={empty ? NO_DATA : CREATED_2W}
                    height={240}
                    tooltipRows={WEEKDAY_DATE_ROW}
                    loading={loading}
                    showTable={showTable}
                    label="Trámites creados por día"
                    categoryHeader="Día"
                    onPointClick={onBarClick}
                  />
                </section>
                <section className="card">
                  <h2>Muchos días en línea: desplazable (C20)</h2>
                  <p className="hint">
                    El mismo período en <code>LineChart</code> con la meta de 4 (
                    <code>referenceLines</code>): la meta, la grilla y los puntos se desplazan; los
                    números del eje no.
                  </p>
                  <LineChart
                    categories={NINETY_DAYS_LINE.categories}
                    series={empty ? NO_DATA : NINETY_DAYS_LINE.series}
                    referenceLines={[{ value: NINETY_DAYS_LINE.target, label: 'Meta' }]}
                    scrollable
                    height={240}
                    label="Trámites finalizados por día, meta 4"
                    loading={loading}
                    showTable={showTable}
                  />
                </section>
                <section className="card">
                  <h2>Corte sin eje y meta a la izquierda (R6·R7)</h2>
                  <p className="hint">
                    Las barras llevan el eje y el % de aprobación debajo lo esconde (
                    <code>showCategoryAxis={'{false}'}</code>); con el mismo{' '}
                    <code>partialFrom</code> la franja rayada del período en curso se ve en los dos
                    y <code>partialLegend={'{false}'}</code> evita repetir «En curso» (R6). Abajo,
                    la etiqueta «Mínimo aprobatorio» se va sola al inicio cuando un valor final la
                    taparía; <code>referenceLabelAnchor</code> o <code>labelAnchor</code> la fijan
                    (R7).
                  </p>
                  <BarChart
                    {...common}
                    categories={APPROVAL_BY_PERIOD.categories}
                    series={empty ? NO_DATA : APPROVAL_BY_PERIOD.bars}
                    partialFrom={APPROVAL_BY_PERIOD.partialFrom}
                    partialLabel="En curso"
                    stacked
                    height={200}
                    label="Aprobados y reprobados por período"
                    categoryHeader="Período"
                  />
                  <LineChart
                    loading={loading}
                    showTable={showTable}
                    categories={APPROVAL_BY_PERIOD.categories}
                    series={empty ? NO_DATA : APPROVAL_BY_PERIOD.line}
                    partialFrom={APPROVAL_BY_PERIOD.partialFrom}
                    partialLabel="En curso"
                    partialLegend={false}
                    showCategoryAxis={false}
                    showEndValues
                    includeZero={false}
                    height={140}
                    label="% de aprobación por período"
                    categoryHeader="Período"
                    onPointClick={onBarClick}
                  />
                  <LineChart
                    loading={loading}
                    showTable={showTable}
                    categories={COHORT_GRADES.categories}
                    series={empty ? NO_DATA : COHORT_GRADES.series}
                    referenceLines={COHORT_GRADES.reference}
                    showEndValues
                    endLabel="name"
                    includeZero={false}
                    height={240}
                    label="Promedio por cohorte y período"
                    categoryHeader="Período"
                    onPointClick={onBarClick}
                  />
                </section>
              </div>
            </>
          )}

          {page === 'listas' && (
            <>
              <section className="card">
                <h2>Ranking de eficiencia por unidad móvil</h2>
                <p className="hint">
                  Producción y tiempo medio de atención por trámite · clic en una cabecera numérica
                  para ordenar
                </p>
                <RankingTable
                  rows={empty ? [] : RANKING_TABLE_ROWS}
                  columns={RANKING_TABLE_COLUMNS}
                  sortBy={tableSort.key}
                  sortDirection={tableSort.direction}
                  loading={loading}
                  label="Ranking de eficiencia por unidad móvil"
                  onSortChange={setTableSort}
                  onRowClick={onUnitClick}
                />
              </section>
              <div className="grid">
                <section className="card">
                  <h2>Tabla con cebra y cifras en negrita</h2>
                  <p className="hint">
                    Cabeceras como se escriben (<code>headerCase="normal"</code>), filas alternas (
                    <code>zebra</code>), números en negrita (<code>boldValues</code>) y letra de 13
                    px.
                  </p>
                  <RankingTable
                    columns={RANKING_TABLE_COLUMNS}
                    rows={empty ? [] : RANKING_TABLE_ROWS}
                    loading={loading}
                    headerCase="normal"
                    zebra
                    boldValues
                    cellSize={13}
                    label="Trámites por estado"
                  />
                </section>
                <section className="card">
                  <h2>Densidad de atención por región</h2>
                  <p className="hint">
                    Atenciones por 1.000 habitantes · semáforo decidido por el presenter
                  </p>
                  <ProgressList
                    items={empty ? [] : DENSITY}
                    loading={loading}
                    label="Densidad de atención por región"
                    onItemClick={onDensityClick}
                  />
                </section>
                <section className="card">
                  <h2>Ciudadanos atendidos por estado</h2>
                  <p className="hint">Top 5 · últimos 6 meses</p>
                  <RankingList
                    items={empty ? [] : CITIZENS_BY_STATE}
                    limit={5}
                    loading={loading}
                    label="Ciudadanos atendidos por estado"
                    onItemClick={onCitizensClick}
                  />
                </section>
                <section className="card">
                  <h2>Rendimiento por jornada contra la meta</h2>
                  <p className="hint">
                    Trámites por estación y día con su meta de 38 (<code>target</code>): la marca
                    deja ver de un vistazo quién la pasa y quién queda lejos, sin leer fila por
                    fila.
                  </p>
                  <RankingList
                    items={empty ? [] : JOURNEY_PERFORMANCE}
                    valueFormat={ONE_DECIMAL}
                    sort="none"
                    loading={loading}
                    label="Trámites por estación y día"
                    onItemClick={onCitizensClick}
                  />
                </section>
                <section className="card">
                  <h2>Avance de las jornadas en curso</h2>
                  <p className="hint">
                    Lo hecho (barra), la proyección al cierre (tramo claro, <code>projected</code>)
                    y la meta (marca, <code>target</code>): «¿llegamos?» se responde sin leer el
                    texto.
                  </p>
                  <ProgressList
                    items={empty ? [] : JOURNEY_PROGRESS}
                    loading={loading}
                    label="Avance de las jornadas"
                    onItemClick={onDensityClick}
                  />
                </section>
                <section className="card">
                  <h2>Barras de lista de claro a intenso</h2>
                  <p className="hint">
                    <code>barFill="gradient"</code> en el ranking y en el progreso: cada barra va de
                    claro a su color pleno. Las opacidades se cambian con <code>gradient</code>.
                  </p>
                  <RankingList
                    items={empty ? [] : CITIZENS_BY_STATE.slice(0, 5)}
                    limit={5}
                    barFill="gradient"
                    loading={loading}
                    label="Ciudadanos atendidos, con degradado"
                    onItemClick={onCitizensClick}
                  />
                </section>
                <section className="card">
                  <h2>Listas a tu medida</h2>
                  <p className="hint">
                    Puesto sin círculo, pista de 8 px, valor del color de su fila y sin líneas entre
                    filas: todo con props (<code>rankStyle</code>, <code>trackHeight</code>,{' '}
                    <code>valueColor</code>, <code>dividers</code>), sin CSS propio.
                  </p>
                  <RankingList
                    items={empty ? [] : CITIZENS_BY_STATE.slice(0, 5)}
                    loading={loading}
                    limit={4}
                    rankStyle="plain"
                    valueColor="row"
                    trackHeight={8}
                    dividers={false}
                    rowGapPx={12}
                    label="Ciudadanos atendidos por estado"
                  />
                  <ProgressList
                    items={empty ? [] : DENSITY.slice(0, 3)}
                    loading={loading}
                    valueColor="text"
                    trackHeight={8}
                    trackRadius={2}
                    labelSize={13}
                    label="Densidad de atención por región"
                  />
                </section>
              </div>
            </>
          )}

          {page === 'anillos' && (
            <div className="grid">
              <section className="card">
                <h2>Atención nacional</h2>
                <p className="hint">
                  Anillos concéntricos con valor central y leyenda con cifras (más legible que
                  anillos sin etiqueta)
                </p>
                <RingChart
                  items={empty ? [] : RINGS}
                  loading={loading}
                  centerLabel="Saldo"
                  centerValue={0.917}
                  centerTrend={0.038}
                  label="Atención nacional"
                  onRingClick={onRingClick}
                />
              </section>
              <section className="card">
                <h2>Anillo: pista, extremos y medio anillo</h2>
                <p className="hint">
                  <code>trackColor</code> gris tenue, <code>lineCap="butt"</code>, leyenda a la
                  derecha y tamaños del centro; con <code>startAngle</code> y <code>endAngle</code>,
                  medio anillo.
                </p>
                <RingChart
                  items={empty ? [] : RINGS}
                  loading={loading}
                  trackColor="rgb(152 162 179 / 0.2)"
                  lineCap="butt"
                  legendPosition="right"
                  centerLabel="Saldo"
                  centerValue={0.917}
                  centerValueSize={20}
                  centerValueColor="#4f46e5"
                  size={150}
                  label="Atención nacional"
                />
                <RingChart
                  items={empty ? [] : RINGS}
                  loading={loading}
                  startAngle={-90}
                  endAngle={90}
                  trackColor="rgb(152 162 179 / 0.2)"
                  centerLabel="Avance"
                  centerValue="72%"
                  size={180}
                  label="Avance nacional"
                />
              </section>
              <section className="card">
                <h2>Precisión de la carga</h2>
                <p className="hint">
                  Semáforo con su rótulo bajo el número (no se comunica solo con color), marca de
                  meta y <code>role="meter"</code> con el valor real en <code>aria-valuetext</code>.
                </p>
                <GaugeChart
                  value={empty ? null : 72.5}
                  bands={GAUGE_BANDS}
                  target={GAUGE_TARGET}
                  caption="terminan sin ir a la Sala"
                  label="Precisión de la carga"
                  showTable={showTable}
                  loading={loading}
                  onGaugeClick={onGaugeClick}
                />
              </section>
              <section className="card">
                <h2>Dos en una fila del teléfono</h2>
                <p className="hint">
                  Arco de 240°. Fuera de rango el arco llega al borde y el número dice el valor
                  real; sin dato, solo la pista.
                </p>
                <div className="gauge-pair">
                  <GaugeChart
                    value={empty ? null : 112}
                    bands={GAUGE_BANDS}
                    sweep={240}
                    caption="sobre el plazo"
                    label="Cumplimiento del plazo"
                    loading={loading}
                    onGaugeClick={onGaugeClick}
                    showTable={showTable}
                  />
                  <GaugeChart
                    value={null}
                    bands={GAUGE_BANDS}
                    sweep={240}
                    caption="sin plazo definido"
                    label="Tiempo legal resolutorio"
                    loading={loading}
                    showTable={showTable}
                  />
                </div>
              </section>
              <section className="card">
                <h2>Embudo y medidor imprimibles (R5)</h2>
                <p className="hint">
                  Con <code>printable</code> el número, el rótulo del semáforo, la nota y la meta
                  del medidor van como <code>&lt;text&gt;</code> dentro del <code>&lt;svg&gt;</code>{' '}
                  con halo, y las etiquetas del embudo también: un PDF que solo rasteriza el SVG las
                  conserva. Las copias HTML quedan ocultas sin mover el diseño.
                </p>
                <div className="gauge-pair">
                  <GaugeChart
                    value={empty ? null : 68}
                    bands={GAUGE_BANDS}
                    target={{ value: 80, label: 'Meta' }}
                    caption="de asistencia"
                    label="Asistencia del período"
                    printable
                    loading={loading}
                    showTable={showTable}
                    onGaugeClick={onGaugeClick}
                  />
                  <FunnelChart
                    steps={empty ? [] : TERM_FUNNEL}
                    printable
                    barHeight={24}
                    loading={loading}
                    showTable={showTable}
                    label="Estudiantes por etapa del período"
                    valueName="Estudiantes"
                    onStepClick={onFunnelClick}
                  />
                </div>
              </section>
            </div>
          )}

          {page === 'procesos' && (
            <div className="grid">
              <section className="card">
                <h2>Actas por etapa</h2>
                <p className="hint">
                  Embudo: cuántas llegan a cada etapa y cuánto se pierde entre una y otra. Los
                  valores no siempre bajan: un acta puede saltarse pasos, así que «Finalizadas» sube
                  (+12.000).
                </p>
                <FunnelChart
                  steps={empty ? [] : PROCESS_STEPS}
                  loading={loading}
                  showTable={showTable}
                  label="Actas por etapa"
                  onStepClick={onFunnelClick}
                />
              </section>
              <section className="card">
                <h2>Cuadre: de lo registrado a lo que cuenta</h2>
                <p className="hint">
                  Un paso que resta 0 (llega como <code>-0</code>) se dibuja neutro y dice «0»,
                  nunca «-0». Los nombres largos se parten en dos líneas y, en un teléfono, giran
                  sin cortar palabras.
                </p>
                <WaterfallChart
                  categories={BALANCE_STEPS}
                  data={empty ? [] : BALANCE_DATA}
                  totalIndexes={BALANCE_TOTALS}
                  loading={loading}
                  showTable={showTable}
                  height={280}
                  label="Cuadre de trámites"
                  onStepClick={onStepClick}
                />
                <div className="phone-frame">
                  <WaterfallChart
                    categories={BALANCE_STEPS}
                    data={empty ? [] : BALANCE_DATA}
                    totalIndexes={BALANCE_TOTALS}
                    loading={loading}
                    height={300}
                    label="Cuadre de trámites (teléfono)"
                    onStepClick={onStepClick}
                    showTable={showTable}
                  />
                </div>
              </section>
              <section className="card">
                <h2>Cómo se suma el tiempo</h2>
                <p className="hint">
                  <code>orientation="horizontal"</code>: 12 pasos de nombre largo en media tarjeta;
                  los nombres van completos, en una o dos líneas, y el total en la última fila
                </p>
                <WaterfallChart
                  orientation="horizontal"
                  categories={TIME_STEPS}
                  data={empty ? [] : TIME_MINUTES}
                  totalIndexes={TIME_TOTALS}
                  valueFormat={MINUTES_FORMAT}
                  height={456}
                  loading={loading}
                  showTable={showTable}
                  label="Cómo se suma el tiempo"
                  onStepClick={onTimeStepClick}
                />
              </section>
              <section className="card">
                <h2>Tiempos de respuesta</h2>
                <p className="hint">
                  Dos nubes muy distintas: las solicitudes masivas tardan cientos de horas y las
                  ciudadanas menos de dos. Con <code>yScale="log"</code> se leen a la vez; la línea
                  discontinua es la mediana de cada serie (<code>showMedian</code>) y el tamaño del
                  punto, las actas de la solicitud (<code>showSizeLegend</code>).
                </p>
                <ScatterChart
                  series={empty ? [] : SCATTER_SERIES}
                  yScale="log"
                  yFormat={HOURS_FORMAT}
                  showMedian
                  showSizeLegend
                  showTable={showTable}
                  loading={loading}
                  xHeader="Día"
                  valueHeader="Horas"
                  sizeHeader="Actas"
                  label="Tiempos de respuesta por solicitud"
                  onPointClick={onScatterClick}
                />
              </section>
              <section className="card">
                <h2>Dispersión ajustada al rango (R9)</h2>
                <p className="hint">
                  Índice de riesgo entre 10 y 20 contra asistencia del 60 al 100 %: con{' '}
                  <code>includeZero={'{false}'}</code> los ejes se ajustan a los datos con un paso
                  de margen (8–22); con <code>includeZero</code> el cero entra en los dos ejes, como
                  en <code>LineChart</code>.
                </p>
                <ScatterChart
                  series={empty ? [] : RISK_SCATTER}
                  includeZero={false}
                  showTable={showTable}
                  loading={loading}
                  xHeader="Asistencia (%)"
                  valueHeader="Índice"
                  height={240}
                  label="Riesgo por asistencia (ajustado)"
                  onPointClick={onScatterClick}
                />
                <ScatterChart
                  series={empty ? [] : RISK_SCATTER}
                  includeZero
                  showTable={showTable}
                  loading={loading}
                  xHeader="Asistencia (%)"
                  valueHeader="Índice"
                  height={200}
                  label="Riesgo por asistencia (desde cero)"
                  onPointClick={onScatterClick}
                />
              </section>
              <section className="card">
                <h2>Dispersión: color por cohorte, forma por estado (§5)</h2>
                <p className="hint">
                  Dos variables categóricas a la vez: el color es la serie (cohorte) y la forma
                  viene de <code>shapeKey</code> → <code>shapeBy</code> (regular, en riesgo,
                  retirado). La fila de formas sale sola bajo el gráfico.
                </p>
                <ScatterChart
                  series={empty ? [] : COHORT_STATUS_SCATTER}
                  shapeBy={COHORT_STATUS_SHAPES}
                  includeZero={false}
                  showTable={showTable}
                  loading={loading}
                  xHeader="Asistencia (%)"
                  valueHeader="Índice"
                  height={260}
                  label="Estado por cohorte y asistencia"
                  onPointClick={onCohortClick}
                />
              </section>
            </div>
          )}

          {page === 'matriz' && (
            <div className="grid">
              <section className="card">
                <h2>Cuadre diario</h2>
                <p className="hint">
                  Un color y un símbolo por estado (<code>categories</code>), las estaciones
                  agrupadas por jornada (<code>rowGroups</code>), el detalle de cada celda en el
                  tooltip (<code>details</code>), hoy resaltado y el último día parcial. Los totales
                  cuentan los descuadres por fila y por día; clic en una celda para ver{' '}
                  <code>onCellClick</code>.
                </p>
                <Heatmap
                  rows={empty ? [] : HEATMAP_STATUS.rows}
                  columns={empty ? [] : HEATMAP_STATUS.columns}
                  data={empty ? [] : HEATMAP_STATUS.data}
                  categories={HEATMAP_STATUS.categories}
                  rowGroups={HEATMAP_STATUS.rowGroups}
                  details={HEATMAP_STATUS.details}
                  today={HEATMAP_STATUS.today}
                  partialFrom={HEATMAP_STATUS.partialFrom}
                  rowTotals
                  columnTotals
                  showTable={showTable}
                  loading={loading}
                  label="Cuadre diario por estación"
                  rowHeader="Estación"
                  onCellClick={onHeatmapClick}
                />
              </section>
              <section className="card">
                <h2>Trámites por hora</h2>
                <p className="hint">
                  Siete días por veinticuatro horas en celdas de 22 px (<code>cellSize</code>): el
                  pico de 9 a 12 salta a la vista y el domingo queda vacío. En el teléfono la matriz
                  se desliza de lado y la columna del día se queda quieta; el pie suma cada hora (
                  <code>columnTotals</code>).
                </p>
                <Heatmap
                  rows={empty ? [] : HEATMAP_HOURS.rows}
                  columns={empty ? [] : HEATMAP_HOURS.columns}
                  data={empty ? [] : HEATMAP_HOURS.data}
                  scale="sequential"
                  columnTotals
                  cellSize={22}
                  showTable={showTable}
                  loading={loading}
                  label="Trámites por hora y día de la semana"
                  rowHeader="Día"
                  onCellClick={onHeatmapClick}
                />
              </section>
              <section className="card">
                <h2>Actas devueltas por oficina</h2>
                <p className="hint">
                  Porcentaje por oficina y semana, ordenadas de más a menos devoluciones (
                  <code>rowSort="total-desc"</code>). Con menos de 30 actas (<code>counts</code>,{' '}
                  <code>minCount</code>) la celda va rayada y el tooltip avisa «poca muestra»; los
                  nombres largos se parten en dos líneas (<code>wrap</code>).
                </p>
                <Heatmap
                  rows={empty ? [] : HEATMAP_RETURNS.rows}
                  columns={empty ? [] : HEATMAP_RETURNS.columns}
                  data={empty ? [] : HEATMAP_RETURNS.data}
                  counts={HEATMAP_RETURNS.counts}
                  minCount={HEATMAP_RETURNS.minCount}
                  scale="sequential"
                  valueFormat={RETURN_PERCENT}
                  rowSort="total-desc"
                  totals="mean"
                  rowTotals
                  wrap
                  showTable={showTable}
                  loading={loading}
                  label="Actas devueltas por oficina y semana"
                  rowHeader="Oficina"
                  onCellClick={onHeatmapClick}
                />
              </section>
              <section className="card">
                <h2>Horario por bloques con grupos de hora (R8)</h2>
                <p className="hint">
                  Bloques de 45 minutos agrupados por hora (<code>columnGroups</code>): una franja
                  superior con la hora, fija junto a las etiquetas de columna, y un separador en el
                  primer bloque de cada hora. El bloque de 12:15 queda fuera de los grupos.
                </p>
                <Heatmap
                  rows={empty ? [] : TIMETABLE.rows}
                  columns={empty ? [] : TIMETABLE.columns}
                  data={empty ? [] : TIMETABLE.data}
                  columnGroups={TIMETABLE.columnGroups}
                  cellLabel
                  rowTotals
                  showTable={showTable}
                  loading={loading}
                  label="Secciones por bloque horario"
                  rowHeader="Día"
                  onCellClick={onHeatmapClick}
                />
              </section>
            </div>
          )}

          {page === 'fechas' && (
            <>
              <section className="card">
                <h2>Hoy, ayer y un atajo propio</h2>
                <p className="hint">
                  “Hoy”, “Ayer” y “Últimos 7 días” se cuentan desde <code>today</code>; “Toda la
                  jornada” es un atajo propio (<code>customPresets</code>); con <code>min</code> y{' '}
                  <code>max</code> no se sale de los datos: en “Hoy” la flecha › queda bloqueada y
                  los días después de hoy no se pueden elegir
                </p>
                <PeriodPicker
                  value={datesPeriod}
                  today={DEMO_TODAY}
                  presets={DATES_PRESETS}
                  customPresets={DATES_SHORTCUTS}
                  min={DATES_MIN}
                  max={DEMO_TODAY}
                  onValueChange={onDatesChange}
                />
                <div className="period-preview">
                  <p className="period-preview__title">
                    Lo que filtra el período:{' '}
                    <strong>
                      {datesPreview.trips} {datesPreview.trips === 1 ? 'viaje' : 'viajes'}
                    </strong>{' '}
                    · <strong>{DATES_KM.format(datesPreview.km)} km</strong>
                  </p>
                  <BarChart
                    categories={datesPreview.categories}
                    series={empty ? NO_DATA : datesPreview.series}
                    height={220}
                    showValues={datesPreview.categories.length <= 12}
                    label="Km recorridos en el período"
                    showTable={showTable}
                    loading={loading}
                  />
                </div>
              </section>
              <div className="grid">
                <section className="card">
                  <h2>Calendario de jornadas</h2>
                  <p className="hint">
                    Puntos por tipo de evento, mes navegable; el host controla el mes y recibe el
                    día clicado
                  </p>
                  <MonthCalendar
                    year={calendarMonth.year}
                    month={calendarMonth.month}
                    events={empty ? [] : CALENDAR_EVENTS}
                    kinds={CALENDAR_KINDS}
                    selected={CALENDAR_DAY}
                    today={CALENDAR_DAY}
                    footer="Cumplimiento: 89,3 %"
                    loading={loading}
                    label="Calendario de jornadas"
                    onMonthChange={setCalendarMonth}
                    onDayClick={onDayClick}
                  />
                </section>
                <section className="card">
                  <h2>Calendario a tu medida</h2>
                  <p className="hint">
                    Días de 36 px con radio 8, «hoy» relleno, flechas sin fondo y la leyenda arriba
                    sin totales: <code>cellSize</code>, <code>dayRadius</code>,{' '}
                    <code>todayStyle</code>,<code>navStyle</code>, <code>legendPosition</code>,{' '}
                    <code>showTotals</code>.
                  </p>
                  <MonthCalendar
                    year={2026}
                    month={10}
                    events={empty ? [] : CALENDAR_EVENTS}
                    kinds={CALENDAR_KINDS}
                    loading={loading}
                    today="2026-10-09"
                    todayStyle="filled"
                    navStyle="ghost"
                    legendPosition="top"
                    showTotals={false}
                    cellSize={36}
                    dayRadius={8}
                    label="Calendario de jornadas"
                  />
                </section>
              </div>
            </>
          )}

          {page === 'academico' && (
            <>
              <section className="card">
                <h2>Alertas de hoy (SCA)</h2>
                <p className="hint">
                  Qué mirar primero: borde e icono según la severidad, el porqué y quién actúa,
                  cifra de casos (o sin ella). Dos filas son enlaces (<code>href</code>); las demás
                  emiten <code>onSelect</code>. <code>limit=3</code> con «Ver todas» y descarga CSV.
                </p>
                <div className="map-actions">
                  <label className="state-picker">
                    <input
                      type="checkbox"
                      checked={alertSort === 'severity'}
                      onChange={(event) => setAlertSort(event.target.checked ? 'severity' : 'none')}
                    />
                    Por severidad
                  </label>
                </div>
                <AlertList
                  items={empty ? [] : TODAY_ALERTS}
                  sort={alertSort}
                  limit={3}
                  csv
                  csvFileName="alertas-hoy"
                  loading={loading}
                  label="Alertas de hoy"
                  onSelect={onAlertSelect}
                />
              </section>
              <section className="card">
                <h2>Horario semanal con choques (SCA)</h2>
                <p className="hint">
                  Seis días, nueve clases: el lunes dos se solapan y el miércoles tres comparten la
                  columna (carriles) con el borde de choque; color por <code>group</code>, línea
                  «Ahora» fija en 10:15 (<code>now</code>), CSV y tabla espejo. Clic o Enter en un
                  bloque emite <code>onEventClick</code>; bajo 640 px pasa a un día por pantalla con
                  el selector ← →.
                </p>
                <Timetable
                  days={WEEK_SCHEDULE_DAYS}
                  events={empty ? [] : WEEK_SCHEDULE}
                  range={{ start: '07:00', end: '17:00', stepMinutes: 30 }}
                  colorBy="group"
                  nowLine
                  now="10:15"
                  csv
                  csvFileName="horario-semanal"
                  showTable={showTable}
                  loading={loading}
                  label="Horario semanal"
                  onEventClick={onClassClick}
                />
                <p className="hint">
                  La misma semana a 340 px (modo compacto, un día por pantalla):
                </p>
                <div className="phone-frame">
                  <Timetable
                    days={WEEK_SCHEDULE_DAYS}
                    events={empty ? [] : WEEK_SCHEDULE}
                    range={{ start: '07:00', end: '17:00', stepMinutes: 30 }}
                    colorBy="group"
                    density="compact"
                    day={compactDay}
                    onDayChange={setCompactDay}
                    nowLine
                    now="10:15"
                    loading={loading}
                    label="Horario semanal (compacto)"
                    onEventClick={onClassClick}
                  />
                </div>
              </section>
              <section className="card">
                <h2>Pensum con prelaciones (SCA)</h2>
                <p className="hint">
                  Seis semestres, 21 materias con los seis estados (aprobada, en curso, reprobada,
                  pendiente, bloqueada y exonerada con trama). Pasar el ratón ilumina la cadena de
                  prelaciones; clic en una materia la fija (<code>onHighlightPathChange</code>) y
                  emite <code>onSubjectClick</code>: «MAT-21225» ilumina Matemática I hacia atrás y
                  Física II / Matemática III hacia adelante. <code>currentSemester=3</code> marca la
                  columna del semestre en curso y la desliza a la vista; CSV con <code>csv</code>.
                </p>
                <PensumGrid
                  semesters={PENSUM_SEMESTERS}
                  subjects={empty ? [] : PENSUM_SUBJECTS}
                  currentSemester={2}
                  highlightPath={pensumPath}
                  onHighlightPathChange={setPensumPath}
                  csv
                  csvFileName="pensum"
                  loading={loading}
                  label="Pensum con prelaciones"
                  onSubjectClick={onSubjectClick}
                />
                <p className="hint">
                  Cadena fijada: <strong>{pensumPath ?? 'ninguna'}</strong>
                </p>
              </section>
              <section className="card">
                <h2>Retención por cohorte (SCA)</h2>
                <p className="hint">
                  <code>CohortMatrix</code> = <code>Heatmap preset=&quot;cohort&quot;</code>: ocho
                  cohortes de ingreso (2019-1 … 2022-2) con su tamaño bajo la etiqueta (
                  <code>n = 128</code>) y el porcentaje que sigue inscrito en cada período desde el
                  ingreso (P0 … P7). Las cohortes recientes han vivido menos períodos: el triángulo
                  superior derecho es estructural (sin relleno ni tooltip) y la tabla espejo lo
                  muestra como «—». Clic en una celda emite <code>onCellClick</code>.
                </p>
                <CohortMatrix
                  cohorts={empty ? [] : RETENTION_COHORTS}
                  columnLabels={RETENTION_PERIODS}
                  cellSize={44}
                  showTable={showTable}
                  loading={loading}
                  label="Retención por cohorte"
                  rowHeader="Cohorte"
                  onCellClick={onRetentionClick}
                />
                <p className="hint">
                  Última celda: <strong>{retentionCell ?? 'ninguna'}</strong>
                </p>
              </section>
            </>
          )}

          {page === 'tablas' && (
            <>
              <section className="card">
                <h2>Diccionario de indicadores</h2>
                <p className="hint">
                  La columna «Qué cuenta» lleva <code>wrap</code>: el texto ocupa varias líneas y la
                  tabla no se sale de la tarjeta; las demás columnas siguen en una línea.
                </p>
                <DataTable
                  columns={DICTIONARY_COLUMNS}
                  rows={empty ? [] : DICTIONARY_ROWS}
                  loading={loading}
                  caption="Diccionario de indicadores"
                />
              </section>
              <div className="grid">
                <section className="card">
                  <h2>Nombre fijo al deslizar</h2>
                  <p className="hint">
                    Veinte oficinas y siete columnas. En el teléfono la tabla se desliza de lado y
                    la primera columna se queda quieta (<code>stickyColumns={'{1}'}</code>), con
                    fondo opaco y una línea en el corte. El botón descarga un CSV que Excel en
                    español abre en columnas (<code>exportPreset="excel-es"</code>).
                  </p>
                  <div className="phone-frame">
                    <DataTable
                      columns={OFFICE_COLUMNS}
                      rows={empty ? [] : OFFICE_ROWS}
                      stickyColumns={1}
                      pageSize={null}
                      exportFileName="oficinas"
                      exportPreset="excel-es"
                      exportLabel="Descargar para Excel"
                      loading={loading}
                      caption="Oficinas"
                      style={{ '--kc-data-table-max-height': '360px' } as CSSProperties}
                    />
                  </div>
                </section>
                <section className="card">
                  <h2>El botón de la tabla, tu propio archivo</h2>
                  <p className="hint">
                    Con <code>exportMode="event"</code> el botón no descarga nada: entrega a la app
                    las columnas y todas las filas en el orden en que se ven, y la app arma su
                    archivo (por ejemplo, un .xlsx desde su API). Última solicitud:{' '}
                    <strong>{exportSummary}</strong>.
                  </p>
                  <DataTable
                    columns={OFFICE_COLUMNS}
                    rows={empty ? [] : OFFICE_ROWS}
                    stickyColumns={1}
                    pageSize={5}
                    exportMode="event"
                    exportLabel="Descargar Excel"
                    loading={loading}
                    caption="Oficinas (exportación propia)"
                    onExportRequest={({ rows, sort }) =>
                      setExportSummary(
                        `${rows.length} filas, ${
                          sort
                            ? `ordenadas por ${sort.key} (${sort.direction})`
                            : 'en el orden de entrada'
                        }`,
                      )
                    }
                  />
                </section>
                <section className="card">
                  <h2>Buscar una oficina y ver su avance</h2>
                  <p className="hint">
                    Escribe «parroquia san» o «hosp ejemplo»: quedan las oficinas con palabras que
                    empiezan así, sin importar mayúsculas ni tildes, y lo encontrado se marca (
                    <code>searchable</code>, <code>highlightMatches</code>). La barra bajo «Avance»
                    dice de un vistazo cuáles van atrasadas; el color lo decide la app (
                    <code>toneFor</code>
                    ).
                  </p>
                  <DataTable
                    columns={OFFICE_SEARCH_COLUMNS}
                    rows={empty ? [] : OFFICE_ROWS}
                    searchable
                    highlightMatches
                    pageSize={5}
                    loading={loading}
                    caption="Oficinas"
                  />
                </section>
                <section className="card">
                  <h2>Elegir una oficina y quitarla (C18)</h2>
                  <p className="hint">
                    Un clic marca la fila (<code>selectedKey</code>); el mismo clic la suelta, Esc
                    también. La tabla llama <code>onSelectionChange</code> y la app decide: aquí la
                    barra de la oficina elegida se queda normal y las demás se atenúan (
                    <code>selectedIndex</code>). La ficha de abajo es de la app.
                  </p>
                  <DataTable
                    columns={OFFICE_SEARCH_COLUMNS}
                    rows={empty ? [] : OFFICE_ROWS}
                    pageSize={4}
                    loading={loading}
                    selectedKey={selectedOffice}
                    onSelectionChange={(e) => setSelectedOffice(e.key)}
                    caption="Oficinas"
                  />
                  <BarChart
                    categories={OFFICE_BARS.categories}
                    series={empty ? NO_DATA : OFFICE_BARS.series}
                    orientation="horizontal"
                    height={220}
                    showLegend={false}
                    label="Actas recibidas por oficina"
                    loading={loading}
                    showTable={showTable}
                    selectedIndex={selectedOfficeIndex}
                    onSelectedIndexChange={(i) =>
                      setSelectedOffice(i === null ? null : String(OFFICE_ROWS[i].id))
                    }
                  />
                  <p className="status" aria-live="polite">
                    {selectedOffice ? (
                      <>
                        Elegida en la tabla:{' '}
                        <strong>{OFFICE_BARS.categories[selectedOfficeIndex ?? 0]}</strong>{' '}
                        <button type="button" onClick={() => setSelectedOffice(null)}>
                          Quitar selección ×
                        </button>
                      </>
                    ) : (
                      'Sin selección'
                    )}
                  </p>
                </section>
              </div>
            </>
          )}

          {page === 'reporte' && (
            <section className="card">
              <h2>Reporte de operaciones</h2>
              <p className="hint">
                Período, resultado y detalle en un solo reporte: el selector filtra los viajes; los
                ingresos pendientes salen «sin dato» y el total de una moneda mezclada sale «—». Con
                «Últimos 30/90 días», eje compacto en la cascada y «Bs» para el bolívar
              </p>
              <div className="report">
                <PeriodPicker
                  value={reportPeriod}
                  today={DEMO_TODAY}
                  presets={REPORT_PRESETS}
                  onValueChange={onPeriodChange}
                />
                <div>
                  <h3 className="report__title">Resultado del período (USD)</h3>
                  <WaterfallChart
                    categories={WATERFALL_STEPS}
                    data={empty ? [] : report.waterfall}
                    loading={loading}
                    showTable={showTable}
                    currency="USD"
                    axisFormat={COMPACT_USD}
                    height={260}
                    label="Resultado del período"
                    onStepClick={onStepClick}
                  />
                </div>
                <DataTable
                  columns={REPORT_COLUMNS}
                  rows={empty ? [] : report.rows}
                  loading={loading}
                  pageSize={10}
                  exportFileName="viajes"
                  currencyLabels={CURRENCY_LABELS}
                  caption="Viajes del período"
                  onRowClick={onTripClick}
                />
              </div>
            </section>
          )}

          {page === 'estilo' && (
            <div className="grid">
              <section className="card">
                <h2>Tema por defecto</h2>
                <p className="hint">Los mismos datos sin configurar nada.</p>
                <ThemeSample loading={loading} empty={empty} showTable={showTable} />
              </section>
              <section className="card">
                <h2>Preset «soft» en una línea</h2>
                <p className="hint">
                  <code>{"<KaiChartsProvider config={{ theme: 'soft' }}>"}</code>: sin cuadrícula ni
                  eje de valores, ejes grises de 12 px, barras redondeadas con degradado, línea de 4
                  px con sombra, leyenda arriba con círculos y tooltip oscuro sólido. Cada gráfico
                  puede cambiar cualquier cosa con sus props.
                </p>
                <SoftThemeSample loading={loading} empty={empty} showTable={showTable} />
              </section>
              <section className="card">
                <h2>Tu marca solo con tokens y partes</h2>
                <p className="hint">
                  Una tabla, unas barras y un anillo cambian de aspecto con tokens{' '}
                  <code>--kc-*</code> y selectores <code>{'[data-kc-part~="…"]'}</code>, sin ninguna
                  clase <code>.kc-*</code> en el CSS de la app. Tokens y partes son API pública
                  estable.
                </p>
                <div className="brand-parts">
                  <DataTable
                    columns={OFFICE_SEARCH_COLUMNS}
                    rows={empty ? [] : OFFICE_ROWS}
                    pageSize={4}
                    caption="Oficinas"
                    loading={loading}
                  />
                  <BarChart
                    categories={PROCEDURES_BY_DAY.categories}
                    series={empty ? NO_DATA : PROCEDURES_BY_DAY.series}
                    height={180}
                    label="Trámites por día"
                    showTable={showTable}
                    loading={loading}
                  />
                  <RingChart
                    items={empty ? [] : RINGS}
                    centerLabel="Avance"
                    centerValue="72%"
                    size={150}
                    loading={loading}
                  />
                </div>
              </section>
              <section className="card">
                <h2>Personalizada</h2>
                <p className="hint">
                  Tu propio contenido dentro del componente, con funciones que reciben el texto o el
                  dato: la librería conserva posición, foco, teclado, roles y tabla espejo.
                </p>
                <div className="custom-parts">
                  <div>
                    <h3 className="card__subtitle">Tabla con tus propias celdas</h3>
                    <p className="hint">
                      <code>renderCell</code> pone un botón en la columna «Oficina» (su clic no
                      dispara <code>onRowClick</code>; el resto de la fila sí),{' '}
                      <code>renderHeader</code> añade una ayuda a la cabecera, <code>toolbar</code>{' '}
                      suma el botón de la app junto al de exportar y <code>renderEmpty</code>{' '}
                      escribe el vacío con un enlace (activa «Sin datos»).
                    </p>
                    <DataTable
                      columns={CUSTOM_TABLE_COLUMNS}
                      rows={empty ? [] : CUSTOM_TABLE_ROWS}
                      loading={loading}
                      caption="Oficinas"
                      exportFileName="oficinas"
                      onRowClick={onOfficeRow}
                      renderCell={{
                        office: (_value, row) => (
                          <button
                            type="button"
                            className="cell-button"
                            onClick={() => onOfficeDetail(row)}
                          >
                            Ver detalle
                          </button>
                        ),
                      }}
                      renderHeader={{
                        records: (text) => (
                          <span title="Actas emitidas en el período">{text} ⓘ</span>
                        ),
                      }}
                      toolbar={
                        <button type="button" className="cell-button" onClick={onExcelClick}>
                          Descargar Excel
                        </button>
                      }
                      renderEmpty={(text) => (
                        <>
                          {text} · <a href="#/playground/custom">Ver todas las oficinas</a>
                        </>
                      )}
                    />
                  </div>
                  <div>
                    <h3 className="card__subtitle">Tooltip y leyenda con tu texto</h3>
                    <p className="hint">
                      <code>renderTooltip</code> arma el cuerpo del tooltip (la caja, la posición y
                      el acceso siguen siendo de la librería) y <code>renderLegendItem</code>{' '}
                      escribe cada ítem con su parte del total; el interruptor de la serie sigue
                      funcionando.
                    </p>
                    <BarChart
                      {...common}
                      categories={RECORDS_BY_REQUEST.categories}
                      series={empty ? NO_DATA : RECORDS_BY_REQUEST.series}
                      height={220}
                      label="Actas por día y tipo de solicitud"
                      categoryHeader="Día"
                      renderTooltip={(state) => (
                        <div>
                          <strong>{state.title}</strong>
                          <div>Parte del total = {dayShare(state.title)}</div>
                        </div>
                      )}
                      renderLegendItem={(item) =>
                        `${item.name} · ${seriesShare.get(item.name) ?? '—'}`
                      }
                    />
                  </div>
                  <div>
                    <h3 className="card__subtitle">Anillo con centro de dos líneas</h3>
                    <p className="hint">
                      <code>renderCenter</code> recibe el texto ya formateado y escribe el centro a
                      su manera: el valor arriba y una nota debajo.
                    </p>
                    <RingChart
                      items={empty ? [] : RINGS}
                      loading={loading}
                      centerLabel="Avance"
                      centerValue={0.91}
                      size={170}
                      label="Atención nacional"
                      onRingClick={onRingClick}
                      renderCenter={(text) => (
                        <>
                          <strong>{text}</strong>
                          <br />
                          <small>actas cerradas</small>
                        </>
                      )}
                    />
                  </div>
                </div>
              </section>
              <section className="card">
                <h2>Los textos de tu app, en un solo lugar</h2>
                <p className="hint">
                  Todo lo que la librería escribe sola (botones, paginador, nombres accesibles,
                  chips del período) sale de un diccionario, <code>KcTexts</code>. Este bloque lo
                  pasa al inglés con <code>{'<KaiChartsProvider config={{ texts }}>'}</code>; el
                  resto de la página sigue en español.
                </p>
                <KaiChartsProvider config={{ locale: 'en-US', texts: EN_TEXTS }}>
                  <div className="stack">
                    <PeriodPicker
                      value={enPeriod}
                      today={DEMO_TODAY}
                      onValueChange={({ from, to }) => setEnPeriod({ from, to })}
                    />
                    <DataTable
                      columns={EN_OFFICE_COLUMNS}
                      rows={empty ? [] : OFFICE_ROWS}
                      pageSize={5}
                      exportFileName="offices"
                      stickyColumns={1}
                      caption="Offices"
                      loading={loading}
                    />
                  </div>
                </KaiChartsProvider>
              </section>
            </div>
          )}
        </section>

        <nav className="pager" aria-label="Anterior y siguiente">
          {prevPage ? (
            <a className="pager__prev" href={`#/vitrina/${prevPage.id}`} rel="prev">
              ‹ {prevPage.title}
            </a>
          ) : (
            <span className="pager__spacer" />
          )}
          <span className="pager__position">
            {pageIndex + 1} de {SHOWCASE_PAGES.length}
          </span>
          {nextPage ? (
            <a className="pager__next" href={`#/vitrina/${nextPage.id}`} rel="next">
              {nextPage.title} ›
            </a>
          ) : (
            <span className="pager__spacer" />
          )}
        </nav>
      </main>

      <footer className="status" aria-live="polite">
        {lastEvent ? (
          <>
            Último clic: <strong>{lastEvent.label}</strong> · {lastEvent.source} = {lastEvent.value}
          </>
        ) : (
          <>
            Haz clic (o Enter/Espacio con el teclado) sobre una barra, un punto, un estado, un
            anillo, una fila o un día para ver los eventos <code>onBarClick</code> /{' '}
            <code>onPointClick</code> / <code>onRegionClick</code> / <code>onItemClick</code> /{' '}
            <code>onRowClick</code> / <code>onDayClick</code> / <code>onStepClick</code> /{' '}
            <code>onCellClick</code>.
          </>
        )}
      </footer>
    </>
  );
}
