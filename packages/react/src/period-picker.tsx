import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import {
  PERIOD_PRESETS,
  periodPresetLabel,
  detectPeriodPreset,
  parseIsoDate,
  periodError,
  periodLabel,
  isRollingPreset,
  periodRange,
  shiftPeriod,
  toIsoDate,
  type CalendarDayView,
  type PeriodChange,
  type PeriodOptions,
  type PeriodPreset,
  type PeriodValue,
} from 'kai-charts-core';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { MonthCalendar, type MonthChangeEvent } from './month-calendar';

export interface PeriodPickerProps {
  /** Applied range (ISO days, both included); default: the month of `today`. Re-syncs the picker when it changes. */
  value?: PeriodValue;
  /** Preset chips, in this order (default: all six). */
  presets?: readonly PeriodPreset[];
  /** First day of each fortnight (default `[1, 16]`: 1–15 and 16–end of month). */
  fortnightStartDays?: readonly [number, number];
  /** Longest range in days that can be applied (`null` = no limit). Longer ones are not emitted. */
  maxRangeDays?: number | null;
  /** First day of the week: 0 = Sunday … 6 = Saturday. Default Monday. */
  weekStartsOn?: number;
  /** Locale for the label and the calendars (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Accessible name of the chip group. */
  label?: string;
  /** ISO day considered today (defaults to the real local date; override in tests). */
  today?: string;
  /**
   * Called with every applied range and the preset that produced it (`custom` for ranges
   * picked in the calendars). Invalid ranges are never emitted.
   */
  onValueChange?: (change: PeriodChange) => void;
  /** Extra classes for the root element (which always carries `kc-period`). */
  className?: string;
  style?: CSSProperties;
}

interface PickerState {
  /** `from|to` of the `value` this state was last synced from. */
  source: string;
  /** Applied range and the preset that produced it. */
  range: PeriodValue;
  preset: PeriodPreset;
  /** Range being edited in the custom calendars (may be invalid). */
  draft: PeriodValue;
  /** Error of the last rejected chip or step change. */
  blocked: string | null;
}

const DEFAULT_FORTNIGHTS: readonly [number, number] = [1, 16];

const sourceOf = (value: PeriodValue) => `${value.from}|${value.to}`;

function syncedState(value: PeriodValue, options: PeriodOptions): PickerState {
  const range = { from: value.from, to: value.to };
  return {
    source: sourceOf(value),
    range,
    preset: detectPeriodPreset(range, options),
    draft: range,
    blocked: null,
  };
}

