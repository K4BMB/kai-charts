import {
  AlertItem,
  BarMarker,
  CalendarEvent,
  CalendarKind,
  ChartSeries,
  DataTableColumn,
  DataTableRow,
  FunnelStep,
  MapDatum,
  PeriodValue,
  ProgressItem,
  RankingItem,
  ReferenceBand,
  ReferenceLine,
  RingItem,
  ScatterPoint,
  ScatterSeries,
  TableColumn,
  TimetableEvent,
  PensumSubject,
  CohortRow,
  TableRow,
  VENEZUELA_STATES,
  isoWeek,
  parseIsoDate,
  periodDays,
  toIsoDate,
  GaugeBand,
  GaugeTarget,
  HeatmapCategory,
  HeatmapRowGroup,
  type ChartAnnotation,
  type PeriodShortcut,
} from 'kai-charts';

export interface BarSample {
  categories: string[];
  series: ChartSeries[];
}

export type KpiIcon = 'calendar' | 'file' | 'users' | 'user-plus' | 'card' | 'alert';

export interface KpiSample {
  label: string;
  value: number | string;
  subtext?: string;
  trend?: number;
  invertTrend?: boolean;
  valueFormat?: Intl.NumberFormatOptions;
  icon: KpiIcon;
}

/** Indicadores de cabecera del tablero de jornadas. */
export const KPIS: KpiSample[] = [
  {
    label: 'Jornadas ejecutadas',
    value: 128,
    trend: 0.12,
    subtext: 'vs período anterior',
    icon: 'calendar',
  },
  { label: 'Actas emitidas / procesadas', value: 40415, subtext: 'en el período', icon: 'file' },
  { label: 'Ciudadanos atendidos', value: 31480, subtext: 'personas únicas', icon: 'users' },
  {
    label: 'Subregistro regularizado',
    value: 2946,
    subtext: 'personas formalizadas',
    icon: 'user-plus',
  },
  {
    label: 'Costo por trámite',
    value: 386.4,
    valueFormat: { style: 'currency', currency: 'VES', maximumFractionDigits: 2 },
    subtext: 'promedio operacional por acta',
    icon: 'card',
  },
  {
    label: 'Incidencias técnicas',
    value: 117,
    trend: -0.05,
    invertTrend: true,
    subtext: '0,9 por jornada',
    icon: 'alert',
  },
];

/** Atenciones por 1.000 habitantes; el semáforo (tone) lo decide el presenter. */
export const DENSITY: ProgressItem[] = [
  { label: 'Amazonas', value: 1.7, tone: 'danger', caption: 'Desatendida · 280 trámites' },
  { label: 'Delta Amacuro', value: 1.9, tone: 'danger', caption: 'Desatendida · 340 trámites' },
  { label: 'Bolívar', value: 4.1, tone: 'warning', caption: 'Cobertura baja · 2.340 trámites' },
  { label: 'Apure', value: 5.5, tone: 'warning', caption: 'Cobertura baja · 1.180 trámites' },
  {
    label: 'Miranda',
    value: 21.3,
    tone: 'success',
    caption: 'Cobertura adecuada · 6.840 trámites',
  },
];

/** «Alertas de hoy» del SCA: un feed priorizado (dos con enlace, una sin conteo). */
export const TODAY_ALERTS: AlertItem[] = [
  {
    id: 'notas-vencidas',
    severity: 'critical',
    title: 'Notas fuera de plazo',
    why: '28 secciones sin acta cerrada a 3 días del cierre',
    who: 'Control de estudios',
    count: 28,
    href: '#/vitrina/tablas',
  },
  {
    id: 'inasistencia',
    severity: 'attention',
    title: 'Inasistencia sostenida',
    why: 'Estudiantes con 3 o más faltas seguidas en la semana',
    who: 'Coordinación',
    count: 12,
  },
  {
    id: 'sin-docente',
    severity: 'attention',
    title: 'Secciones sin docente asignado',
    why: 'El horario del próximo lapso tiene huecos',
    who: 'Jefatura de cátedra',
    count: 4,
    href: '#/vitrina/fechas',
  },
  {
    id: 'sincronizacion',
    severity: 'notice',
    title: 'Sincronización con SICEU pendiente',
    why: 'Último corte exitoso hace 26 horas',
    who: 'Sistemas',
    count: null,
  },
  {
    id: 'solvencias',
    severity: 'notice',
    title: 'Solvencias por vencer',
    why: 'Vencen dentro de los próximos 7 días',
    who: 'Administración',
    count: 9,
  },
];

/** Ciudadanos atendidos por estado (últimos 6 meses). */
export const CITIZENS_BY_STATE: RankingItem[] = [
  { id: 'VE-V', label: 'Zulia', value: 5260 },
  { id: 'VE-M', label: 'Miranda', value: 4940 },
  { id: 'VE-A', label: 'Distrito Capital', value: 3830 },
  { id: 'VE-G', label: 'Carabobo', value: 3540 },
  { id: 'VE-K', label: 'Lara', value: 3390 },
  { id: 'VE-B', label: 'Anzoátegui', value: 2980 },
  { id: 'VE-F', label: 'Bolívar', value: 2340 },
];

/** Ciudadanos atendidos por estado para el mapa (12 de 25 regiones con datos). */
export const CITIZENS_MAP: MapDatum[] = [
  { id: 'VE-V', value: 5260 },
  { id: 'VE-M', value: 4940 },
  { id: 'VE-A', value: 3830 },
  { id: 'VE-G', value: 3540 },
  { id: 'VE-K', value: 3390 },
  { id: 'VE-B', value: 2980 },
  { id: 'VE-F', value: 2340 },
  { id: 'VE-D', value: 2210 },
  { id: 'VE-S', value: 1870 },
  { id: 'VE-L', value: 1420 },
  { id: 'VE-I', value: 1310 },
  { id: 'VE-N', value: 1190 },
];

/**
 * Order in which the showcase map receives its data: the ranked states first, then the rest with
 * a deterministic value below the Top 5, so the ranking list next to the map stays truthful.
 */
export const ARRIVAL_SEQUENCE: MapDatum[] = [
  ...CITIZENS_MAP,
  ...VENEZUELA_STATES.filter((state) => !CITIZENS_MAP.some((d) => d.id === state.id)).map(
    (state, i) => ({ id: state.id, value: 800 + ((i * 731) % 2200) }),
  ),
];

/** Ciudadanos atendidos por jornada: dos series mensuales para el gráfico de líneas. */
export const LINE_SAMPLE: BarSample = {
  categories: ['May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct'],
  series: [
    { name: 'Jornadas ejecutadas', data: [20, 22, 26, 24, 28, 31] },
    { name: 'Saldo fiscal', data: [48, 45, 43, 40, 38, 36] },
  ],
};

/** Atención nacional: anillos concéntricos (ratios). */
export const RINGS: RingItem[] = [
  { name: 'Saldo', value: 0.917 },
  { name: 'Emitidas', value: 0.942 },
  { name: 'Recibidas', value: 0.871 },
];

/** Bandas del medidor (semáforo): el centro escribe la de su valor. */
export const GAUGE_BANDS: GaugeBand[] = [
  { from: 0, to: 50, label: 'Bajo', tone: 'danger' },
  { from: 50, to: 80, label: 'Aceptable', tone: 'warning' },
  { from: 80, to: 100, label: 'Bueno', tone: 'success' },
];

/** Meta del medidor. */
export const GAUGE_TARGET: GaugeTarget = { value: 80, label: 'Meta' };

/** Tipos de evento del calendario de jornadas (leyenda y color de los puntos). */
export const CALENDAR_KINDS: CalendarKind[] = [
  { kind: 'done', name: 'Ejecutadas', tone: 'success' },
  { kind: 'pending', name: 'Pendientes', tone: 'info' },
  { kind: 'moved', name: 'Reprogramadas', tone: 'danger' },
];

