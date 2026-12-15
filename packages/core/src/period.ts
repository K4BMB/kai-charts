import { KC_TEXTS, type KcTexts } from './texts.js';

/** Preset periods of `kc-period-picker` / `PeriodPicker`. */
export type PeriodPreset =
  'week' | 'fortnight' | 'month' | 'quarter' | 'year' | 'last30' | 'last90' | 'custom';

/** A date range with ISO `YYYY-MM-DD` ends, both included. */
export interface PeriodValue {
  from: string;
  to: string;
}

/** Payload of `valueChange`: the range and the preset that produced it. */
export interface PeriodChange extends PeriodValue {
  preset: PeriodPreset;
}

export interface PeriodOptions {
  /** First day of each fortnight (default `[1, 16]`: 1–15 and 16–end of month). */
  fortnightStartDays?: readonly [number, number];
  /** 0 = Sunday … 6 = Saturday (default 1, Monday). */
  weekStartsOn?: number;
}

export const PERIOD_PRESETS: readonly PeriodPreset[] = [
  'week',
  'fortnight',
  'month',
  'quarter',
  'year',
  'custom',
];

/** Spanish chip labels of the presets. */
export const PERIOD_PRESET_LABELS: Readonly<Record<PeriodPreset, string>> = {
  week: 'Semana',
  fortnight: 'Quincena',
  month: 'Mes',
  quarter: 'Trimestre',
  year: 'Año',
  last30: 'Últimos 30 días',
  last90: 'Últimos 90 días',
  custom: 'Personalizado',
};

/** Rolling presets (not in the default chips): the N days that end today. */
export const PERIOD_ROLLING_PRESETS: readonly PeriodPreset[] = ['last30', 'last90'];

/** `last30` / `last90`: a window that always ends on the anchor day (today for the chips). */
export function isRollingPreset(preset: PeriodPreset): boolean {
  return preset === 'last30' || preset === 'last90';
}

/** Local `Date` of an ISO day (no UTC shift), `null` when invalid. */
export function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso?.trim() ?? '');
  if (!match) return null;
  const date = new Date(+match[1], +match[2] - 1, +match[3]);
  return date.getMonth() === +match[2] - 1 ? date : null;
}

export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Days in the range, both ends included (0 when invalid or reversed). */
export function periodDays(value: PeriodValue): number {
  const from = parseIsoDate(value.from);
  const to = parseIsoDate(value.to);
  if (!from || !to || to < from) return 0;
  return (
    Math.round(
      (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
        Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
        86_400_000,
    ) + 1
  );
}

/** The period of a preset that contains `anchor` (`custom` returns the anchor day). */
export function periodRange(
  preset: PeriodPreset,
  anchor: Date | string,
  options: PeriodOptions = {},
): PeriodValue {
  const day = typeof anchor === 'string' ? (parseIsoDate(anchor) ?? new Date()) : anchor;
  const y = day.getFullYear();
  const m = day.getMonth();
  const d = day.getDate();
  const range = (from: Date, to: Date): PeriodValue => ({
    from: toIsoDate(from),
    to: toIsoDate(to),
  });
  switch (preset) {
    case 'week': {
      const start = (((options.weekStartsOn ?? 1) % 7) + 7) % 7;
      const offset = (day.getDay() - start + 7) % 7;
      return range(new Date(y, m, d - offset), new Date(y, m, d - offset + 6));
    }
    case 'fortnight': {
      const [a, b] = options.fortnightStartDays ?? [1, 16];
      if (d >= b)
        return range(
          new Date(y, m, b),
          a === 1 ? new Date(y, m + 1, 0) : new Date(y, m + 1, a - 1),
        );
      if (d >= a) return range(new Date(y, m, a), new Date(y, m, b - 1));
      return range(new Date(y, m - 1, b), new Date(y, m, a - 1));
    }
    case 'month':
      return range(new Date(y, m, 1), new Date(y, m + 1, 0));
    case 'quarter': {
      const q = Math.floor(m / 3) * 3;
      return range(new Date(y, q, 1), new Date(y, q + 3, 0));
    }
    case 'year':
      return range(new Date(y, 0, 1), new Date(y, 11, 31));
    case 'last30':
      return range(new Date(y, m, d - 29), new Date(y, m, d));
    case 'last90':
      return range(new Date(y, m, d - 89), new Date(y, m, d));
    default:
      return range(day, day);
  }
}

/** Default value: the current month. */
export function currentPeriod(
  preset: PeriodPreset = 'month',
  today = new Date(),
  options: PeriodOptions = {},
): PeriodValue {
  return periodRange(preset === 'custom' ? 'month' : preset, today, options);
}

/** The previous (`-1`) or next (`+1`) period; `custom` and rolling presets move by their length. */
export function shiftPeriod(
  value: PeriodValue,
  preset: PeriodPreset,
  delta: number,
  options: PeriodOptions = {},
): PeriodValue {
  const from = parseIsoDate(value.from) ?? new Date();
  const to = parseIsoDate(value.to) ?? from;
  const step = Math.sign(delta) || 1;
  const addMonths = (months: number) =>
    periodRange(preset, new Date(from.getFullYear(), from.getMonth() + months, 1), options);
  switch (preset) {
    case 'week':
      return periodRange(
        'week',
        new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7 * step),
        options,
      );
    case 'fortnight':
      return periodRange(
        'fortnight',
        step > 0
          ? new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1)
          : new Date(from.getFullYear(), from.getMonth(), from.getDate() - 1),
        options,
      );
    case 'month':
      return addMonths(step);
    case 'quarter':
      return addMonths(3 * step);
    case 'year':
      return addMonths(12 * step);
    default: {
      const days = periodDays(value) || 1;
      const shift = (date: Date) =>
        new Date(date.getFullYear(), date.getMonth(), date.getDate() + days * step);
      return { from: toIsoDate(shift(from)), to: toIsoDate(shift(to)) };
    }
  }
}

