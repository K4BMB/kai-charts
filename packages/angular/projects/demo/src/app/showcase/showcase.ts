import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertItem,
  AlertSelectEvent,
  CalendarDayView,
  ChartPointEvent,
  DataTableRow,
  FunnelStep,
  ItemClickEvent,
  KcFunnelChart,
  KcAlertList,
  KcBarChart,
  KcDataTable,
  KcFooter,
  KcIcon,
  KcKpiCard,
  KcLineChart,
  type VisibleRange,
  KcMonthCalendar,
  KcPeriodPicker,
  KcProgressList,
  KcRankingList,
  KcRankingTable,
  KcRingChart,
  KcScatterChart,
  KcStateMap,
  KcTimetable,
  type TimetableEventClick,
  KcPensumGrid,
  type PensumSubjectClick,
  KcCohortMatrix,
  KcVenezuelaMap,
  KcWaterfallChart,
  MapDatum,
  MapRegionClickEvent,
  MonthChangeEvent,
  PeriodChange,
  PeriodPreset,
  PeriodValue,
  ProgressItem,
  RankingItem,
  RegionMapGeometry,
  RingItem,
  STATE_MAPS,
  SortChangeEvent,
  TableRow,
  WaterfallStepEvent,
  loadStateMap,
  DataTableExportEvent,
  KcGaugeChart,
  type GaugeClickEvent,
  KcHeatmap,
  type HeatmapCellEvent,
  ChartAnnotation,
  KcCellTpl,
  KcCenterTpl,
  KcEmptyTpl,
  KcHeaderTpl,
  KcLegendItemTpl,
  KcToolbarTpl,
  KcTooltipTpl,
  ScatterPointEvent,
  TooltipState,
  type PeriodShortcut,
  type TooltipRowsFn,
} from 'kai-charts';
import {
  AGE_RANGE,
  NINETY_DAYS,
  NINETY_DAYS_LINE,
  ARRIVAL_SEQUENCE as ALL_STATES,
  CUMULATIVE_DAYS,
  CUMULATIVE_GOAL,
  CUMULATIVE_SERIES,
  KPI_SPARK,
  KPI_TARGET,
  MAP_SCALE_STEPS,
  WEEK_NOTES,
  CALENDAR_EVENTS,
  CALENDAR_KINDS,
  CITIZENS_BY_STATE,
  ARRIVAL_SEQUENCE,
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
  SCATTER_Y_TICKS,
  CUSTOM_COLUMNS,
  CUSTOM_ROWS,
  CHANNEL_BY_DAY,
  HEATMAP_CATEGORIES,
  HEATMAP_HOURS,
  HEATMAP_RETURNS,
  HEATMAP_STATUS,
  JORNADA_SHORTCUT,
  TIME_MINUTES,
  TIME_STEPS,
  WEEKDAYS_2W,
  WEEKDAY_DATES,
  WEEKDAY_PROCEDURES,
  kmByPeriod,
  STACKED_KPIS,
  APPROVAL_BY_PERIOD,
  CAREERS_ENROLMENT,
  COHORT_AVERAGES,
  COHORT_TREND,
  INDEX_BY_STUDENT,
  WEEK_CLASSES,
  PENSUM_SEMESTERS,
  PENSUM_SUBJECTS,
  RETENTION_COHORTS,
  RETENTION_PERIODS,
  COHORT_STATUS,
  STATUS_SHAPES,
  MINIMUM_GRADE,
  TIMETABLE_BLOCKS,
  TODAY_ALERTS,
} from '../sample-data';
import { KpiIcon } from './kpi-icon';
import { EnglishTexts } from './english-texts';
import { SoftThemeSample, ThemeSample } from './theme-sample';
import { SHOWCASE_PAGES, normalizePage } from './pages';

/** What the footer shows after a click on a bar, a point, a ring, a region, a row or a day. */
interface LastClick {
  category: string;
  series: string;
  value: number | string;
}

/** Interval of the "data arrival" simulation of the map, in ms. */
const ARRIVAL_INTERVAL = 400;
/** Delay before the simulation starts by itself after the page shows up, in ms. */
const ARRIVAL_DELAY = 800;