/** Jornadas de octubre de 2026 (con dos días de septiembre visibles en la primera semana). */
export const CALENDAR_EVENTS: CalendarEvent[] = [
  { date: '2026-09-28', kind: 'done' },
  { date: '2026-09-30', kind: 'pending' },
  { date: '2026-10-02', kind: 'pending' },
  { date: '2026-10-05', kind: 'done', count: 2 },
  { date: '2026-10-07', kind: 'pending' },
  { date: '2026-10-09', kind: 'pending' },
  { date: '2026-10-12', kind: 'done' },
  { date: '2026-10-14', kind: 'pending' },
  { date: '2026-10-16', kind: 'pending' },
  { date: '2026-10-19', kind: 'done' },
  { date: '2026-10-21', kind: 'pending' },
  { date: '2026-10-23', kind: 'pending' },
  { date: '2026-10-23', kind: 'moved' },
  { date: '2026-10-26', kind: 'done' },
  { date: '2026-10-28', kind: 'pending' },
  { date: '2026-10-30', kind: 'pending' },
];

/** Columnas del ranking de eficiencia por unidad móvil. */
export const RANKING_TABLE_COLUMNS: TableColumn[] = [
  { key: 'procedures', header: 'Trámites', bar: true },
  { key: 'avg', header: 'Tiempo medio', format: (v: number) => `${v} min` },
  { key: 'days', header: 'Jornadas' },
];

/** Producción y tiempo medio de atención por unidad móvil. */
export const RANKING_TABLE_ROWS: TableRow[] = [
  {
    id: 'VE-V',
    label: 'Zulia',
    sublabel: 'UM-ZUL-02',
    values: { procedures: 4620, avg: 18, days: 14 },
  },
  {
    id: 'VE-K',
    label: 'Lara',
    sublabel: 'UM-LAR-04',
    values: { procedures: 4019, avg: 21, days: 11 },
  },
  {
    id: 'VE-G',
    label: 'Carabobo',
    sublabel: 'UM-CAR-04',
    values: { procedures: 4355, avg: 22, days: 11 },
  },
  {
    id: 'VE-M',
    label: 'Miranda',
    sublabel: 'UM-MIR-04',
    values: { procedures: 4290, avg: 23, days: 13 },
  },
  {
    id: 'VE-A',
    label: 'Dtto. Capital',
    sublabel: 'UM-DC-04',
    values: { procedures: 3980, avg: 27, days: 10 },
  },
];

/** Trámites por tipo (catálogo `journey_procedures`). */
export const PROCEDURES_BY_TYPE: BarSample = {
  categories: [
    'Nacimiento',
    'Nacimiento NNA',
    'Matrimonio',
    'Unión estable de hecho',
    'Defunción',
    'Reconocimiento',
    'Rectificación',
    'Inserción',
  ],
  series: [{ name: 'Trámites', data: [148, 36, 22, 9, 31, 12, 7, 4] }],
};

/** Fase 1: el catálogo existe pero todavía no hay actas (todo en 0, eje real). */
export const PROCEDURES_BY_TYPE_PHASE_1: BarSample = {
  categories: PROCEDURES_BY_TYPE.categories,
  series: [{ name: 'Trámites', data: [0, 0, 0, 0, 0, 0, 0, 0] }],
};

/** Trámites por día de jornada: registrados vs. sincronizados. */
export const PROCEDURES_BY_DAY: BarSample = {
  categories: ['Lun 26', 'Mar 27', 'Mié 28', 'Jue 29', 'Vie 30', 'Sáb 31', 'Dom 1'],
  series: [
    { name: 'Registrados', data: [42, 58, 61, 47, 39, 18, 4] },
    { name: 'Sincronizados', data: [42, 58, 55, 31, 12, 0, 0] },
  ],
};

/** Estado del outbox por entidad: apilado. */
export const SYNC_STATE: BarSample = {
  categories: ['Actas', 'Ciudadanos', 'Reportes de estación', 'Incidencias'],
  series: [
    { name: 'Enviados', data: [198, 240, 36, 5], color: '#16a34a' },
    { name: 'Pendientes', data: [51, 60, 11, 2], color: '#f59e0b' },
    { name: 'Vencidos', data: [3, 0, 2, 0], color: '#94a3b8' },
    { name: 'Con error', data: [2, 1, 0, 1], color: '#dc2626' },
  ],
};

/** Ciudadanos atendidos por rango de edad. */
export const AGE_RANGE: BarSample = {
  categories: ['0–4', '5–11', '12–17', '18–29', '30–44', '45–59', '60+'],
  series: [{ name: 'Ciudadanos', data: [184, 23, 15, 61, 49, 27, 12] }],
};

/** Variación mensual de trámites (valores negativos, formato porcentual). */
export const MONTHLY_VARIATION: BarSample = {
  categories: ['May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct'],
  series: [{ name: 'Variación', data: [0.12, -0.08, 0.05, 0.21, -0.03, 0.09] }],
};

export const NO_DATA: ChartSeries[] = [{ name: 'Trámites', data: [] }];

// ── Reporting pack (data table, waterfall, period picker) ─────────────────────────────────

const ROUTES = [
  'Caracas → Valencia',
  'Valencia → Barquisimeto',
  'Maracaibo → Coro',
  'Barcelona → Maturín',
  'Caracas → Puerto La Cruz',
  'Mérida → San Cristóbal',
];
const UNITS = ['A12BC3D', 'A45EF6G', 'A78HI9J', 'B01KL2M'];
/** Demo exchange rate used to bring bolívares into the USD waterfall. */
export const DEMO_VES_PER_USD = 40;

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * 36 trips over Oct–Dec 2026 (12 per month). Two October trips are billed in bolívares (the
 * revenue total of that month shows "—": mixed currencies); the last trips of December have no
 * revenue yet (`null`, never 0).
 */
export const REPORT_ROWS: DataTableRow[] = Array.from({ length: 36 }, (_, i) => {
  const month = 10 + Math.floor(i / 12);
  const day = 2 + (i % 12) * 2;
  const ves = month === 10 && i % 12 < 2;
  const pending = month === 12 && day >= 20;
  const revenue = pending ? null : ves ? 9000 + i * 150 : 300 + ((i * 53) % 400);
  const partner = 120 + ((i * 37) % 160);
  const fuel = 40 + ((i * 23) % 70);
  const tolls = 200 + ((i * 61) % 600);
  const revenueUsd = revenue === null ? null : ves ? revenue / DEMO_VES_PER_USD : revenue;
  return {
    id: `T-${String(i + 1).padStart(3, '0')}`,
    date: `2026-${month}-${String(day).padStart(2, '0')}`,
    route: ROUTES[i % ROUTES.length],
    unit: UNITS[i % UNITS.length],
    km: 180 + ((i * 97) % 420),
    revenue,
    currency: ves ? 'VES' : 'USD',
    partner,
    fuel,
    expenses: partner + fuel,
    tolls,
    margin:
      revenueUsd === null
        ? null
        : round2(((revenueUsd - partner - fuel - tolls / DEMO_VES_PER_USD) / revenueUsd) * 100),
    status: (i * 7) % 5 === 0 ? 'Sobre umbral' : 'En rango',
  };
});

export const REPORT_COLUMNS: DataTableColumn[] = [
  { key: 'date', header: 'Fecha', type: 'date' },
  { key: 'route', header: 'Ruta' },
  { key: 'unit', header: 'Unidad' },
  { key: 'km', header: 'Km', type: 'number', total: true },
  { key: 'revenue', header: 'Ingreso', type: 'money', currencyKey: 'currency', total: true },
  { key: 'expenses', header: 'Gastos', type: 'money', currency: 'USD', total: true },
  { key: 'tolls', header: 'Peajes', type: 'money', currency: 'VES', total: true },
  { key: 'margin', header: 'Margen', type: 'percent' },
  {
    key: 'status',
    header: 'Estado',
    type: 'badge',
    badgeColors: { 'En rango': 'success', 'Sobre umbral': 'danger' },
  },
];

/** Initial period of the report card: November 2026 (complete data). */
export const REPORT_PERIOD_START: PeriodValue = { from: '2026-11-01', to: '2026-11-30' };

