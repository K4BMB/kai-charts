import { KC_TEXTS, type KcTexts } from './texts.js';

/** Preset periods of `kc-period-picker` / `PeriodPicker`. */
export type PeriodPreset =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'week'
  | 'fortnight'
  | 'month'
  | 'quarter'
  | 'year'
  | 'last30'
  | 'last90'
  | 'custom';

/** A date range with ISO `YYYY-MM-DD` ends, both included. */
export interface PeriodValue {
  from: string;
  to: string;
}

/** Payload of `valueChange`: the range and the preset that produced it. */
export interface PeriodChange extends PeriodValue {
  preset: PeriodPreset;
  /**
   * Id of the `customPresets` chip the range comes from (`preset` is then `custom`). It stays
   * after ‹ ›, which move that range by its length.
   */
  shortcut?: string;
}

export interface PeriodOptions {
  /** First day of each fortnight (default `[1, 16]`: 1–15 and 16–end of month). */
  fortnightStartDays?: readonly [number, number];
  /** 0 = Sunday … 6 = Saturday (default 1, Monday). */
  weekStartsOn?: number;
}

/** Days that can be picked, ISO ends included; either end may be omitted. */
export interface PeriodBounds {
  min?: string;
  max?: string;
}

/** A chip of the consumer (`customPresets`), e.g. «Toda la jornada». */
export interface PeriodShortcut {
  /** Unique among the shortcuts; emitted as `PeriodChange.shortcut`. */
  id: string;
  label: string;
  /** The range of the chip for the picker's `today` (ISO day). */
  range: (today: string) => PeriodValue;
}

/** What the picker decides with: its chips, today, the bounds and the period options. */
export interface PeriodPickerContext extends PeriodOptions, PeriodBounds {
  /** ISO day considered today. */
  today: string;
  /** Preset chips, in this order. */
  presets: readonly PeriodPreset[];
  shortcuts?: readonly PeriodShortcut[];
}

/** A chip of the picker, in display order (see `periodChips`). */
export interface PeriodChip {
  /** Unique key: the preset, or `shortcut:<id>`. */
  key: string;
  label: string;
  /** Preset it applies (`custom` for a shortcut). */
  preset: PeriodPreset;
  /** Shortcut id; `null` for the library presets. */
  shortcut: string | null;
  /** Its range lies entirely outside `min` / `max`. */
  disabled: boolean;
}

/** Preset of the applied range and the shortcut it comes from (`null` for library presets). */
export interface PeriodSelection {
  preset: PeriodPreset;
  shortcut: string | null;
}