/** The preset whose period is exactly `value` (`custom` when none). */
export function detectPeriodPreset(value: PeriodValue, options: PeriodOptions = {}): PeriodPreset {
  const from = parseIsoDate(value.from);
  if (!from) return 'custom';
  for (const preset of ['month', 'fortnight', 'week', 'quarter', 'year'] as const) {
    const range = periodRange(preset, from, options);
    if (range.from === value.from && range.to === value.to) return preset;
  }
  return 'custom';
}

/** Why a range cannot be applied (`null` when it is valid). */
export function periodError(
  value: PeriodValue,
  maxRangeDays: number | null = 366,
  texts: Partial<Pick<KcTexts, 'invalidDate' | 'endBeforeStart' | 'rangeTooLong'>> = {},
): string | null {
  const t = { ...KC_TEXTS, ...texts };
  const from = parseIsoDate(value.from);
  const to = parseIsoDate(value.to);
  if (!from || !to) return t.invalidDate;
  if (to < from) return t.endBeforeStart;
  if (maxRangeDays !== null && maxRangeDays > 0 && periodDays(value) > maxRangeDays) {
    return t.rangeTooLong(maxRangeDays);
  }
  return null;
}

/** Chip label of a preset from the texts (`presetWeek`… `presetCustom`). */
export function periodPresetLabel(preset: PeriodPreset, texts: Partial<KcTexts> = {}): string {
  const t = { ...KC_TEXTS, ...texts };
  const keys: Record<PeriodPreset, keyof KcTexts> = {
    week: 'presetWeek',
    fortnight: 'presetFortnight',
    month: 'presetMonth',
    quarter: 'presetQuarter',
    year: 'presetYear',
    last30: 'presetLast30',
    last90: 'presetLast90',
    custom: 'presetCustom',
  };
  return t[keys[preset]] as string;
}

/**
 * Human label: `Sem 42` (ISO week), `1–15 oct 2026` (fortnight / custom in one month),
 * `Oct 2026`, `T4 2026`, `2026`, `28 dic 2026 – 3 ene 2027`.
 */
export function periodLabel(
  value: PeriodValue,
  preset: PeriodPreset,
  locale = 'es-VE',
  texts: Partial<Pick<KcTexts, 'weekLabel' | 'quarterLabel'>> = {},
): string {
  const t = { ...KC_TEXTS, ...texts };
  const from = parseIsoDate(value.from);
  const to = parseIsoDate(value.to);
  if (!from || !to) return '';
  const month = (date: Date) =>
    new Intl.DateTimeFormat(locale, { month: 'short' }).format(date).replace(/\.$/, '');
  switch (preset) {
    case 'week':
      return t.weekLabel(isoWeek(from));
    case 'month': {
      const name = month(from);
      return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${from.getFullYear()}`;
    }
    case 'quarter':
      return t.quarterLabel(Math.floor(from.getMonth() / 3) + 1, from.getFullYear());
    case 'year':
      return String(from.getFullYear());
    default: {
      if (from.getFullYear() !== to.getFullYear()) {
        return `${from.getDate()} ${month(from)} ${from.getFullYear()} – ${to.getDate()} ${month(to)} ${to.getFullYear()}`;
      }
      if (from.getMonth() !== to.getMonth()) {
        return `${from.getDate()} ${month(from)} – ${to.getDate()} ${month(to)} ${to.getFullYear()}`;
      }
      if (from.getDate() === to.getDate())
        return `${from.getDate()} ${month(from)} ${from.getFullYear()}`;
      return `${from.getDate()}–${to.getDate()} ${month(from)} ${from.getFullYear()}`;
    }
  }
}

/** ISO 8601 week number (weeks start on Monday; week 1 holds the first Thursday). */
export function isoWeek(date: Date): number {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  return Math.ceil(((day.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}