export const WATERFALL_STEPS = ['Ingreso', 'Socio', 'Combustible', 'Peajes', 'Utilidad'];

/** Rows of a period and its USD result bridge (revenue / profit `null` while any is missing). */
export function reportFor(period: PeriodValue): {
  rows: DataTableRow[];
  waterfall: (number | null)[];
} {
  const rows = REPORT_ROWS.filter(
    (r) => String(r['date']) >= period.from && String(r['date']) <= period.to,
  );
  if (!rows.length) return { rows, waterfall: WATERFALL_STEPS.map(() => null) };
  const sum = (pick: (r: DataTableRow) => number) =>
    round2(rows.reduce((acc, r) => acc + pick(r), 0));
  const missingRevenue = rows.some((r) => r['revenue'] === null);
  const revenue = missingRevenue
    ? null
    : sum((r) =>
        r['currency'] === 'VES' ? Number(r['revenue']) / DEMO_VES_PER_USD : Number(r['revenue']),
      );
  const partner = sum((r) => Number(r['partner']));
  const fuel = sum((r) => Number(r['fuel']));
  const tolls = sum((r) => Number(r['tolls']) / DEMO_VES_PER_USD);
  return {
    rows,
    waterfall: [
      revenue,
      -partner,
      -fuel,
      -tolls,
      revenue === null ? null : round2(revenue - partner - fuel - tolls),
    ],
  };
}

/** Waterfall of the spec: revenue and profit not available yet. */
export const WATERFALL_PENDING = {
  categories: WATERFALL_STEPS,
  data: [null, -300, -60, -10, null] as (number | null)[],
};

/**
 * Demo "today" inside the sample data (Oct–Dec 2026): the period picker anchors its presets on
 * it, so Semana / Quincena / Mes… always land on days with trips, whatever the real date is.
 */
export const DEMO_TODAY = '2026-11-18';

const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sept',
  'oct',
  'nov',
  'dic',
];

export interface PeriodPreview {
  /** Size of each bar: one day (up to 16 days), one ISO week (up to 62) or one month. */
  bucket: 'día' | 'semana' | 'mes';
  categories: string[];
  series: ChartSeries[];
  trips: number;
  km: number;
}

/**
 * What a period filters, for the period sandbox of the playground: the km driven by the demo
 * trips per day, week or month of the range (zeros where there were no trips), the number of
 * trips and the total km.
 */
export function kmByPeriod(period: PeriodValue): PeriodPreview {
  const from = parseIsoDate(period.from);
  const days = periodDays(period);
  const rows = REPORT_ROWS.filter(
    (r) => String(r['date']) >= period.from && String(r['date']) <= period.to,
  );
  const km = rows.reduce((sum, r) => sum + Number(r['km']), 0);
  const bucket: PeriodPreview['bucket'] = days <= 16 ? 'día' : days <= 62 ? 'semana' : 'mes';
  const totals = new Map<string, number>();
  if (from) {
    const to = parseIsoDate(period.to)!;
    const years = from.getFullYear() !== to.getFullYear();
    for (let i = 0; i < days; i++) {
      const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
      const label =
        bucket === 'día'
          ? `${String(day.getDate()).padStart(2, '0')}/${String(day.getMonth() + 1).padStart(2, '0')}`
          : bucket === 'semana'
            ? `Sem ${isoWeek(day)}`
            : `${MONTHS_SHORT[day.getMonth()]}${years ? ` ${day.getFullYear()}` : ''}`;
      const dayKm = rows
        .filter((r) => r['date'] === toIsoDate(day))
        .reduce((sum, r) => sum + Number(r['km']), 0);
      totals.set(label, (totals.get(label) ?? 0) + dayKm);
    }
  }
  return {
    bucket,
    categories: [...totals.keys()],
    series: [{ name: 'Km', data: [...totals.values()] }],
    trips: rows.length,
    km,
  };
}

/**
 * Records by step of a review process (fictitious, round figures). Records that match on the
 * first two transcriptions skip the third one and the review room, so the last step is larger
 * than the one before it: a funnel must not assume values go down.
 */
export const PROCESS_STEPS: FunnelStep[] = [
  { label: 'Recibidas', value: 100_000 },
  { label: 'Verificación', value: 99_500 },
  { label: '1.ª transcripción', value: 95_000 },
  { label: '2.ª transcripción', value: 94_800 },
  { label: '3.ª transcripción (desempate)', value: 70_000 },
  { label: 'Sala Resolutoria', value: 46_000 },
  { label: 'Finalizadas', value: 58_000 },
];

/** Months that cross the year, as a phone-width axis shows them (rotated). */
export const RECORDS_BY_MONTH: BarSample = {
  categories: ['ago 2026', 'sep 2026', 'oct 2026', 'nov 2026', 'dic 2026', 'ene 2027', 'feb 2027'],
  series: [{ name: 'Actas', data: [8200, 9100, 10400, 9800, 7600, 8900, 9500] }],
};

/** Median minutes of work per step (fictitious): long names wrap into two lines. */
export const MINUTES_BY_STEP: BarSample = {
  categories: [
    'Verificación',
    '1.ª transcripción',
    '2.ª transcripción',
    '3.ª transcripción',
    'Sala Resolutoria',
  ],
  series: [{ name: 'Mediana', data: [0.8, 3.4, 3.4, 3.5, 2.7] }],
};

/** Records per person and day against a goal of 120 (fictitious): goal lines on bars and lines. */
export const RECORDS_PER_PERSON: BarSample = {
  categories: ['lun', 'mar', 'mié', 'jue', 'vie'],
  series: [{ name: 'Actas por persona', data: [95, 130, 110, 80, 125] }],
};
export const GOAL_LINES: ReferenceLine[] = [{ value: 120, label: 'Meta' }];

/** p90 of the minutes per step (fictitious), drawn as a mark over the median bar. */
export const MINUTES_P90: BarMarker[] = [
  { name: 'p90', data: [2.1, 8.0, 7.9, 9.2, 12.5], shape: 'diamond' },
];

/** 90 days of records (1 ago – 29 oct 2026, fictitious): a dense category axis. */
export const RECORDS_90_DAYS: BarSample = (() => {
  const months: [string, number][] = [
    ['ago', 31],
    ['sep', 30],
    ['oct', 29],
  ];
  const categories: string[] = [];
  const data: number[] = [];
  let i = 0;
  for (const [month, days] of months) {
    for (let d = 1; d <= days; d++, i++) {
      categories.push(`${d} ${month}`);
      // 1 ago 2026 is a Saturday: weekends dip.
      const weekend = (i + 5) % 7 >= 5;
      const base = 300 + 120 * Math.sin(i / 9);
      data.push(Math.round(weekend ? base * 0.35 : base + ((i * 37) % 60)));
    }
  }
  return { categories, series: [{ name: 'Actas', data }] };
})();

/**
 * GPS distance against the tabulated one per trip (fictitious): a ±10 % band around the
 * tabulated series; V-07 … V-09 are outside three trips in a row (a sustained alert).
 */
export const DISTANCE_CHECK: BarSample = {
  categories: [
    'V-01',
    'V-02',
    'V-03',
    'V-04',
    'V-05',
    'V-06',
    'V-07',
    'V-08',
    'V-09',
    'V-10',
    'V-11',
    'V-12',
  ],
  series: [
    { name: 'Tabulado (km)', data: [420, 380, 510, 460, 390, 600, 450, 480, 520, 430, 470, 500] },
    { name: 'GPS (km)', data: [431, 372, 590, 470, 395, 610, 520, 545, 590, 436, 468, null] },
  ],
};
export const DISTANCE_BAND: ReferenceBand = { series: 0, tolerancePercent: 10 };

// ── Reliable reading (v0.13): end labels, -0, wrapped table text, the map datum ──

