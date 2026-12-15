import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import {
  PERIOD_PRESETS,
  activePeriodChip,
  clampPeriod,
  currentPeriod,
  parseIsoDate,
  periodChipRange,
  periodChips,
  periodError,
  periodLabel,
  periodSelection,
  periodStep,
  toIsoDate,
  type CalendarDayView,
  type PeriodChange,
  type PeriodChip,
  type PeriodPickerContext,
  type PeriodPreset,
  type PeriodSelection,
  type PeriodShortcut,
  type PeriodValue,
} from 'kai-charts-core';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { MonthCalendar, type MonthChangeEvent } from './month-calendar';

export interface PeriodPickerProps {
  /**
   * Applied range (ISO days, both included); default: the month of `today` cut to `min` / `max`.
   * Re-syncs the picker when its days change, unless they are the last range it emitted (a host
   * that writes the change back keeps the chip it pressed). A `PeriodChange` handed back keeps
   * its `preset` and `shortcut`.
   */
  value?: PeriodValue | PeriodChange;
  /** Preset chips, in this order (default: the six calendar ones). */
  presets?: readonly PeriodPreset[];
  /** Chips of the app (e.g. «Toda la jornada»), shown before «Personalizado». */
  customPresets?: readonly PeriodShortcut[];
  /** First ISO day that can be applied: chips, arrows and calendar days never go before it. */
  min?: string;
  /** Last ISO day that can be applied: chips, arrows and calendar days never go after it. */
  max?: string;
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
   * picked in the calendars and for `customPresets`, whose id comes in `shortcut`). Invalid
   * ranges are never emitted.
   */
  onValueChange?: (change: PeriodChange) => void;
  /** Extra classes for the root element (which always carries `kc-period`). */
  className?: string;
  style?: CSSProperties;
}

interface PickerState {
  /** `from|to` of the `value` this state was last synced from. */
  source: string;
  /** `from|to` of the last range emitted since that sync (`''` when none). */
  emitted: string;
  /** Applied range and the preset / shortcut that produced it. */
  range: PeriodValue;
  selection: PeriodSelection;
  /** Range being edited in the custom calendars (may be invalid). */
  draft: PeriodValue;
  /** Error of the last rejected chip or step change. */
  blocked: string | null;
}

const DEFAULT_FORTNIGHTS: readonly [number, number] = [1, 16];

const NO_SHORTCUTS: readonly PeriodShortcut[] = [];

const sourceOf = (value: PeriodValue) => `${value.from}|${value.to}`;