/** Minutes with one decimal (median and p90 of the work time per step). */
const MINUTES = new Intl.NumberFormat('es-VE', { maximumFractionDigits: 1 });
/** Whole percent for the custom tooltip and legend of the «Personalizada» card. */
const SHARE = new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 0 });
/** Percentage points already in 0–100 (returns matrix). */
const PERCENT_POINTS = new Intl.NumberFormat('es-VE', { maximumFractionDigits: 1 });

@Component({
  selector: 'app-showcase',
  imports: [
    RouterLink,
    EnglishTexts,
    ThemeSample,
    SoftThemeSample,
    KcBarChart,
    KcDataTable,
    KcKpiCard,
    KcIcon,
    KcFooter,
    KcLineChart,
    KcMonthCalendar,
    KcPeriodPicker,
    KcProgressList,
    KcRankingList,
    KcRankingTable,
    KcRingChart,
    KcStateMap,
    KcTimetable,
    KcPensumGrid,
    KcCohortMatrix,
    KcVenezuelaMap,
    KcWaterfallChart,
    KcFunnelChart,
    KcAlertList,
    KcGaugeChart,
    KcScatterChart,
    KcHeatmap,
    KcCellTpl,
    KcHeaderTpl,
    KcToolbarTpl,
    KcEmptyTpl,
    KcTooltipTpl,
    KcLegendItemTpl,
    KcCenterTpl,
    KpiIcon,
  ],
  templateUrl: './showcase.html',
  styleUrl: './showcase.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Showcase {
  /**
   * `:page` of `#/vitrina/:page` (route input binding). The route is the same for every page, so
   * the router reuses this instance: the toggles and every card state survive a page change.
   */
  readonly page = input<string>();

  protected readonly pages = SHOWCASE_PAGES;
  /** Position of the current page; an unknown or missing `page` shows the first one. */
  protected readonly index = computed(() => {
    const id = normalizePage(this.page());
    return SHOWCASE_PAGES.findIndex((p) => p.id === id);
  });
  protected readonly current = computed(() => SHOWCASE_PAGES[this.index()]);
  protected readonly previous = computed(() => SHOWCASE_PAGES[this.index() - 1] ?? null);
  protected readonly next = computed(() => SHOWCASE_PAGES[this.index() + 1] ?? null);

  protected readonly loading = signal(false);
  protected readonly empty = signal(false);
  protected readonly showTable = signal(false);
  protected readonly lastClick = signal<LastClick | null>(null);

  protected readonly kpis = KPIS;
  protected readonly density = DENSITY;
  protected readonly citizensByState = CITIZENS_BY_STATE;
  /** Top 5 for the gradient list card. */
  protected readonly citizensTop = CITIZENS_BY_STATE.slice(0, 5);
  protected readonly lineSample = LINE_SAMPLE;
  protected readonly rings = RINGS;
  protected readonly gaugeBands = GAUGE_BANDS;
  protected readonly gaugeTarget = GAUGE_TARGET;
  protected readonly compactKpis = KPIS.slice(0, 3);
  protected readonly stackedKpis = STACKED_KPIS;
  protected readonly densityTop = DENSITY.slice(0, 3);
  protected readonly todayAlerts: AlertItem[] = TODAY_ALERTS;
  /** «Por severidad» switch of the alert card. */
  protected readonly alertsBySeverity = signal(false);
  protected readonly calendarKinds = CALENDAR_KINDS;
  protected readonly calendarEvents = CALENDAR_EVENTS;
  protected readonly tableColumns = RANKING_TABLE_COLUMNS;
  protected readonly tableRows = RANKING_TABLE_ROWS;
  protected readonly byType = PROCEDURES_BY_TYPE;
  protected readonly byTypePhase1 = PROCEDURES_BY_TYPE_PHASE_1;
  protected readonly byDay = PROCEDURES_BY_DAY;
  protected readonly syncState = SYNC_STATE;
  protected readonly ageRange = AGE_RANGE;
  protected readonly monthlyVariation = MONTHLY_VARIATION;
  protected readonly processSteps = PROCESS_STEPS;
  protected readonly noSteps: FunnelStep[] = [];
  protected readonly recordsByMonth = RECORDS_BY_MONTH;
  protected readonly minutesByStep = MINUTES_BY_STEP;
  protected readonly minutesP90 = MINUTES_P90;
  protected readonly minutesFormat = (value: number) => `${MINUTES.format(value)} min`;
  protected readonly recordsPerPerson = RECORDS_PER_PERSON;
  protected readonly goalLines = GOAL_LINES;
  protected readonly records90 = RECORDS_90_DAYS;
  protected readonly endValues = END_VALUES;
  protected readonly officeColumns = OFFICE_COLUMNS;
  protected readonly officeRows = OFFICE_ROWS;
  protected readonly officeSearchColumns = OFFICE_SEARCH_COLUMNS;
  /** C20: 90 days for the scrollable axis and the range in view. */
  protected readonly ninety = NINETY_DAYS;
  protected readonly ninetyLine = NINETY_DAYS_LINE;
  protected readonly ninetyRange = signal<VisibleRange | null>(null);
  /** C18: the office chosen in the table; the bar chart dims the others. */
  protected readonly selectedOffice = signal<string | null>(null);
  protected readonly officeBars = {
    categories: OFFICE_ROWS.map((r) =>
      String(r['oficina']).replace(/^(Unidad de |Oficina |Registro Civil )/, ''),
    ),
    series: [{ name: 'Recibidas', data: OFFICE_ROWS.map((r) => Number(r['recibidas'])) }],
  };
  protected readonly selectedOfficeIndex = computed(() => {
    const key = this.selectedOffice();
    const i = OFFICE_ROWS.findIndex((r) => r['id'] === key);
    return i >= 0 ? i : null;
  });
  protected readonly selectedOfficeLabel = computed(() => {
    const i = this.selectedOfficeIndex();
    return i === null ? '' : this.officeBars.categories[i];
  });
  protected selectOfficeByIndex(index: number | null): void {
    this.selectedOffice.set(index === null ? null : String(OFFICE_ROWS[index]['id']));
  }
  /** What the app received from the export button (`exportMode="event"`). */
  protected readonly exportSummary = signal('ninguna todavía');
  protected readonly balanceSteps = BALANCE_STEPS;
  protected readonly balanceData = BALANCE_DATA;
  protected readonly balanceTotals = BALANCE_TOTALS;
  protected readonly catalogStates = CATALOG_STATES;
  protected readonly dictionaryColumns = DICTIONARY_COLUMNS;
  protected readonly dictionaryRows = DICTIONARY_ROWS;
  protected readonly todayPartial = TODAY_PARTIAL;
  protected readonly todayPartialFrom = TODAY_PARTIAL_FROM;
  protected readonly todayPartialLabel = TODAY_PARTIAL_LABEL;
  protected readonly journeyPerformance = JOURNEY_PERFORMANCE;
  protected readonly journeyProgress = JOURNEY_PROGRESS;
  protected readonly oneDecimal: Intl.NumberFormatOptions = { maximumFractionDigits: 1 };
  /** What the last click on the catalog map returned in `datum`. */
  protected readonly catalogClick = signal('ninguno');
  protected readonly distance = DISTANCE_CHECK;
  protected readonly distanceBand = DISTANCE_BAND;
  /** Trips outside the band, from `outsideChange`. */
  protected readonly outsideTrips = signal<string[]>([]);
  /** Report: rolling presets, a compact axis for the waterfall and «Bs» for bolívares. */
  protected readonly reportPresets: PeriodPreset[] = [
    'week',
    'fortnight',
    'month',
    'last30',
    'last90',
    'quarter',
    'year',
    'custom',
  ];
  protected readonly compactUsd: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  };
  protected readonly currencyLabels: Record<string, string> = { VES: 'Bs' };
  protected readonly minutes: Intl.NumberFormatOptions = { maximumFractionDigits: 1 };
  protected readonly noData = NO_DATA;
  // 0.18: forecast, annotations, KPI trend and goal, map scale
  protected readonly cumulativeDays = CUMULATIVE_DAYS;
  protected readonly cumulativeSeries = CUMULATIVE_SERIES;
  protected readonly cumulativeGoal = CUMULATIVE_GOAL;
  protected readonly weekNotes = WEEK_NOTES;
  protected readonly kpiSpark = KPI_SPARK;
  protected readonly kpiTarget = KPI_TARGET;
  protected readonly mapScaleSteps = MAP_SCALE_STEPS;
  /** Every state with a value, for the stepped-scale card (the arrival demo starts empty). */
  protected readonly citizensMap = ALL_STATES;
  protected readonly rankingTableColumns = RANKING_TABLE_COLUMNS;
  protected readonly rankingTableRows = RANKING_TABLE_ROWS;
  protected readonly percent: Intl.NumberFormatOptions = {
    style: 'percent',
    maximumFractionDigits: 0,
  };
  // 0.19: scatter chart and template directives
  protected readonly scatterSeries = SCATTER_SERIES;
  protected readonly scatterTicks = SCATTER_Y_TICKS;
  protected readonly customColumns = CUSTOM_COLUMNS;
  protected readonly customRows = CUSTOM_ROWS;
  protected readonly channelByDay = CHANNEL_BY_DAY;
  /** What the consumer's own buttons of the «Personalizada» card did last. */
  protected readonly customAction = signal('ninguna todavía');
  // 0.20: heatmap
  protected readonly heatmapCategories = HEATMAP_CATEGORIES;
  protected readonly heatmapStatus = HEATMAP_STATUS;
  protected readonly heatmapHours = HEATMAP_HOURS;
  protected readonly heatmapReturns = HEATMAP_RETURNS;
  /** Percentage points of the returns matrix (`12%`), not a proportion. */
  protected readonly percentPoints = (value: number) => `${PERCENT_POINTS.format(value)}%`;
  // 0.27: academic extensions (SCA R1–R11)
  protected readonly careers = CAREERS_ENROLMENT;
  protected readonly cohortAverages = COHORT_AVERAGES;
  protected readonly approval = APPROVAL_BY_PERIOD;
  protected readonly cohortTrend = COHORT_TREND;
  protected readonly minimumGrade = MINIMUM_GRADE;
  protected readonly timetable = TIMETABLE_BLOCKS;
  protected readonly indexByStudent = INDEX_BY_STUDENT;
  /** «Horario semanal con choques»: 9 classes over 6 days; `now` is fixed so screenshots agree. */
  protected readonly weekClasses = WEEK_CLASSES;

  /** «Pensum con prelaciones»: 6 semesters, 21 subjects; the highlighted code survives a page change. */
  protected readonly pensumSemesters = PENSUM_SEMESTERS;
  protected readonly pensumSubjects = PENSUM_SUBJECTS;
  protected readonly pensumPath = signal<string | null>(null);
  /** «Retención por cohorte»: 8 cohorts, 8 periods, a triangle; the clicked cell goes to its status line. */
  protected readonly retentionCohorts = RETENTION_COHORTS;
  protected readonly retentionPeriods = RETENTION_PERIODS;
  protected readonly cohortCell = signal<string | null>(null);
  protected readonly cohortStatus = COHORT_STATUS;
  protected readonly statusShapes = STATUS_SHAPES;
  protected readonly twoDecimals: Intl.NumberFormatOptions = {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  };
  /** Funnel of the printable card (R5): students per stage of the semester. */
  protected readonly academicSteps: FunnelStep[] = [
    { label: 'Inscritos', value: 1964 },
    { label: 'Cursando', value: 1710 },
    { label: 'Evaluados', value: 1522 },
    { label: 'Aprobados', value: 1188 },
  ];

  /** Map data: starts EMPTY (all grey) and grows while the arrival simulation runs. */
  protected readonly mapData = signal<MapDatum[]>([]);
  protected readonly simulating = signal(false);
  private arrivalTimer: ReturnType<typeof setInterval> | null = null;
  private autoStartTimer: ReturnType<typeof setTimeout> | null = null;

  /** State map card: the 26 states for the picker, the chosen one, its geometry and its data. */
  protected readonly stateOptions = STATE_MAPS;
  protected readonly stateId = signal('VE-V');
  protected readonly stateGeometry = signal<RegionMapGeometry | null>(null);
  protected readonly stateData = signal<MapDatum[]>([]);
  protected readonly stateSimulating = signal(false);
  private stateTimer: ReturnType<typeof setInterval> | null = null;
  private stateStartTimer: ReturnType<typeof setTimeout> | null = null;
  /** Request token: a quick change of state makes the previous chunk's response stale. */
  private stateRequest = 0;

  /** Controlled sort of the ranking table (updated on `sortChange`). */
  protected readonly sortBy = signal('procedures');
  protected readonly sortDirection = signal<'desc' | 'asc'>('desc');
  /** Controlled month of the calendar (updated on `monthChange`). */
  protected readonly year = signal(2026);
  protected readonly month = signal(10);

  /** Report card: the period filters the trips; the waterfall bridges the period's result. */
  protected readonly reportPeriod = signal<PeriodValue>(REPORT_PERIOD_START);
  protected readonly report = computed(() => reportFor(this.reportPeriod()));
  protected readonly reportColumns = REPORT_COLUMNS;
  protected readonly waterfallSteps = WATERFALL_STEPS;
  /** "Today" inside the demo data, so the preset chips land on days with trips. */
  protected readonly demoToday = DEMO_TODAY;

  /* «Fechas, pasos y detalle» (0.21). */
  /** Period card: chips counted from today, an own shortcut and bounds on the data. */
  protected readonly recentPresets: PeriodPreset[] = [
    'today',
    'yesterday',
    'last7',
    'month',
    'custom',
  ];
  protected readonly jornada: PeriodShortcut[] = [JORNADA_SHORTCUT];
  protected readonly recentMin = '2026-10-01';
  /** Starts on today and is written back on every change. */
  protected readonly recentPeriod = signal<PeriodValue>({ from: DEMO_TODAY, to: DEMO_TODAY });
  /** What the period filters: km of the demo trips per day, week or month. */
  protected readonly recentPreview = computed(() => kmByPeriod(this.recentPeriod()));
  protected readonly recentKm = computed(() =>
    new Intl.NumberFormat('es-VE').format(this.recentPreview().km),
  );
  /** Horizontal waterfall: 12 long step names and the total in the last row. */
  protected readonly timeSteps = TIME_STEPS;
  protected readonly timeMinutes = TIME_MINUTES;
  protected readonly timeTotals = [12];
  /** The es-VE number plus « min». */
  protected readonly timeFormat = (value: number) =>
    `${new Intl.NumberFormat('es-VE').format(value)} min`;
  /** Two «lun» in one line: the «Fecha» row comes from the point index. */
  protected readonly weekdays = WEEKDAYS_2W;
  protected readonly weekdaySeries = WEEKDAY_PROCEDURES;
  protected readonly weekdayRows: TooltipRowsFn = ({ rows, index }) => [
    ...rows,
    { name: 'Fecha', value: WEEKDAY_DATES[index ?? 0] },
  ];

  constructor() {
    // A new page starts at the top, as a new document would (not on the first render).
    let firstRender = true;
    effect(() => {
      this.current();
      if (firstRender) {
        firstRender = false;
        return;
      }
      untracked(() => {
        if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
      });
    });
    // The map starts grey and fills in by itself shortly after the page shows up: that is the
    // behaviour this component exists for, so the visitor sees it without clicking anything.
    this.autoStartTimer = setTimeout(() => this.simulateArrival(), ARRIVAL_DELAY);
    this.selectState(this.stateId());
    inject(DestroyRef).onDestroy(() => {
      this.stopSimulation();
      this.stopStateSimulation();
      if (this.autoStartTimer !== null) clearTimeout(this.autoStartTimer);
      if (this.stateStartTimer !== null) clearTimeout(this.stateStartTimer);
    });
  }

  /**
   * Loads the chosen state's geometry (one lazy chunk, cached by the core) and restarts the
   * municipality arrival once it is there: the host passes `[geometry]` so the component renders
   * synchronously instead of showing its own skeleton twice.
   */
  protected selectState(id: string): void {
    this.stateId.set(id);
    this.stopStateSimulation();
    this.stateData.set([]);
    this.stateGeometry.set(null);
    const request = ++this.stateRequest;
    loadStateMap(id).then((geometry) => {
      if (request !== this.stateRequest) return;
      this.stateGeometry.set(geometry);
      this.stateStartTimer = setTimeout(() => this.simulateStateArrival(), ARRIVAL_DELAY);
    });
  }

  /** Fills the municipalities one every 400 ms, in geometry order, with deterministic values. */
  protected simulateStateArrival(): void {
    this.stopStateSimulation();
    const geometry = this.stateGeometry();
    if (!geometry) return;
    this.stateData.set([]);
    const pending = geometry.regions.map((region, i) => ({
      id: region.id,
      value: 300 + ((i * 157) % 2500),
    }));
    this.stateSimulating.set(true);
    this.stateTimer = setInterval(() => {
      const next = pending.shift();
      if (next) this.stateData.update((data) => [...data, next]);
      if (pending.length === 0) this.stopStateSimulation();
    }, ARRIVAL_INTERVAL);
  }

  /** Stops the municipality arrival and leaves the state map grey again. */
  protected resetStateMap(): void {
    this.stopStateSimulation();
    this.stateData.set([]);
  }

  private stopStateSimulation(): void {
    if (this.stateTimer !== null) {
      clearInterval(this.stateTimer);
      this.stateTimer = null;
    }
    if (this.stateStartTimer !== null) {
      clearTimeout(this.stateStartTimer);
      this.stateStartTimer = null;
    }
    this.stateSimulating.set(false);
  }

  /** Replays the arrival: empties the map and adds one state every 400 ms until all 25 have a value. */
  protected simulateArrival(): void {
    this.stopSimulation();
    this.mapData.set([]);
    const pending = [...ARRIVAL_SEQUENCE];
    this.simulating.set(true);
    this.arrivalTimer = setInterval(() => {
      const next = pending.shift();
      if (next) this.mapData.update((data) => [...data, next]);
      if (pending.length === 0) this.stopSimulation();
    }, ARRIVAL_INTERVAL);
  }

  /** Stops the simulation and leaves the map grey again. */
  protected resetMap(): void {
    this.stopSimulation();
    this.mapData.set([]);
  }

  private stopSimulation(): void {
    if (this.arrivalTimer !== null) {
      clearInterval(this.arrivalTimer);
      this.arrivalTimer = null;
    }
    this.simulating.set(false);
  }

  protected onPointClick(event: ChartPointEvent): void {
    this.lastClick.set(event);
  }

  protected onDensityClick({ item }: ItemClickEvent<ProgressItem>): void {
    this.lastClick.set({ category: item.label, series: 'Densidad', value: item.value });
  }

  protected onAlertSelect({ datum }: AlertSelectEvent): void {
    this.lastClick.set({ category: datum.title, series: 'Alerta', value: datum.count ?? '—' });
  }

  protected onRankingClick({ item }: ItemClickEvent<RankingItem>): void {
    this.lastClick.set({ category: item.label, series: 'Ciudadanos', value: item.value });
  }

  /** A click on a state of the national map drills down into it on the state map below. */
  protected onRegionClick(event: MapRegionClickEvent): void {
    this.lastClick.set({ category: event.name, series: 'Ciudadanos', value: event.value ?? 0 });
    if (event.id !== this.stateId()) this.selectState(event.id);
  }

  protected onMunicipalityClick(event: MapRegionClickEvent): void {
    this.lastClick.set({
      category: event.code ? `${event.name} (${event.code})` : event.name,
      series: 'Ciudadanos',
      value: event.value ?? 0,
    });
  }

  protected onAnnotation({ item, index }: ItemClickEvent<ChartAnnotation>): void {
    this.lastClick.set({ category: `Nota ${index + 1}`, series: item.label, value: index });
  }

  protected onRingClick({ item }: ItemClickEvent<RingItem>): void {
    this.lastClick.set({ category: item.name, series: 'Atención nacional', value: item.value });
  }

  protected onCohortClick({ rowLabel, colLabel, value }: HeatmapCellEvent): void {
    const pct = value === null ? 'sin dato' : `${Math.round(value)} %`;
    this.cohortCell.set(`Cohorte ${rowLabel} · ${colLabel} · ${pct}`);
    this.lastClick.set({ category: `${rowLabel} · ${colLabel}`, series: 'Retención', value: pct });
  }

  protected onSubjectClick({ datum }: PensumSubjectClick): void {
    this.lastClick.set({
      category: `${datum.code} · ${datum.name}`,
      series: 'Pensum',
      value: datum.grade ?? datum.status,
    });
  }

  protected onTimetableClick({ datum }: TimetableEventClick): void {
    this.lastClick.set({
      category: datum.title,
      series: datum.group ?? 'Horario',
      value: `${datum.start}–${datum.end}`,
    });
  }

  protected onScatterClick({ series, point, index }: ScatterPointEvent): void {
    this.lastClick.set({
      category: `${series.name} · punto ${index + 1}`,
      series: 'Horas',
      value: point.y,
    });
  }

  /** Share of the massive channel in the day of the tooltip (`Parte del total = 99%`). */
  protected channelShare(state: TooltipState): string {
    const i = CHANNEL_BY_DAY.categories.indexOf(state.title);
    const values = CHANNEL_BY_DAY.series.map((s) => Number(s.data[i] ?? 0));
    const total = values.reduce((a, b) => a + b, 0);
    return total ? SHARE.format(values[0] / total) : '—';
  }

  /** `Masivo · 99%`: the series' share of the whole week. */
  protected channelLegend(name: string, index: number): string {
    const totals = CHANNEL_BY_DAY.series.map((s) =>
      s.data.reduce<number>((sum, v) => sum + Number(v ?? 0), 0),
    );
    const all = totals.reduce((a, b) => a + b, 0);
    return `${name} · ${SHARE.format(all ? totals[index] / all : 0)}`;
  }

  protected customDetail(row: DataTableRow): void {
    this.customAction.set(`Ver detalle · ${String(row['office'])}`);
  }

  protected customExcel(): void {
    this.customAction.set('Descargar Excel');
  }

  protected onCustomRowClick({ item }: ItemClickEvent<DataTableRow>): void {
    this.lastClick.set({
      category: String(item['office']),
      series: 'Oficina',
      value: Number(item['records']),
    });
  }

  /** A cell of the balance matrix: `Estación 4 · 8 dic` and the category it shows. */
  protected onHeatmapClick({ rowLabel, colLabel, category, value }: HeatmapCellEvent): void {
    this.lastClick.set({
      category: `${rowLabel} · ${colLabel}`,
      series: 'Cuadre',
      value: category?.label ?? value ?? 'sin dato',
    });
  }

  protected onGaugeClick({ value, band }: GaugeClickEvent): void {
    this.lastClick.set({
      category: 'Medidor',
      series: band?.label ?? '—',
      value: value ?? 'sin dato',
    });
  }

  protected onPeriodChange({ from, to }: PeriodChange): void {
    this.reportPeriod.set({ from, to });
  }

  protected onTripClick({ item }: ItemClickEvent<DataTableRow>): void {
    this.lastClick.set({
      category: String(item['route']),
      series: 'Viaje',
      value: String(item['id']),
    });
  }

  /** `regionClick` brings the consumer's own object (`datum`), catalog id included. */
  protected onCatalogClick(event: MapRegionClickEvent): void {
    this.catalogClick.set(
      event.datum
        ? `datum.id = «${event.datum.id}» · ${event.datum.value}`
        : `${event.name}, sin dato (datum = undefined)`,
    );
    this.lastClick.set({ category: event.name, series: 'Catálogo', value: event.value ?? 0 });
  }

  protected onOutsideChange(indexes: number[]): void {
    this.outsideTrips.set(indexes.map((i) => DISTANCE_CHECK.categories[i]));
  }

  protected onFunnelClick({ item }: ItemClickEvent<FunnelStep>): void {
    this.lastClick.set({ category: item.label, series: 'Etapas', value: item.value ?? 'sin dato' });
  }

  protected onStepClick(step: WaterfallStepEvent): void {
    this.lastClick.set({
      category: step.category,
      series: 'Resultado',
      value: step.value ?? 'sin dato',
    });
  }

  protected onRecentChange({ from, to }: PeriodChange): void {
    this.recentPeriod.set({ from, to });
  }

  protected onTimeStepClick(step: WaterfallStepEvent): void {
    this.lastClick.set({
      category: step.category,
      series: 'Minutos',
      value: step.value ?? 'sin dato',
    });
  }

  protected onSortChange({ key, direction }: SortChangeEvent): void {
    this.sortBy.set(key);
    this.sortDirection.set(direction);
  }

  protected onRowClick({ item }: ItemClickEvent<TableRow>): void {
    const procedures = item.values['procedures'];
    this.lastClick.set({
      category: item.label,
      series: 'Unidad móvil',
      value: typeof procedures === 'number' ? procedures : 0,
    });
  }

  protected onMonthChange({ year, month }: MonthChangeEvent): void {
    this.year.set(year);
    this.month.set(month);
  }

  protected onDayClick(day: CalendarDayView): void {
    this.lastClick.set({ category: day.iso, series: 'Día', value: day.events.length });
  }

  protected onExportRequest({ rows, sort }: DataTableExportEvent): void {
    const order = sort ? `ordenadas por ${sort.key} (${sort.direction})` : 'en el orden de entrada';
    this.exportSummary.set(`${rows.length} filas, ${order}`);
  }
}