/** Three series that close near each other (963, 926, 811): end labels that never overlap. */
export const END_VALUES: BarSample = {
  categories: ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'],
  series: [
    { name: 'Registrados', data: [120, 180, 175, 190, 760, 1120, 1210, 963] },
    { name: 'Llegados', data: [110, 170, 160, 185, 700, 1050, 1160, 926] },
    { name: 'Incorporados', data: [100, 150, 150, 170, 640, 980, 1090, 811] },
  ],
};

/** From what was registered to what counts (fictitious). The third step arrives as `-0`. */
export const BALANCE_STEPS = [
  'Registrados en la estación',
  'Aún en su cola',
  'Faltan según su cierre',
  'En revisión en la sede',
  'Incorporados',
];
const missing = 0;
export const BALANCE_DATA: (number | null)[] = [4672, -156, -missing, -18, 4498];
export const BALANCE_TOTALS = [0, 4];

/** Seven states in the format of an official catalog (fictitious values). */
export const CATALOG_STATES: MapDatum[] = [
  { id: 'EDO. ZULIA', value: 954 },
  { id: 'EDO. MIRANDA', value: 812 },
  { id: 'EDO. LARA', value: 640 },
  { id: 'EDO. CARABOBO', value: 590 },
  { id: 'EDO. TACHIRA', value: 410 },
  { id: 'EDO. BOLIVAR', value: 380 },
  { id: 'EDO. ANZOATEGUI', value: 300 },
];

/** Indicator dictionary: «Qué cuenta» holds 80–140 characters and wraps. */
export const DICTIONARY_COLUMNS: DataTableColumn[] = [
  { key: 'name', header: 'Indicador', minWidth: '13ch' },
  { key: 'what', header: 'Qué cuenta', wrap: true, minWidth: '22ch' },
  { key: 'date', header: 'Fecha que usa' },
  { key: 'source', header: 'De dónde sale' },
  {
    key: 'refresh',
    header: 'Se actualiza',
    type: 'badge',
    badgeColors: { 'Cada hora': 'info', 'Al cierre': 'success', Diario: 'neutral' },
  },
];
export const DICTIONARY_ROWS: DataTableRow[] = [
  [
    'Registrados',
    'Trámites que las estaciones guardaron en el período, aunque todavía no hayan llegado a la sede ni se hayan revisado.',
    'Registro',
    'Cierre de cada estación',
    'Cada hora',
  ],
  [
    'Llegados',
    'Trámites que ya se recibieron en la sede desde las estaciones; los que siguen en la cola de envío no se cuentan aquí.',
    'Recepción',
    'Sede',
    'Cada hora',
  ],
  [
    'Incorporados',
    'Trámites revisados y aceptados en la base nacional: es la cifra oficial que se publica en los reportes del período.',
    'Incorporación',
    'Base nacional',
    'Diario',
  ],
  [
    'En revisión',
    'Trámites recibidos que esperan una verificación manual por datos incompletos, duplicados o huellas que no coinciden.',
    'Recepción',
    'Sede',
    'Cada hora',
  ],
  [
    'En cola',
    'Trámites guardados en una estación que aún no se envían, por falta de conexión o porque la jornada sigue abierta.',
    'Registro',
    'Cierre de cada estación',
    'Al cierre',
  ],
  [
    'Faltantes',
    'Diferencia entre lo que la estación declara en su cierre diario y lo que la sede recibió de verdad ese mismo día.',
    'Cierre',
    'Cierre de cada estación',
    'Al cierre',
  ],
  [
    'Devueltos',
    'Trámites devueltos a la estación para corregir un dato; vuelven a contar cuando se reenvían y se aceptan.',
    'Devolución',
    'Sede',
    'Cada hora',
  ],
  [
    'Tiempo de llegada',
    'Horas entre el registro en la estación y la recepción en la sede; se informa la mediana y el percentil 90 del período.',
    'Registro y recepción',
    'Sede',
    'Diario',
  ],
  [
    'Estaciones activas',
    'Estaciones que registraron al menos un trámite en el día; una estación instalada pero sin actividad no se cuenta.',
    'Registro',
    'Cierre de cada estación',
    'Diario',
  ],
  [
    'Cumplimiento',
    'Trámites registrados divididos entre la meta del día, que depende de cuántas estaciones trabajan en cada jornada.',
    'Registro',
    'Plan de jornadas',
    'Cada hora',
  ],
  [
    'Jornadas en curso',
    'Jornadas cuya fecha de inicio ya pasó y cuya fecha de fin todavía no llega, sin importar cuántos trámites llevan.',
    'Inicio y fin',
    'Plan de jornadas',
    'Diario',
  ],
].map(([name, what, date, source, refresh], i) => ({
  id: i + 1,
  name,
  what,
  date,
  source,
  refresh,
}));

// ── At the cut-off and against the goal (v0.14): partial period, goal per item ──

/** Registered per day; data cut on 14 dic at 14:00, so the last day is partial (fictitious). */
export const TODAY_PARTIAL: BarSample = {
  categories: ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'],
  series: [{ name: 'Registrados', data: [120, 180, 175, 190, 760, 1120, 1210, 930] }],
};
export const TODAY_PARTIAL_FROM = 7;
export const TODAY_PARTIAL_LABEL = 'Parcial · corte 14:00';

/** Procedures per service point and day against a goal of 38 (fictitious). */
export const JOURNEY_PERFORMANCE: RankingItem[] = [
  { label: 'Jornada A', sublabel: '6 estaciones', value: 38.4, target: 38 },
  { label: 'Jornada B', sublabel: '4 estaciones', value: 33.2, target: 38 },
  { label: 'Jornada C', sublabel: '2 estaciones', value: 27.2, target: 38 },
];

/** Journeys in progress: done so far, the goal and the projection at the close (fictitious). */
export const JOURNEY_PROGRESS: ProgressItem[] = [
  {
    label: 'Jornada A',
    value: 954,
    max: 1330,
    target: 1330,
    projected: 1326,
    tone: 'success',
    caption: 'Día 5 de 7 · cerraría con 1.326',
  },
  {
    label: 'Jornada B',
    value: 610,
    max: 1100,
    target: 1100,
    projected: 880,
    tone: 'warning',
    caption: 'Día 4 de 7 · cerraría con 880',
  },
  {
    label: 'Jornada C',
    value: 1180,
    max: 1400,
    target: 1100,
    tone: 'success',
    caption: 'Culminada · meta superada',
  },
];