function syncedState(value: PeriodValue | PeriodChange, context: PeriodPickerContext): PickerState {
  const range = { from: value.from, to: value.to };
  return {
    source: sourceOf(range),
    emitted: '',
    range,
    selection: periodSelection(value, context),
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
 * Period selector of a report: preset chips (week, fortnight, month, quarter, year, custom, and
 * optionally today, yesterday, last 7/30/90 days), the app's own chips (`customPresets`), ‹ ›
 * navigation of the active period, a human label (`Nov 2026`, `1–15 oct 2026`, `Sem 42`) and, in
 * custom mode, two month calendars ("Desde" / "Hasta") that edit a draft range. `min` / `max`
 * bound every chip, arrow and calendar day. Every date rule comes from `kai-charts-core`
 * (`periodChips`, `periodChipRange`, `periodStep`, `periodSelection`, `activePeriodChip`); same
 * DOM as the Angular `kc-period-picker`.
 *
 * The picker keeps its own range (initialised from `value` and reset whenever `value` changes to
 * a range it did not emit itself) and emits every applied change, so it works whether or not the
 * host writes `value` back.
 *
 * ```tsx
 * <PeriodPicker value={period} onValueChange={({ from, to }) => setPeriod({ from, to })} />
 * ```
 */
export function PeriodPicker({
  value,
  presets = PERIOD_PRESETS,
  customPresets = NO_SHORTCUTS,
  min,
  max,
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
  const context = useMemo<PeriodPickerContext>(
    () => ({
      today: todayIso,
      presets,
      shortcuts: customPresets,
      min,
      max,
      fortnightStartDays: [firstFortnight, secondFortnight],
      weekStartsOn,
    }),
    [todayIso, presets, customPresets, min, max, firstFortnight, secondFortnight, weekStartsOn],
  );

  // `value` (or the month of today cut to the bounds) re-syncs the state when its days change,
  // not its identity; the range the picker just emitted, written back, only moves `source`.
  let incoming: PeriodValue | PeriodChange;
  if (value) {
    incoming = value;
  } else {
    const month = currentPeriod('month', parseIsoDate(todayIso) ?? new Date(), context);
    incoming = clampPeriod(month, context) ?? month;
  }
  const source = sourceOf(incoming);
  const [state, setState] = useState<PickerState>(() => syncedState(incoming, context));
  let current = state;
  if (state.source !== source) {
    current = source === state.emitted ? { ...state, source } : syncedState(incoming, context);
    setState(current);
  }
  const { range, selection, draft } = current;

  const [fromMonth, setFromMonth] = useFollowedMonth(draft.from, todayIso);
  const [toMonth, setToMonth] = useFollowedMonth(draft.to, todayIso);

  const emit = (next: PeriodValue, nextSelection: PeriodSelection) =>
    onValueChange?.({
      from: next.from,
      to: next.to,
      preset: nextSelection.preset,
      ...(nextSelection.shortcut !== null ? { shortcut: nextSelection.shortcut } : {}),
    });

  /** Applies a chip or step range when it is valid; otherwise only shows why. */
  const apply = (next: PeriodValue, nextSelection: PeriodSelection) => {
    const error = periodError(next, maxRangeDays, config.texts);
    if (error !== null) {
      setState((previous) => ({ ...previous, blocked: error }));
      return;
    }
    setState((previous) => ({
      ...previous,
      emitted: sourceOf(next),
      range: next,
      selection: nextSelection,
      draft: next,
      blocked: null,
    }));
    emit(next, nextSelection);
  };

  const choose = (chip: PeriodChip) => {
    if (chip.disabled) return;
    if (chip.preset === 'custom' && chip.shortcut === null) {
      // Opens the calendars on the current range; nothing changes until a day is picked.
      setState((previous) => ({
        ...previous,
        selection: { preset: 'custom', shortcut: null },
        draft: previous.range,
        blocked: null,
      }));
      return;
    }
    const next = periodChipRange(chip, range, context);
    if (next !== null) apply(next, { preset: chip.preset, shortcut: chip.shortcut });
  };

  // ‹ › move the range by its period (or its length) and keep the selection; `null` = past a bound.
  const previousRange = periodStep(range, selection.preset, -1, context);
  const nextRange = periodStep(range, selection.preset, 1, context);
  const step = (target: PeriodValue | null) => {
    if (target !== null) apply(target, selection);
  };

  /** A day picked in the calendars: applied and emitted only when the draft is valid. */
  const editDraft = (next: PeriodValue) => {
    if (periodError(next, maxRangeDays, config.texts) !== null) {
      setState((previous) => ({ ...previous, draft: next, blocked: null }));
      return;
    }
    const custom: PeriodSelection = { preset: 'custom', shortcut: null };
    setState((previous) => ({
      ...previous,
      emitted: sourceOf(next),
      range: next,
      selection: custom,
      draft: next,
      blocked: null,
    }));
    emit(next, custom);
  };
  const pickFrom = (day: CalendarDayView) => editDraft({ from: day.iso, to: draft.to });
  const pickTo = (day: CalendarDayView) => editDraft({ from: draft.from, to: day.iso });

  const chips = periodChips(range, context, config.texts);
  const activeChip = activePeriodChip(range, selection, context);
  // «Personalizado», a day pick or a range that matches nothing; never a shortcut.
  const showCalendars = selection.preset === 'custom' && selection.shortcut === null;
  const error =
    current.blocked ?? (showCalendars ? periodError(draft, maxRangeDays, config.texts) : null);
  const rootClass = className ? `kc-period ${className}` : 'kc-period';

  return (
    <div className={rootClass} style={style}>
      <div className="kc-period__bar">
        <div className="kc-period__presets" role="group" aria-label={label}>
          {chips.map((chip) => {
            const active = chip.key === activeChip;
            return (
              <button
                key={chip.key}
                type="button"
                data-kc-part="chip"
                className={active ? 'kc-period__chip kc-period__chip--active' : 'kc-period__chip'}
                aria-pressed={active}
                disabled={chip.disabled}
                data-shortcut={chip.shortcut ?? undefined}
                onClick={() => choose(chip)}
              >
                {chip.label}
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
            disabled={previousRange === null}
            onClick={() => step(previousRange)}
          >
            ‹
          </button>
          <span
            data-kc-part="label"
            className="kc-period__label"
            aria-live="polite"
            title={`${range.from} – ${range.to}`}
          >
            {periodLabel(range, selection.preset, resolvedLocale, config.texts)}
          </span>
          <button
            type="button"
            data-kc-part="nav-button"
            className="kc-period__step"
            aria-label={config.texts.nextPeriod}
            disabled={nextRange === null}
            onClick={() => step(nextRange)}
          >
            ›
          </button>
        </div>
      </div>
      {showCalendars && (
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
              min={min}
              max={max}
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
              min={min}
              max={max}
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