/** Options of `detectPeriodPreset`. */
export interface PeriodDetectOptions extends PeriodOptions, PeriodBounds {
  /** ISO today: needed to recognise the presets computed from today (`today`, `last7`…). */
  today?: string;
  /** Today-relative presets that may be recognised (default: all of them). */
  presets?: readonly PeriodPreset[];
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
  today: 'Hoy',
  yesterday: 'Ayer',
  last7: 'Últimos 7 días',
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
export const PERIOD_ROLLING_PRESETS: readonly PeriodPreset[] = ['last7', 'last30', 'last90'];

/** `last7` / `last30` / `last90`: a window that always ends on the anchor day (today for the chips). */
export function isRollingPreset(preset: PeriodPreset): boolean {
  return preset === 'last7' || preset === 'last30' || preset === 'last90';
}

/** Presets computed from today, whatever range is shown (`today`, `yesterday` and the rolling ones). */
export const PERIOD_RELATIVE_PRESETS: readonly PeriodPreset[] = [
  'today',
  'yesterday',
  'last7',
  'last30',
  'last90',
];

/** The preset's period is counted from today (its chip is pressed only while it still is). */
export function isRelativePreset(preset: PeriodPreset): boolean {
  return PERIOD_RELATIVE_PRESETS.includes(preset);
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
    case 'today':
      return range(day, day);
    case 'yesterday':
      return range(new Date(y, m, d - 1), new Date(y, m, d - 1));
    case 'last7':
      return range(new Date(y, m, d - 6), new Date(y, m, d));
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

/**
 * The preset whose period is exactly `value` (`custom` when none). With `today`, the presets
 * counted from today are tried first (only those in `presets`, when given); calendar periods are
 * compared after cutting them to `min` / `max`.
 */
export function detectPeriodPreset(
  value: PeriodValue,
  options: PeriodDetectOptions = {},
): PeriodPreset {
  return matchRelativePreset(value, options) ?? matchCalendarPreset(value, options) ?? 'custom';
}

function sameRange(a: PeriodValue, b: PeriodValue): boolean {
  return a.from === b.from && a.to === b.to;
}

function matchRelativePreset(
  value: PeriodValue,
  options: PeriodDetectOptions,
): PeriodPreset | null {
  if (!options.today || !parseIsoDate(options.today)) return null;
  for (const preset of PERIOD_RELATIVE_PRESETS) {
    if (options.presets && !options.presets.includes(preset)) continue;
    const range = clampPeriod(periodRange(preset, options.today, options), options);
    if (range && sameRange(range, value)) return preset;
  }
  return null;
}

function matchCalendarPreset(
  value: PeriodValue,
  options: PeriodDetectOptions,
): PeriodPreset | null {
  const from = parseIsoDate(value.from);
  if (!from) return null;
  for (const preset of ['month', 'fortnight', 'week', 'quarter', 'year'] as const) {
    const range = clampPeriod(periodRange(preset, from, options), options);
    if (range && sameRange(range, value)) return preset;
  }
  return null;
}

/** `value` cut to `min` / `max`; `null` when none of its days is inside (or it is invalid). */
export function clampPeriod(value: PeriodValue, bounds: PeriodBounds = {}): PeriodValue | null {
  if (!parseIsoDate(value.from) || !parseIsoDate(value.to)) return null;
  const min = bounds.min && parseIsoDate(bounds.min) ? bounds.min : null;
  const max = bounds.max && parseIsoDate(bounds.max) ? bounds.max : null;
  const from = min !== null && value.from < min ? min : value.from;
  const to = max !== null && value.to > max ? max : value.to;
  return from <= to ? { from, to } : null;
}

/** Range of a shortcut for `context.today`, cut to the bounds (`null` when invalid or outside). */
function shortcutRange(shortcut: PeriodShortcut, context: PeriodPickerContext): PeriodValue | null {
  const range = shortcut.range(context.today);
  return range ? clampPeriod(range, context) : null;
}

/**
 * The picker's chips in display order: the presets (but `custom`), then the shortcuts, then
 * `custom` when listed. A chip whose range lies outside `min` / `max` is `disabled`.
 */
export function periodChips(
  current: PeriodValue,
  context: PeriodPickerContext,
  texts: Partial<KcTexts> = {},
): PeriodChip[] {
  const presetChip = (preset: PeriodPreset): PeriodChip => ({
    key: preset,
    label: periodPresetLabel(preset, texts),
    preset,
    shortcut: null,
    disabled:
      preset !== 'custom' && periodChipRange({ preset, shortcut: null }, current, context) === null,
  });
  const chips = context.presets.filter((preset) => preset !== 'custom').map(presetChip);
  for (const shortcut of context.shortcuts ?? []) {
    chips.push({
      key: `shortcut:${shortcut.id}`,
      label: shortcut.label,
      preset: 'custom',
      shortcut: shortcut.id,
      disabled: shortcutRange(shortcut, context) === null,
    });
  }
  if (context.presets.includes('custom')) chips.push(presetChip('custom'));
  return chips;
}

/**
 * Range a chip applies from the `current` one, cut to the bounds (`null`: nothing to apply).
 * Today-relative presets count from today; calendar presets take the period of today when today is
 * inside `current`, else the one of `current.from`; a shortcut calls its `range(today)`.
 */
export function periodChipRange(
  chip: Pick<PeriodChip, 'preset' | 'shortcut'>,
  current: PeriodValue,
  context: PeriodPickerContext,
): PeriodValue | null {
  if (chip.shortcut !== null) {
    const shortcut = context.shortcuts?.find((s) => s.id === chip.shortcut);
    return shortcut ? shortcutRange(shortcut, context) : null;
  }
  if (chip.preset === 'custom') return clampPeriod(current, context);
  const { today } = context;
  const anchor =
    isRelativePreset(chip.preset) || (today >= current.from && today <= current.to)
      ? today
      : current.from;
  return clampPeriod(periodRange(chip.preset, anchor, context), context);
}

/** Range of ‹ (`-1`) or › (`+1`): `shiftPeriod` cut to the bounds; `null` disables the arrow. */
export function periodStep(
  range: PeriodValue,
  preset: PeriodPreset,
  delta: number,
  context: PeriodOptions & PeriodBounds,
): PeriodValue | null {
  return clampPeriod(shiftPeriod(range, preset, delta, context), context);
}

/** `value` has the shape of `preset` (one day, N days at most, or a whole calendar period). */
function hasPresetShape(value: PeriodValue, preset: PeriodPreset, context: PeriodPickerContext) {
  const days = periodDays(value);
  if (days === 0) return false;
  switch (preset) {
    case 'custom':
      return true;
    case 'today':
    case 'yesterday':
      return days === 1;
    case 'last7':
      return days <= 7;
    case 'last30':
      return days <= 30;
    case 'last90':
      return days <= 90;
    case 'week':
    case 'fortnight':
    case 'month':
    case 'quarter':
    case 'year': {
      const range = clampPeriod(periodRange(preset, value.from, context), context);
      return range !== null && sameRange(range, value);
    }
    default:
      return false;
  }
}

/**
 * Preset and shortcut of a range the host hands in: first the `shortcut` and `preset` it carries
 * (a `PeriodChange` written back), then today-relative chips, shortcuts and calendar periods.
 */
export function periodSelection(
  value: PeriodValue & { preset?: PeriodPreset; shortcut?: string },
  context: PeriodPickerContext,
): PeriodSelection {
  if (value.shortcut && context.shortcuts?.some((s) => s.id === value.shortcut)) {
    return { preset: 'custom', shortcut: value.shortcut };
  }
  if (value.preset && hasPresetShape(value, value.preset, context)) {
    return { preset: value.preset, shortcut: null };
  }
  const relative = matchRelativePreset(value, context);
  if (relative) return { preset: relative, shortcut: null };
  const shortcut = context.shortcuts?.find((s) => {
    const range = shortcutRange(s, context);
    return range !== null && sameRange(range, value);
  });
  if (shortcut) return { preset: 'custom', shortcut: shortcut.id };
  return { preset: matchCalendarPreset(value, context) ?? 'custom', shortcut: null };
}

/**
 * Key of the pressed chip (`null`: none). Today-relative presets and shortcuts stay pressed only
 * while the range is still theirs (after ‹ › it no longer is); calendar presets and `custom` stay.
 */
export function activePeriodChip(
  range: PeriodValue,
  selection: PeriodSelection,
  context: PeriodPickerContext,
): string | null {
  if (selection.shortcut !== null) {
    const shortcut = context.shortcuts?.find((s) => s.id === selection.shortcut);
    const own = shortcut ? shortcutRange(shortcut, context) : null;
    return own !== null && sameRange(own, range) ? `shortcut:${selection.shortcut}` : null;
  }
  if (isRelativePreset(selection.preset)) {
    const own = clampPeriod(periodRange(selection.preset, context.today, context), context);
    return own !== null && sameRange(own, range) ? selection.preset : null;
  }
  return selection.preset;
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
    today: 'presetToday',
    yesterday: 'presetYesterday',
    last7: 'presetLast7',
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
 * `Oct 2026`, `T4 2026`, `2026`, `28 dic 2026 – 3 ene 2027`. A calendar period cut by
 * `min` / `max` (only part of the month) is labelled by its days: `1–14 dic 2026`.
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
  const y = from.getFullYear();
  const m = from.getMonth();
  const whole = (start: Date, end: Date) =>
    toIsoDate(start) === value.from && toIsoDate(end) === value.to;
  switch (preset) {
    case 'week':
      if (periodDays(value) === 7) return t.weekLabel(isoWeek(from));
      break;
    case 'month':
      if (whole(new Date(y, m, 1), new Date(y, m + 1, 0))) {
        const name = month(from);
        return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
      }
      break;
    case 'quarter': {
      const q = Math.floor(m / 3) * 3;
      if (whole(new Date(y, q, 1), new Date(y, q + 3, 0))) return t.quarterLabel(q / 3 + 1, y);
      break;
    }
    case 'year':
      if (whole(new Date(y, 0, 1), new Date(y, 11, 31))) return String(y);
      break;
  }
  if (y !== to.getFullYear()) {
    return `${from.getDate()} ${month(from)} ${y} – ${to.getDate()} ${month(to)} ${to.getFullYear()}`;
  }
  if (m !== to.getMonth()) {
    return `${from.getDate()} ${month(from)} – ${to.getDate()} ${month(to)} ${y}`;
  }
  if (from.getDate() === to.getDate()) return `${from.getDate()} ${month(from)} ${y}`;
  return `${from.getDate()}–${to.getDate()} ${month(from)} ${y}`;
}

/** ISO 8601 week number (weeks start on Monday; week 1 holds the first Thursday). */
export function isoWeek(date: Date): number {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  return Math.ceil(((day.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}