/** Offices (fictitious): long names that wrap and a fixed first column on the phone (0.16). */
export const OFFICE_COLUMNS: DataTableColumn[] = [
  { key: 'oficina', header: 'Oficina', wrap: true, maxWidth: '9rem' },
  { key: 'recibidas', header: 'Recibidas', type: 'number', total: true },
  { key: 'masivo', header: 'Masivo', type: 'number', total: true },
  { key: 'ciudadano', header: 'Ciudadano', type: 'number', total: true },
  { key: 'enSala', header: 'En la Sala', type: 'number', total: true },
  { key: 'finalizadas', header: 'Finalizadas', type: 'number', total: true },
  { key: 'avance', header: 'Avance', type: 'percent', decimals: 1 },
];
export const OFFICE_ROWS: DataTableRow[] = [
  {
    id: 'of-01',
    oficina: 'Unidad de Registro Civil Hospital Central de Ejemplo',
    recibidas: 1000,
    masivo: 620,
    ciudadano: 380,
    enSala: 180,
    finalizadas: 480,
    avance: 48.0,
  },
  {
    id: 'of-02',
    oficina: 'Oficina Municipal Los Pinos',
    recibidas: 974,
    masivo: 662,
    ciudadano: 312,
    enSala: 224,
    finalizadas: 536,
    avance: 55.0,
  },
  {
    id: 'of-03',
    oficina: 'Registro Civil Parroquia El Carmen',
    recibidas: 948,
    masivo: 702,
    ciudadano: 246,
    enSala: 265,
    finalizadas: 588,
    avance: 62.0,
  },
  {
    id: 'of-04',
    oficina: 'Unidad Hospitalaria Materno Infantil del Sur',
    recibidas: 889,
    masivo: 711,
    ciudadano: 178,
    enSala: 293,
    finalizadas: 613,
    avance: 69.0,
  },
  {
    id: 'of-05',
    oficina: 'Oficina Municipal San Rafael',
    recibidas: 863,
    masivo: 742,
    ciudadano: 121,
    enSala: 155,
    finalizadas: 656,
    avance: 76.0,
  },
  {
    id: 'of-06',
    oficina: 'Registro Civil Parroquia La Candelaria',
    recibidas: 837,
    masivo: 519,
    ciudadano: 318,
    enSala: 193,
    finalizadas: 695,
    avance: 83.0,
  },
  {
    id: 'of-07',
    oficina: 'Unidad de Registro Civil Clínica del Este',
    recibidas: 778,
    masivo: 529,
    ciudadano: 249,
    enSala: 218,
    finalizadas: 373,
    avance: 47.9,
  },
  {
    id: 'of-08',
    oficina: 'Oficina Municipal Altamira',
    recibidas: 752,
    masivo: 556,
    ciudadano: 196,
    enSala: 248,
    finalizadas: 414,
    avance: 55.1,
  },
  {
    id: 'of-09',
    oficina: 'Registro Civil Parroquia Santa Rosa',
    recibidas: 726,
    masivo: 581,
    ciudadano: 145,
    enSala: 131,
    finalizadas: 450,
    avance: 62.0,
  },
  {
    id: 'of-10',
    oficina: 'Unidad Hospitalaria Dr. José Gregorio de Ejemplo',
    recibidas: 667,
    masivo: 574,
    ciudadano: 93,
    enSala: 153,
    finalizadas: 460,
    avance: 69.0,
  },
  {
    id: 'of-11',
    oficina: 'Oficina Municipal El Valle',
    recibidas: 641,
    masivo: 397,
    ciudadano: 244,
    enSala: 179,
    finalizadas: 487,
    avance: 76.0,
  },
  {
    id: 'of-12',
    oficina: 'Registro Civil Parroquia San Juan',
    recibidas: 615,
    masivo: 418,
    ciudadano: 197,
    enSala: 203,
    finalizadas: 510,
    avance: 82.9,
  },
  {
    id: 'of-13',
    oficina: 'Unidad de Registro Civil Maternidad del Norte',
    recibidas: 556,
    masivo: 411,
    ciudadano: 145,
    enSala: 100,
    finalizadas: 267,
    avance: 48.0,
  },
  {
    id: 'of-14',
    oficina: 'Oficina Municipal Las Acacias',
    recibidas: 530,
    masivo: 424,
    ciudadano: 106,
    enSala: 122,
    finalizadas: 292,
    avance: 55.1,
  },
  {
    id: 'of-15',
    oficina: 'Registro Civil Parroquia El Recreo',
    recibidas: 504,
    masivo: 433,
    ciudadano: 71,
    enSala: 141,
    finalizadas: 312,
    avance: 61.9,
  },
  {
    id: 'of-16',
    oficina: 'Unidad Hospitalaria Universitario de Ejemplo',
    recibidas: 445,
    masivo: 276,
    ciudadano: 169,
    enSala: 147,
    finalizadas: 307,
    avance: 69.0,
  },
  {
    id: 'of-17',
    oficina: 'Oficina Municipal La Florida',
    recibidas: 419,
    masivo: 285,
    ciudadano: 134,
    enSala: 75,
    finalizadas: 318,
    avance: 75.9,
  },
  {
    id: 'of-18',
    oficina: 'Registro Civil Parroquia Catedral',
    recibidas: 393,
    masivo: 291,
    ciudadano: 102,
    enSala: 90,
    finalizadas: 326,
    avance: 83.0,
  },
  {
    id: 'of-19',
    oficina: 'Unidad de Registro Civil Hospital Militar de Ejemplo',
    recibidas: 334,
    masivo: 267,
    ciudadano: 67,
    enSala: 94,
    finalizadas: 160,
    avance: 47.9,
  },
  {
    id: 'of-20',
    oficina: 'Oficina Municipal Bella Vista',
    recibidas: 308,
    masivo: 265,
    ciudadano: 43,
    enSala: 102,
    finalizadas: 169,
    avance: 54.9,
  },
];

/** English texts for the «KcTexts» card (0.16): only the dictionary changes, nothing else. */
export const EN_TEXTS = {
  emptyText: 'No data',
  loadingText: 'Loading…',
  exportLabel: 'Export CSV',
  totalLabel: 'Total',
  paginationLabel: 'Pagination',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  pageRange: (from: number, to: number, total: number) => `${from}–${to} of ${total}`,
  periodLabel: 'Period',
  previousPeriod: 'Previous period',
  nextPeriod: 'Next period',
  fromLabel: 'From',
  toLabel: 'To',
  presetToday: 'Today',
  presetYesterday: 'Yesterday',
  presetLast7: 'Last 7 days',
  presetWeek: 'Week',
  presetFortnight: 'Fortnight',
  presetMonth: 'Month',
  presetQuarter: 'Quarter',
  presetYear: 'Year',
  presetLast30: 'Last 30 days',
  presetLast90: 'Last 90 days',
  presetCustom: 'Custom',
  invalidDate: 'Invalid date',
  endBeforeStart: 'The end date is before the start date',
  rangeTooLong: (days: number) => `The range cannot exceed ${days} days`,
  weekLabel: (week: number) => `Week ${week}`,
  quarterLabel: (quarter: number, year: number) => `Q${quarter} ${year}`,
};
/** Same offices with English headers. */
export const EN_OFFICE_COLUMNS: DataTableColumn[] = [
  { key: 'oficina', header: 'Office', wrap: true, maxWidth: '9rem' },
  { key: 'recibidas', header: 'Received', type: 'number', total: true },
  { key: 'finalizadas', header: 'Completed', type: 'number', total: true },
  { key: 'avance', header: 'Progress', type: 'percent', decimals: 1 },
];

/** Offices searched by name, with a bar under the progress (search card, 0.17). */
export const OFFICE_SEARCH_COLUMNS: DataTableColumn[] = [
  { key: 'oficina', header: 'Oficina', wrap: true, maxWidth: '14rem' },
  { key: 'recibidas', header: 'Recibidas', type: 'number', total: true },
  {
    key: 'avance',
    header: 'Avance',
    type: 'percent',
    decimals: 1,
    bar: true,
    // The traffic light is the app's: below 50 % late, below 80 % on the way.
    toneFor: (value) =>
      value === null ? undefined : value < 50 ? 'danger' : value < 80 ? 'warning' : 'success',
  },
];

// ---- 0.18: forecast, annotations, KPI trend and goal, map scale ---------------------------------

/** Cumulative registrations of a journey against its goal: real until day 4, projected after. */
export const CUMULATIVE_DAYS = [
  'Día 1',
  'Día 2',
  'Día 3',
  'Día 4',
  'Día 5',
  'Día 6',
  'Día 7',
  'Día 8',
];
export const CUMULATIVE_SERIES: ChartSeries[] = [
  { name: 'Acumulado', data: [260, 590, 940, 1290, 1640, 1990, 2340, 2690], forecastFrom: 4 },
  { name: 'Meta del día', data: [152, 152, 190, 190, 228, 228, 228, 190], dash: 'dashed' },
];
export const CUMULATIVE_GOAL: ReferenceLine[] = [{ value: 2660, label: 'Meta' }];

/** Notes that explain the numbers of the partial week. */
export const WEEK_NOTES: ChartAnnotation[] = [
  { category: '9 dic', label: 'Falla del lector de huellas (punto 6)', tone: 'warning' },
  { category: '11 dic', label: 'Inician 2 jornadas', tone: 'info' },
  { category: '11 dic', label: 'Llega el kit 0.1.69', detail: 'Punto 2' },
];

/** KPI with its last seven days and the goal of the period. */
export const KPI_SPARK: (number | null)[] = [3100, 3350, null, 3900, 4100, 4400, 4672];
export const KPI_TARGET = 5181;

