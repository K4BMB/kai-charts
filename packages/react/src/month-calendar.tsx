import { useMemo, type CSSProperties, type KeyboardEvent } from 'react';
import {
  buildMonthGrid,
  monthNavigation,
  shiftMonth,
  type CalendarDayView,
  type CalendarEvent,
  type CalendarKind,
  type CalendarLegendPosition,
  type CalendarNavStyle,
  type CalendarTodayStyle,
  createValueFormatter,
  type ValueFormat,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig, useThemedStyle, withTokens } from './config';

/** Payload of `onMonthChange`: the month the host should navigate to (`month` is 1–12). */
export interface MonthChangeEvent {
  year: number;
  month: number;
}

export interface MonthCalendarProps {
  /** Year shown; defaults to the current local year. */
  year?: number;
  /** Month shown, 1–12; defaults to the current local month. */
  month?: number;
  /** Events placed on the days (`date` is ISO `YYYY-MM-DD`). */
  events?: readonly CalendarEvent[];
  /** Declared event kinds: legend entries and dot colors. */
  kinds?: readonly CalendarKind[];
  /** ISO date highlighted as selected. */
  selected?: string;
  /** ISO range drawn as a band (`from` and `to` included), e.g. a period being picked. */
  range?: { from: string; to: string };
  /** ISO date considered today (defaults to the real local date; override in tests). */
  today?: string;
  /**
   * First ISO day that can be picked: earlier days are disabled buttons and ‹ stops at the month
   * that holds it.
   */
  min?: string;
  /** Last ISO day that can be picked: later days are disabled and › stops at its month. */
  max?: string;
  /** First day of the week: 0 = Sunday … 6 = Saturday. Default Monday. */
  weekStartsOn?: number;
  /** Show the legend with one total per kind. */
  showLegend?: boolean;
  /** Show the previous/next month buttons. */
  showNav?: boolean;
  /** Legend under the grid (default), above it, or none (same as `showLegend=false`). */
  legendPosition?: CalendarLegendPosition;
  /** Show the total per kind in the legend (default `true`). */
  showTotals?: boolean;
  /** Today's number: a ring (default) or filled like a selected day. */
  todayStyle?: CalendarTodayStyle;
  /** Month buttons: filled (default) or without background (`ghost`). */
  navStyle?: CalendarNavStyle;
  /** Minimum height of a day, px (`--kc-calendar-cell-size`; 44). */
  cellSize?: number;
  /** Corner radius of a day, px (`--kc-calendar-day-radius`; `--kc-radius`). */
  dayRadius?: number;
  /** Side of the month buttons, px (`--kc-calendar-nav-size`; 32). */
  navSize?: number;
  /** Diameter of the event dots, px (`--kc-calendar-dot-size`; 6). */
  dotSize?: number;
  /** Font size of the month title, px (`--kc-calendar-title-size`; 1.05em). */
  titleSize?: number;
  /** Font size of the weekday headers, px (`--kc-calendar-weekday-size`; 0.85em). */
  weekdaySize?: number;
  /** Format of the totals in the legend (`Intl` options or a function; default: locale number). */
  valueFormat?: ValueFormat;
  /** Free text under the legend; the part after the first `:` is rendered in bold. */
  footer?: string;
  /** Accessible name of the grid table. */
  label?: string;
  /** Locale for the month title and weekday names (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Replace the calendar by a skeleton with `aria-busy`. */
  loading?: boolean;
  /**
   * Called on click, Enter or Space over a day with its view (`iso`, `events`, `dots`…). Days
   * get the `--clickable` class only when provided.
   */
  onDayClick?: (day: CalendarDayView) => void;
  /**
   * Called by the nav buttons with the target month (`shiftMonth(year, month, ±1)`). The
   * calendar is controlled: the host must update `year`/`month`.
   */
  onMonthChange?: (event: MonthChangeEvent) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-calendar`). */
  className?: string;
  style?: CSSProperties;
}

const LOADING_HEIGHT = 320;
/** Reference week used by the core for the weekday labels: 2023-01-01 was a Sunday. */
const REFERENCE_SUNDAY = { year: 2023, month: 0, day: 1 };

/** Long weekday names (`lunes`) in column order, for the `abbr` of the headers. */
function longWeekdayNames(locale: string, weekStartsOn: number): string[] {
  const names = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  const start = ((weekStartsOn % 7) + 7) % 7;
  return Array.from({ length: 7 }, (_, i) =>
    names.format(
      new Date(
        REFERENCE_SUNDAY.year,
        REFERENCE_SUNDAY.month,
        REFERENCE_SUNDAY.day + ((start + i) % 7),
      ),
    ),
  );
}

/** Footer text split at its first colon: `Cumplimiento:` + `89,3 %` (bold). */
function splitFooter(footer: string): { text: string; strong: string } {
  const colon = footer.indexOf(':');
  if (colon < 0) return { text: footer, strong: '' };
  return { text: footer.slice(0, colon + 1), strong: footer.slice(colon + 1).trim() };
}

/**
 * Month calendar with event dots per day and kind, a legend with totals and a navigable
 * month. The grid comes from `buildMonthGrid` in `kai-charts-core`; same DOM as the Angular
 * `kc-month-calendar`.
 *
 * The month is controlled: the previous/next buttons call `onMonthChange` with the target
 * `{ year, month }` and the host updates `year`/`month`.
 *
 * ```tsx
 * <MonthCalendar year={year} month={month} events={events} kinds={kinds}
 *   selected="2026-10-09" footer="Cumplimiento: 89,3 %" onMonthChange={setPeriod} />
 * ```
 */
export function MonthCalendar({
  year,
  month,
  events = [],
  kinds = [],
  selected,
  range,
  today,
  min,
  max,
  weekStartsOn = 1,
  showLegend = true,
  showNav = true,
  legendPosition = 'bottom',
  showTotals = true,
  todayStyle = 'ring',
  navStyle = 'filled',
  cellSize,
  dayRadius,
  navSize,
  dotSize,
  titleSize,
  weekdaySize,
  valueFormat,
  footer = '',
  label = '',
  locale,
  loading = false,
  onDayClick,
  onMonthChange,
  className,
  style: styleProp,
}: MonthCalendarProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const now = new Date();
  const resolvedYear = year ?? now.getFullYear();
  const resolvedMonth = month ?? now.getMonth() + 1;

  // The range is compared by its ends, so a new object with the same days keeps the grid.
  const rangeFrom = range?.from;
  const rangeTo = range?.to;
  const grid = useMemo(
    () =>
      buildMonthGrid(resolvedYear, resolvedMonth, events, kinds, {
        weekStartsOn,
        today,
        selected,
        range:
          rangeFrom !== undefined && rangeTo !== undefined
            ? { from: rangeFrom, to: rangeTo }
            : undefined,
        locale: resolvedLocale,
        min,
        max,
      }),
    [
      resolvedYear,
      resolvedMonth,
      events,
      kinds,
      weekStartsOn,
      today,
      selected,
      rangeFrom,
      rangeTo,
      resolvedLocale,
      min,
      max,
    ],
  );
  const nav = useMemo(
    () => monthNavigation(resolvedYear, resolvedMonth, { min, max }),
    [resolvedYear, resolvedMonth, min, max],
  );
  const weekdayNames = useMemo(
    () => longWeekdayNames(resolvedLocale, weekStartsOn),
    [resolvedLocale, weekStartsOn],
  );
  const footerParts = useMemo(() => splitFooter(footer), [footer]);

  const clickable = onDayClick !== undefined;
  const activate = (day: CalendarDayView, event?: KeyboardEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    // A day outside `min` / `max` emits nothing.
    if (day.disabled) return;
    onDayClick?.(day);
  };
  const onDayKeyDown = (day: CalendarDayView, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(day, event);
  };
  const navigate = (delta: -1 | 1) =>
    onMonthChange?.(shiftMonth(resolvedYear, resolvedMonth, delta));

  const rootClasses = ['kc-chart', 'kc-calendar'];
  if (todayStyle === 'filled') rootClasses.push('kc-calendar--today-filled');
  if (navStyle === 'ghost') rootClasses.push('kc-calendar--nav-ghost');
  if (legendPosition === 'top') rootClasses.push('kc-calendar--legend-top');
  if (className) rootClasses.push(className);
  const rootClass = rootClasses.join(' ');
  const rootStyle = withTokens(style, [
    ['--kc-calendar-cell-size', cellSize, 'px'],
    ['--kc-calendar-day-radius', dayRadius, 'px'],
    ['--kc-calendar-nav-size', navSize, 'px'],
    ['--kc-calendar-dot-size', dotSize, 'px'],
    ['--kc-calendar-title-size', titleSize, 'px'],
    ['--kc-calendar-weekday-size', weekdaySize, 'px'],
  ]);
  const legendShown = showLegend && legendPosition !== 'none' && grid.kinds.length > 0;
  const legend = legendShown ? (
    <ul data-kc-part="legend" className="kc-calendar__legend">
      {grid.kinds.map((kind) => (
        <li key={kind.kind} data-kc-part="legend-item" className="kc-calendar__legend-item">
          <i
            data-kc-part="legend-marker"
            className="kc-calendar__legend-swatch"
            style={{ background: kind.color }}
          />
          {kind.name}
          {showTotals && <span className="kc-calendar__legend-total">{formatter(kind.total)}</span>}
        </li>
      ))}
    </ul>
  ) : null;

  if (loading) {
    return (
      <div className={rootClass} style={rootStyle}>
        <ChartState kind="loading" height={LOADING_HEIGHT} text={config.loadingText} />
      </div>
    );
  }

  return (
    <div className={rootClass} style={rootStyle}>
      <div className="kc-calendar__head">
        {showNav && (
          <button
            type="button"
            data-kc-part="nav-button"
            className="kc-calendar__nav"
            aria-label={config.texts.previousMonth}
            disabled={!nav.previous || undefined}
            onClick={() => navigate(-1)}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 3 5 8l5 5" />
            </svg>
          </button>
        )}
        <h3 data-kc-part="title" className="kc-calendar__title" aria-live="polite">
          {grid.title}
        </h3>
        {showNav && (
          <button
            type="button"
            data-kc-part="nav-button"
            className="kc-calendar__nav"
            aria-label={config.texts.nextMonth}
            disabled={!nav.next || undefined}
            onClick={() => navigate(1)}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 3l5 5-5 5" />
            </svg>
          </button>
        )}
      </div>
      {legendPosition === 'top' && legend}
      <table className="kc-calendar__grid" role="grid" aria-label={label || undefined}>
        <thead>
          <tr>
            {grid.weekdays.map((weekday, i) => (
              <th
                key={i}
                scope="col"
                data-kc-part="weekday"
                className="kc-calendar__weekday"
                abbr={weekdayNames[i]}
              >
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.weeks.map((week, w) => (
            <tr key={w}>
              {week.map((day) => {
                const classes = ['kc-calendar__day'];
                if (!day.inMonth) classes.push('kc-calendar__day--outside');
                if (day.isToday) classes.push('kc-calendar__day--today');
                if (day.isSelected) classes.push('kc-calendar__day--selected');
                if (day.inRange) classes.push('kc-calendar__day--in-range');
                if (day.rangeStart) classes.push('kc-calendar__day--range-start');
                if (day.rangeEnd) classes.push('kc-calendar__day--range-end');
                if (day.weekend) classes.push('kc-calendar__day--weekend');
                if (clickable) classes.push('kc-calendar__day--clickable');
                if (day.disabled) classes.push('kc-calendar__day--disabled');
                return (
                  <td key={day.iso} className="kc-calendar__cell">
                    <button
                      type="button"
                      data-kc-part="day"
                      className={classes.join(' ')}
                      aria-pressed={day.isSelected ? true : undefined}
                      aria-label={day.ariaLabel}
                      data-date={day.iso}
                      disabled={day.disabled || undefined}
                      onClick={clickable ? () => activate(day) : undefined}
                      onKeyDown={clickable ? (event) => onDayKeyDown(day, event) : undefined}
                    >
                      <span className="kc-calendar__number">{day.day}</span>
                      <span className="kc-calendar__dots" aria-hidden="true">
                        {day.dots.map((dot) => (
                          <i
                            key={dot.kind}
                            data-kc-part="dot"
                            className={
                              dot.count > 1
                                ? 'kc-calendar__dot kc-calendar__dot--many'
                                : 'kc-calendar__dot'
                            }
                            style={{ '--kc-dot-color': dot.color } as CSSProperties}
                          />
                        ))}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {legendPosition !== 'top' && legend}
      {footer !== '' && (
        <p data-kc-part="caption" className="kc-calendar__footer">
          {footerParts.text}
          {footerParts.strong !== '' && (
            <>
              {' '}
              <strong>{footerParts.strong}</strong>
            </>
          )}
        </p>
      )}
    </div>
  );
}