/** `{ year, month }` of an ISO day (`month` 1–12), falling back to `fallback`. */
function monthOf(iso: string, fallback: string): MonthChangeEvent {
  const date = parseIsoDate(iso) ?? parseIsoDate(fallback) ?? new Date();
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

/**
 * Month shown by one of the custom calendars: the month of `iso` (one end of the draft), which
 * the user can navigate away from; a new `iso` brings the calendar back to its month.
 */
function useFollowedMonth(
  iso: string,
  fallback: string,
): [MonthChangeEvent, (month: MonthChangeEvent) => void] {
  const [state, setState] = useState(() => ({ iso, month: monthOf(iso, fallback) }));
  let current = state;
  if (state.iso !== iso) {
    current = { iso, month: monthOf(iso, fallback) };
    setState(current);
  }
  const navigate = useCallback(
    (month: MonthChangeEvent) => setState((previous) => ({ ...previous, month })),
    [],
  );
  return [current.month, navigate];
}

/**
 * Period selector of a report: preset chips (week, fortnight, month, quarter, year, custom),
 * ‹ › navigation of the active period, a human label (`Nov 2026`, `1–15 oct 2026`, `Sem 42`)
 * and, in custom mode, two month calendars ("Desde" / "Hasta") that edit a draft range. Every
 * date rule comes from `kai-charts-core`; same DOM as the Angular `kc-period-picker`.
 *
 * The picker keeps its own range (initialised from `value` and reset whenever `value`
 * changes) and emits every applied change, so it works whether or not the host writes
 * `value` back.
 *
 * ```tsx
 * <PeriodPicker value={period} onValueChange={({ from, to }) => setPeriod({ from, to })} />
 * ```
 */
export function PeriodPicker({
  value,
  presets = PERIOD_PRESETS,
  fortnightStartDays = DEFAULT_FORTNIGHTS,
  maxRangeDays = 366,
  weekStartsOn = 1,
  locale,
  label: labelProp,
  today,
  onValueChange,
  className,
  style: styleProp,
}: PeriodPickerProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const label = labelProp ?? config.texts.periodLabel;
  const resolvedLocale = locale ?? config.locale;
  const todayIso = today ?? toIsoDate(new Date());
  const [firstFortnight, secondFortnight] = fortnightStartDays;
  const options = useMemo<PeriodOptions>(
    () => ({ fortnightStartDays: [firstFortnight, secondFortnight], weekStartsOn }),
    [firstFortnight, secondFortnight, weekStartsOn],
  );

  // `value` (or the month of today) re-syncs the state when its days change, not its identity.
  const incoming = value ?? periodRange('month', todayIso);
  const source = sourceOf(incoming);
  const [state, setState] = useState<PickerState>(() => syncedState(incoming, options));
  let current = state;
  if (state.source !== source) {
    current = syncedState(incoming, options);
    setState(current);
  }
  const { range, preset, draft } = current;

  const [fromMonth, setFromMonth] = useFollowedMonth(draft.from, todayIso);
  const [toMonth, setToMonth] = useFollowedMonth(draft.to, todayIso);

  const emit = (next: PeriodValue, nextPreset: PeriodPreset) =>
    onValueChange?.({ from: next.from, to: next.to, preset: nextPreset });

  /** Applies a chip or step range when it is valid; otherwise only shows why. */
  const apply = (next: PeriodValue, nextPreset: PeriodPreset) => {
    const error = periodError(next, maxRangeDays, config.texts);
    if (error !== null) {
      setState((previous) => ({ ...previous, blocked: error }));
      return;
    }
    setState((previous) => ({
      ...previous,
      range: next,
      preset: nextPreset,
      draft: next,
      blocked: null,
    }));
    emit(next, nextPreset);
  };

  const choose = (chip: PeriodPreset) => {
    if (chip === 'custom') {
      // Opens the calendars on the current range; nothing changes until a day is picked.
      setState((previous) => ({
        ...previous,
        preset: 'custom',
        draft: previous.range,
        blocked: null,
      }));
      return;
    }
    // Rolling presets (last 30/90 days) always end today; the others keep today when it is
    // inside the current range.
    const anchor =
      isRollingPreset(chip) || (todayIso >= range.from && todayIso <= range.to)
        ? todayIso
        : range.from;
    apply(periodRange(chip, anchor, options), chip);
  };

  const step = (delta: -1 | 1) => apply(shiftPeriod(range, preset, delta, options), preset);

  /** A day picked in the calendars: applied and emitted only when the draft is valid. */
  const editDraft = (next: PeriodValue) => {
    if (periodError(next, maxRangeDays, config.texts) !== null) {
      setState((previous) => ({ ...previous, draft: next, blocked: null }));
      return;
    }
    setState((previous) => ({
      ...previous,
      range: next,
      preset: 'custom',
      draft: next,
      blocked: null,
    }));
    emit(next, 'custom');
  };
  const pickFrom = (day: CalendarDayView) => editDraft({ from: day.iso, to: draft.to });
  const pickTo = (day: CalendarDayView) => editDraft({ from: draft.from, to: day.iso });

  const error =
    current.blocked ??
    (preset === 'custom' ? periodError(draft, maxRangeDays, config.texts) : null);
  const rootClass = className ? `kc-period ${className}` : 'kc-period';

  return (
    <div className={rootClass} style={style}>
      <div className="kc-period__bar">
        <div className="kc-period__presets" role="group" aria-label={label}>
          {presets.map((chip) => {
            const active = chip === preset;
            return (
              <button
                key={chip}
                type="button"
                data-kc-part="chip"
                className={active ? 'kc-period__chip kc-period__chip--active' : 'kc-period__chip'}
                aria-pressed={active}
                onClick={() => choose(chip)}
              >
                {periodPresetLabel(chip, config.texts)}
              </button>
            );
          })}
        </div>
        <div className="kc-period__nav">
          <button
            type="button"
            data-kc-part="nav-button"
            className="kc-period__step"
            aria-label={config.texts.previousPeriod}
            onClick={() => step(-1)}
          >
            ‹
          </button>
          <span
            data-kc-part="label"
            className="kc-period__label"
            aria-live="polite"
            title={`${range.from} – ${range.to}`}
          >
            {periodLabel(range, preset, resolvedLocale, config.texts)}
          </span>
          <button
            type="button"
            data-kc-part="nav-button"
            className="kc-period__step"
            aria-label={config.texts.nextPeriod}
            onClick={() => step(1)}
          >
            ›
          </button>
        </div>
      </div>
      {preset === 'custom' && (
        <div className="kc-period__custom">
          <div data-kc-part="calendar" className="kc-period__calendar">
            <p className="kc-period__calendar-title">{config.texts.fromLabel}</p>
            <MonthCalendar
              label={config.texts.fromLabel}
              year={fromMonth.year}
              month={fromMonth.month}
              range={draft}
              selected={draft.from}
              today={todayIso}
              weekStartsOn={weekStartsOn}
              locale={resolvedLocale}
              showLegend={false}
              onDayClick={pickFrom}
              onMonthChange={setFromMonth}
            />
          </div>
          <div data-kc-part="calendar" className="kc-period__calendar">
            <p className="kc-period__calendar-title">{config.texts.toLabel}</p>
            <MonthCalendar
              label={config.texts.toLabel}
              year={toMonth.year}
              month={toMonth.month}
              range={draft}
              selected={draft.to}
              today={todayIso}
              weekStartsOn={weekStartsOn}
              locale={resolvedLocale}
              showLegend={false}
              onDayClick={pickTo}
              onMonthChange={setToMonth}
            />
          </div>
        </div>
      )}
      {error !== null && (
        <p data-kc-part="error" className="kc-period__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