/** Blues for the stepped map scale (5 classes). */
export const MAP_SCALE_STEPS = ['#dbeafe', '#93c5fd', '#60a5fa', '#2563eb', '#1e3a8a'];

// ---- 0.19: scatter chart and template directives ----------------------------------------------

/**
 * Response time of every process closed in the month, by channel: the day it was closed (x), the
 * hours it took (y, logarithmic axis) and the records it carried (size). Massive channel runs in
 * the hundreds of hours; citizen channel in a fraction of a day. Deterministic.
 */
export const SCATTER_SERIES: ScatterSeries[] = (() => {
  const massive: ScatterPoint[] = Array.from({ length: 18 }, (_, i) => ({
    x: 1 + ((i * 5) % 29),
    y: 120 + ((i * 193) % 480),
    size: 20 + ((i * 37) % 180),
    id: `m-${i + 1}`,
  }));
  const citizen: ScatterPoint[] = Array.from({ length: 24 }, (_, i) => ({
    x: 1 + ((i * 7) % 29),
    y: Math.round((0.2 + ((i * 0.37) % 1.8)) * 100) / 100,
    size: 1 + (i % 4),
    id: `c-${i + 1}`,
  }));
  return [
    { name: 'Masivo', points: massive },
    { name: 'Ciudadano', points: citizen },
  ];
})();

/** Decades of the logarithmic hours axis (0,1 h to 1.000 h). */
export const SCATTER_Y_TICKS = [0.1, 1, 10, 100, 1000];

/** Small table for the «Personalizada» card: office, records, progress. */
export const CUSTOM_COLUMNS: DataTableColumn[] = [
  { key: 'office', header: 'Oficina' },
  { key: 'records', header: 'Actas', type: 'number', total: true },
  { key: 'progress', header: 'Avance', type: 'percent', decimals: 0 },
];
export const CUSTOM_ROWS: DataTableRow[] = [
  { id: 'c-01', office: 'Chacao', records: 412, progress: 86 },
  { id: 'c-02', office: 'Baruta', records: 377, progress: 71 },
  { id: 'c-03', office: 'El Hatillo', records: 158, progress: 93 },
  { id: 'c-04', office: 'Sucre', records: 521, progress: 64 },
];

/** Records by channel per day for the bar chart with its own tooltip and legend. */
export const CHANNEL_BY_DAY: BarSample = {
  categories: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'],
  series: [
    { name: 'Masivo', data: [310, 284, 342, 296, 318] },
    { name: 'Ciudadano', data: [3, 5, 2, 4, 3] },
  ],
};

// ---- 0.20: heatmap (C10 / R14) ---------------------------------------------------------------

export interface HeatmapSample {
  rows: string[];
  columns: string[];
  data: (number | null)[][];
}

/** Traffic-light categories of the daily balance: a symbol per category reads without color. */
export const HEATMAP_CATEGORIES: HeatmapCategory[] = [
  { value: 0, label: 'Cuadra', tone: 'success', symbol: '✓' },
  { value: 1, label: 'Descuadre', tone: 'danger', symbol: '!' },
  { value: 2, label: 'Sin cierre', tone: 'warning' },
  { value: 3, label: 'Sin actividad', tone: 'neutral' },
];

/**
 * Daily balance of six service points over eight days (C10): two journeys, one unbalanced day
 * with its detail, one day without closing, and the south journey starting on the fourth day.
 * The last day is today and still partial.
 */
export const HEATMAP_STATUS: HeatmapSample & {
  details: (string | null)[][];
  rowGroups: HeatmapRowGroup[];
  today: number;
  partialFrom: number;
} = (() => {
  const columns = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
  const rows = Array.from({ length: 6 }, (_, i) => `Estación ${i + 1}`);
  const data = rows.map((_, r) =>
    columns.map((_, c) =>
      r >= 4 && c < 3 ? 3 : r === 3 && c === 1 ? 1 : r === 5 && c === 5 ? 2 : 0,
    ),
  );
  const details = data.map((row) => row.map(() => null as string | null));
  details[3][1] = 'Faltan 7 trámites';
  return {
    rows,
    columns,
    data,
    details,
    rowGroups: [
      { label: 'Jornada Norte', rows: 4 },
      { label: 'Jornada Sur', rows: 2 },
    ],
    today: 7,
    partialFrom: 7,
  };
})();

/**
 * Procedures per hour and weekday: a morning peak (9–12), a lighter Saturday and an idle
 * Sunday. 7 rows × 24 columns, to be read on a phone with the day column fixed.
 */
export const HEATMAP_HOURS: HeatmapSample = (() => {
  const rows = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
  const columns = Array.from({ length: 24 }, (_, h) => String(h));
  const data = rows.map((_, d) =>
    columns.map((_, h) => {
      if (d === 6) return 0;
      if (h < 7 || h > 19) return 0;
      if (h > 17) return 4 + ((d * 5 + h) % 7);
      const peak = h >= 9 && h <= 12;
      const base = peak ? 82 : 28;
      const value = base + ((d * 7 + h * 13) % (peak ? 39 : 36));
      return d === 5 ? Math.round(value / 2) : value;
    }),
  );
  return { rows, columns, data };
})();

/**
 * Share of returned records per office and week (percentage points, 0–25) with the sample size
 * of every cell: two cells have only two records, so they are hatched under `minCount` 30.
 */
export const HEATMAP_RETURNS: HeatmapSample & { counts: (number | null)[][]; minCount: number } =
  (() => {
    const rows = [
      'Chacao',
      'Baruta',
      'El Hatillo',
      'Sucre',
      'Libertador',
      'Guaicaipuro',
      'Los Salias',
      'Carrizal',
      'Plaza',
      'Zamora',
      'Brión',
      'Paz Castillo',
    ];
    const columns = Array.from({ length: 8 }, (_, i) => `Sem ${i + 1}`);
    const data = rows.map((_, r) => columns.map((_, c) => (r * 37 + c * 53 + ((r * c) % 11)) % 26));
    const counts = rows.map((_, r) => columns.map((_, c) => 60 + ((r * 131 + c * 71) % 440)));
    counts[2][5] = 2;
    counts[9][1] = 2;
    return { rows, columns, data, counts, minCount: 30 };
  })();

/* «Fechas, pasos y detalle» (0.21): shortcuts and bounds, horizontal waterfall, tooltip index. */

/** The app's own chip of the period card and the period sandbox (`customPresets`). */
export const JORNADA_SHORTCUT: PeriodShortcut = {
  id: 'jornada',
  label: 'Toda la jornada',
  range: () => ({ from: '2026-11-09', to: '2026-11-18' }),
};

/** Steps of a birth registration, long names on purpose (horizontal waterfall). */
export const TIME_STEPS = [
  'Recepción y verificación de los recaudos',
  'Captura de los datos del recién nacido',
  'Datos de la madre y del padre',
  'Comparecencia y declaración de los testigos',
  'Toma de huellas y fotografía',
  'Revisión de la transcripción',
  'Firma del registrador y de los comparecientes',
  'Impresión del acta en el libro',
  'Digitalización del documento',
  'Validación de calidad',
  'Envío a la oficina central',
  'Entrega de la copia certificada',
  'Tiempo total del trámite',
];

/** Minutes of each step; the last one is the total (`totalIndexes = [12]`). */
export const TIME_MINUTES = [4, 6, 5, 7, 3, 4, 2, 3, 2, 3, 1, 2, 42];

/** Two working weeks: the same weekday names twice (`tooltipRows` tells them apart by index). */
export const WEEKDAYS_2W = ['lun', 'mar', 'mié', 'jue', 'vie', 'lun', 'mar', 'mié', 'jue', 'vie'];

/** The date of each point of `WEEKDAYS_2W`. */
export const WEEKDAY_DATES = [
  '30 nov',
  '1 dic',
  '2 dic',
  '3 dic',
  '4 dic',
  '7 dic',
  '8 dic',
  '9 dic',
  '10 dic',
  '11 dic',
];

/** Procedures created on each day of `WEEKDAYS_2W`. */
export const WEEKDAY_PROCEDURES: ChartSeries[] = [
  { name: 'Trámites creados', data: [112, 128, 121, 135, 98, 117, 131, 126, 140, 104] },
];

/** C19: the six Monitoreo cards of Central, `layout="stacked"` (with/without spark, with/without bar, text value). */
export interface StackedKpiSample {
  label: string;
  icon: KpiIcon;
  value: number | string;
  targetValue?: number;
  target?: number;
  spark?: (number | null)[];
  sparkPartialLast?: boolean;
  trend?: number;
  subtext?: string;
  color?: string;
}

export const STACKED_KPIS: StackedKpiSample[] = [
  {
    label: 'Trámites',
    icon: 'file',
    value: 928,
    target: 963,
    spark: [610, 702, 688, null, 804, 871, 928],
    sparkPartialLast: true,
    trend: 0.04,
    subtext: 'Meta al corte: 963',
  },
  {
    label: 'Estaciones activas',
    icon: 'users',
    value: '36 de 38',
    targetValue: 36,
    target: 38,
    subtext: 'Dos sin lector',
    color: '#0f766e',
  },
  {
    label: 'Ciudadanos atendidos',
    icon: 'user-plus',
    value: 1412,
    spark: [900, 1010, 1180, 1220, 1305, 1370, 1412],
    trend: 0.03,
    subtext: 'Hoy, en proporción a las horas',
    color: '#7c3aed',
  },
  {
    label: 'Cédulas entregadas',
    icon: 'card',
    value: 1046,
    target: 1000,
    trend: 0.09,
    subtext: 'Meta del día: 1.000',
    color: '#b45309',
  },
  {
    label: 'Incidencias abiertas',
    icon: 'alert',
    value: 3,
    spark: [1, 2, 2, 4, 3, 3, 3],
    trend: 0,
    subtext: 'Una con más de 2 h',
    color: '#dc2626',
  },
  { label: 'Jornadas en curso', icon: 'calendar', value: 12, subtext: 'De 14 programadas' },
];

/**
 * C20: 90 days (01/09 → 29/11/2026), two stacked series («Enviado», «Pendiente de envío») from 0 to
 * 6 per day, weekends at 0. Fictional. The same days feed the line chart with a target of 4.
 */
function dayLabels(count: number, from: Date): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
const NINETY_FROM = new Date(2026, 8, 1);
const isWeekend = (i: number) => {
  const d = new Date(NINETY_FROM);
  d.setDate(d.getDate() + i);
  return d.getDay() === 0 || d.getDay() === 6;
};
export const NINETY_DAYS = {
  categories: dayLabels(90, NINETY_FROM),
  series: [
    {
      name: 'Enviado',
      data: Array.from({ length: 90 }, (_, i) => (isWeekend(i) ? 0 : ((i * 7) % 5) + 1)),
    },
    {
      name: 'Pendiente de envío',
      data: Array.from({ length: 90 }, (_, i) => (isWeekend(i) ? 0 : (i * 7) % 3)),
    },
  ],
};
export const NINETY_DAYS_LINE = {
  categories: NINETY_DAYS.categories,
  series: [
    {
      name: 'Finalizados',
      data: NINETY_DAYS.series[0].data.map((v, i) => v + NINETY_DAYS.series[1].data[i]),
    },
  ],
  target: 4,
};

// --- Academic extensions (v0.27, SCA R1–R11) -----------------------------------------------------

/** Enrolment per career (R1): two names that share the first 20 characters. */
export const CAREERS_ENROLMENT: BarSample = {
  categories: [
    'Ingeniería de Sistemas (Diurno)',
    'Ingeniería de Sistemas (Nocturno)',
    'Ingeniería Civil',
    'Ingeniería Eléctrica',
    'Contaduría Pública',
    'Administración de Desastres',
  ],
  series: [{ name: 'Inscritos', data: [320, 210, 150, 98, 176, 64] }],
};

/** Cohorts (R2): short labels that fit upright at any usual width. */
export const COHORT_AVERAGES: BarSample = (() => {
  const categories = Array.from({ length: 17 }, (_, i) => `'${String(10 + i).padStart(2, '0')}`);
  return {
    categories,
    series: [
      {
        name: 'Promedio',
        data: categories.map((_, i) => Math.round((12 + ((i * 7) % 5) * 0.6) * 100) / 100),
      },
    ],
  };
})();

/** Approval per period with the current period still open (R6): the bars and the % line share the cut. */
export const APPROVAL_BY_PERIOD = {
  categories: ['1-2023', '2-2023', '1-2024', '2-2024', '1-2025', '2-2025', '1-2026'],
  bars: [
    { name: 'Aprobados', data: [412, 438, 455, 470, 466, 490, 180] },
    { name: 'Reprobados', data: [168, 154, 160, 142, 150, 138, 92] },
  ] as ChartSeries[],
  rate: [{ name: 'Aprobación', data: [0.71, 0.74, 0.74, 0.77, 0.76, 0.78, 0.66] }] as ChartSeries[],
  partialFrom: 6,
};

/** Average per cohort (R7): eight series whose end labels land where the reference text used to sit. */
export const COHORT_TREND: BarSample = (() => {
  const categories = ['1-2024', '2-2024', '1-2025', '2-2025', '1-2026', '2-2026'];
  const lasts = [15.2, 14.1, 13.3, 12.4, 11.6, 10.9, 10.3, 9.8];
  return {
    categories,
    series: lasts.map((last, i) => ({
      name: `Cohorte ${2017 + i}`,
      data: [
        14.5 - i * 0.3,
        14.2 - i * 0.3,
        13.9 - i * 0.35,
        13.4 - i * 0.4,
        12.9 - i * 0.45,
        last,
      ].map((v) => Math.round(v * 100) / 100),
    })),
  };
})();

export const MINIMUM_GRADE: ReferenceLine[] = [{ value: 10, label: 'Mínimo aprobatorio' }];

/**
 * Class blocks per weekday (R8): 14 «HH:mm–HH:mm» blocks, several sharing a start hour, grouped
 * by that hour with `columnGroups`.
 */
export const TIMETABLE_BLOCKS: HeatmapSample & {
  columnGroups: { label: string; columns: number }[];
} = (() => {
  const starts = ['07:00', '07:45', '08:30', '09:15', '10:00', '10:45'];
  const spans = [
    ['07:45', '08:30', '09:15'],
    ['08:30', '09:15'],
    ['09:15', '10:00', '10:45'],
    ['10:00', '10:45'],
    ['10:45', '11:30'],
    ['11:30', '12:15'],
  ];
  const columns: string[] = [];
  const columnGroups = starts.map((start, i) => {
    for (const end of spans[i]) columns.push(`${start}–${end}`);
    return { label: start, columns: spans[i].length };
  });
  const rows = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const data = rows.map((_, d) =>
    columns.map((_, c) => {
      if (d === 5 && c > 6) return 0;
      const v = (d * 5 + c * 3) % 7;
      return v < 2 ? 0 : v;
    }),
  );
  return { rows, columns, data, columnGroups };
})();

/** Academic index per student (R9): 160 points between 10 and 20, never under 10. */
export const INDEX_BY_STUDENT: ScatterSeries[] = [
  {
    name: 'Índice académico',
    points: Array.from({ length: 160 }, (_, i) => ({
      x: 1 + ((i * 13) % 48),
      y: Math.round((10 + ((i * 0.618) % 1) * 9.5) * 100) / 100,
      id: `e-${i + 1}`,
    })),
  },
];

/** Weekly timetable (SCA §2): 6 days, 9 classes, an overlapping pair (Mon) and a triple (Wed). */
export const WEEK_CLASSES: TimetableEvent[] = [
  {
    id: 'mat2',
    day: 0,
    start: '07:00',
    end: '08:30',
    title: 'Matemática II',
    subtitle: 'Aula B-12',
    group: 'Sección 01',
  },
  {
    id: 'fis1',
    day: 0,
    start: '08:00',
    end: '09:30',
    title: 'Física I',
    subtitle: 'Lab. 3',
    group: 'Sección 02',
  },
  {
    id: 'prog',
    day: 1,
    start: '10:00',
    end: '12:00',
    title: 'Programación',
    subtitle: 'Sala de cómputo',
    group: 'Sección 01',
  },
  {
    id: 'ing',
    day: 2,
    start: '09:00',
    end: '10:30',
    title: 'Inglés técnico',
    subtitle: 'Aula A-3',
    group: 'Sección 03',
  },
  {
    id: 'est',
    day: 2,
    start: '09:30',
    end: '11:00',
    title: 'Estadística',
    subtitle: 'Aula B-7',
    group: 'Sección 02',
  },
  {
    id: 'quim',
    day: 2,
    start: '10:00',
    end: '11:30',
    title: 'Química',
    subtitle: 'Lab. 1',
    group: 'Sección 01',
  },
  {
    id: 'hist',
    day: 3,
    start: '14:00',
    end: '16:00',
    title: 'Historia de Venezuela',
    subtitle: 'Aula C-2',
    group: 'Sección 03',
  },
  {
    id: 'dep',
    day: 4,
    start: '16:00',
    end: '18:00',
    title: 'Deporte',
    subtitle: 'Cancha',
    group: 'Sección 02',
  },
  {
    id: 'sem',
    day: 5,
    start: '08:00',
    end: '10:00',
    title: 'Seminario',
    subtitle: 'Auditorio',
    group: 'Sección 01',
  },
];

/** Scatter with colour by cohort and shape by status (§5 `shapeBy`): 3 cohorts × 3 statuses. */
export const COHORT_STATUS: ScatterSeries[] = ['2022', '2023', '2024'].map((cohort, c) => ({
  name: `Cohorte ${cohort}`,
  points: Array.from({ length: 14 }, (_, i) => {
    const status = ['Activo', 'Activo', 'Egresado', 'Retirado'][(i + c) % 4];
    return {
      x: 1 + ((i * 7 + c * 3) % 20),
      y: Math.round((10 + ((i * 0.37 + c * 0.11) % 1) * 9.5) * 100) / 100,
      id: `${cohort}-${i + 1}`,
      shapeKey: status,
    };
  }),
}));

export const STATUS_SHAPES: Record<string, 'circle' | 'square' | 'triangle' | 'diamond'> = {
  Activo: 'circle',
  Egresado: 'diamond',
  Retirado: 'triangle',
};

/** Column headers of the SCA curriculum (6 semesters). */
export const PENSUM_SEMESTERS = ['1.er', '2.º', '3.er', '4.º', '5.º', '6.º'];

/**
 * «Pensum con prelaciones» (SCA §3): 21 subjects over 6 semesters with every status; the student
 * is in the 3rd semester. MAT-21225 (Matemática II) requires Matemática I and unlocks Física II.
 */
export const PENSUM_SUBJECTS: PensumSubject[] = [
  // 1.er semestre: all cleared, Inglés exempt.
  {
    code: 'MAT-21215',
    name: 'Matemática I',
    semester: 0,
    credits: 4,
    status: 'approved',
    grade: 16,
  },
  { code: 'FIS-21114', name: 'Física I', semester: 0, credits: 4, status: 'approved', grade: 14 },
  {
    code: 'QUI-21012',
    name: 'Química General',
    semester: 0,
    credits: 3,
    status: 'approved',
    grade: 15,
  },
  { code: 'ING-30213', name: 'Inglés I', semester: 0, credits: 2, status: 'exempt' },
  {
    code: 'DIN-00112',
    name: 'Defensa Integral I',
    semester: 0,
    credits: 2,
    status: 'approved',
    grade: 18,
  },
  // 2.º semestre: one failed twice.
  {
    code: 'MAT-21225',
    name: 'Matemática II',
    semester: 1,
    credits: 4,
    status: 'approved',
    grade: 13,
    prerequisites: ['MAT-21215'],
  },
  {
    code: 'FIS-21124',
    name: 'Física II',
    semester: 1,
    credits: 4,
    status: 'failed',
    grade: 8,
    attempts: 2,
    prerequisites: ['FIS-21114', 'MAT-21225'],
  },
  {
    code: 'PRG-30014',
    name: 'Programación',
    semester: 1,
    credits: 4,
    status: 'approved',
    grade: 17,
  },
  {
    code: 'ING-30223',
    name: 'Inglés II',
    semester: 1,
    credits: 2,
    status: 'approved',
    grade: 15,
    prerequisites: ['ING-30213'],
  },
  // 3.er semestre (current): in progress; Física III blocked by the failed Física II.
  {
    code: 'MAT-21235',
    name: 'Matemática III',
    semester: 2,
    credits: 4,
    status: 'in-progress',
    prerequisites: ['MAT-21225'],
  },
  {
    code: 'FIS-21134',
    name: 'Física III',
    semester: 2,
    credits: 4,
    status: 'blocked',
    prerequisites: ['FIS-21124', 'MAT-21225'],
  },
  {
    code: 'EST-30314',
    name: 'Estadística',
    semester: 2,
    credits: 3,
    status: 'in-progress',
    prerequisites: ['MAT-21225'],
  },
  {
    code: 'PRG-30024',
    name: 'Estructuras de datos',
    semester: 2,
    credits: 4,
    status: 'in-progress',
    prerequisites: ['PRG-30014'],
  },
  // 4.º semestre
  {
    code: 'MAT-21245',
    name: 'Matemática IV',
    semester: 3,
    credits: 4,
    status: 'pending',
    prerequisites: ['MAT-21235'],
  },
  {
    code: 'ELC-31014',
    name: 'Circuitos Eléctricos',
    semester: 3,
    credits: 4,
    status: 'blocked',
    prerequisites: ['FIS-21134'],
  },
  {
    code: 'BDD-30034',
    name: 'Bases de datos',
    semester: 3,
    credits: 4,
    status: 'pending',
    prerequisites: ['PRG-30024'],
  },
  // 5.º semestre
  {
    code: 'ELC-31024',
    name: 'Electrónica I',
    semester: 4,
    credits: 4,
    status: 'blocked',
    prerequisites: ['ELC-31014'],
  },
  {
    code: 'SIS-30044',
    name: 'Ingeniería de software',
    semester: 4,
    credits: 4,
    status: 'pending',
    prerequisites: ['BDD-30034'],
  },
  { code: 'ETI-30112', name: 'Ética profesional', semester: 4, credits: 2, status: 'pending' },
  // 6.º semestre
  {
    code: 'PRY-30064',
    name: 'Proyecto de grado',
    semester: 5,
    credits: 6,
    status: 'pending',
    prerequisites: ['SIS-30044', 'EST-30314'],
  },
  {
    code: 'PAS-30072',
    name: 'Pasantías',
    semester: 5,
    credits: 4,
    status: 'pending',
    prerequisites: ['SIS-30044'],
  },
];

/**
 * «Retención por cohorte»: 8 entry cohorts (2019-1 … 2022-2), each one period shorter than the
 * previous (a triangle); retention decreases period after period, newer cohorts retain a bit
 * less. `values` are percentages; the row subtitle shows the cohort size.
 */
export const RETENTION_COHORTS: CohortRow[] = [
  { label: '2019-1', size: 128, values: [100, 91, 84, 78, 73, 69, 66, 64] },
  { label: '2019-2', size: 141, values: [100, 90, 82, 76, 71, 67, 63] },
  { label: '2020-1', size: 117, values: [100, 88, 79, 71, 66, 61] },
  { label: '2020-2', size: 96, values: [100, 85, 76, 69, 63] },
  { label: '2021-1', size: 132, values: [100, 89, 81, 74] },
  { label: '2021-2', size: 150, values: [100, 92, 85] },
  { label: '2022-1', size: 163, values: [100, 93] },
  { label: '2022-2', size: 171, values: [100] },
];
export const RETENTION_PERIODS = ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'];
