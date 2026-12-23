import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  DEFAULT_TIMETABLE_DAYS,
  computeTimetable,
  defaultTimetableDay,
  edgeTooltipPlacement,
  localHHmm,
  timetableCsv,
  type TimetableColorBy,
  type TimetableEvent,
  type TimetableEventView,
  type TimetableRange,
  type TooltipRowsFn,
  type TooltipState,
  type TooltipTheme,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { downloadCsv } from './download-csv';
import { usePrinting } from './scroll-axis';
import { Tooltip } from './tooltip';
import { useContainerWidth } from './use-container-width';
import { useFontSizes } from './use-font-sizes';
import type { RenderEmpty, RenderTooltip } from './templates';

/** Payload of `onEventClick`: the original event and its index in `events`. */
export interface TimetableEventClickEvent {
  datum: TimetableEvent;
  index: number;
}

/** `'auto'` (default) is compact under `COMPACT_BREAKPOINT_PX` of host width. */
export type TimetableDensityProp = 'comfortable' | 'compact' | 'auto';

export interface TimetableProps {
  /** Column labels (default Lun…Sáb). */
  days?: readonly string[];
  /** `HH:mm` bounds and row step (default `07:00`–`21:00` / 30). */
  range?: Partial<TimetableRange>;
  /** Classes / bookings: `{ id, day, start, end, title, subtitle?, group?, conflict?, color?, meta? }`. */
  events?: readonly TimetableEvent[];
  /** `'group'` (default): palette by group; `'conflict'`: muted, conflicts critical; `'none'`: one colour. */
  colorBy?: TimetableColorBy;
  /** `'comfortable'`: the whole week; `'compact'`: one day with a switcher; `'auto'` (default): compact under 640 px. */
  density?: TimetableDensityProp;
  /** Day shown in compact mode (controlled when given; default today's weekday if it is in `days`, else 0). */
  day?: number;
  /** Reported when the compact switcher changes the day (click or ← →). */
  onDayChange?: (day: number) => void;
  /** Draw the «Ahora» line (`now` or the local time, refreshed every minute). */
  nowLine?: boolean;
  /** `HH:mm` override of the current time (tests, fixed reports). */
  now?: string;
  /** Pixels per hour (default 48). */
  hourHeight?: number;
  /** Empty-state text (defaults to `texts.timetableEmpty`, «Sin clases»). */
  emptyText?: string;
  /** Accessible name of the plot and caption of the mirror table. */
  label?: string;
  loading?: boolean;
  /** Mirror table: día, inicio, fin, título, subtítulo, grupo. */
  showTable?: boolean;
  /** «Descargar CSV» button (`day,start,end,title,subtitle,group,conflict`). */
  csv?: boolean;
  /** File name of the download (`.csv` is appended). Default `horario`. */
  csvFileName?: string;
  /** Adds a halo behind the block texts so a rasterised export stays readable. */
  printable?: boolean;
  /** Click, Enter or Space on a block. */
  onEventClick?: (event: TimetableEventClickEvent) => void;
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  tooltipTheme?: TooltipTheme;
  /** Consumer hook over the tooltip rows. */
  tooltipRows?: TooltipRowsFn;
  /** Replaces the empty placeholder text (the box and role stay). */
  renderEmpty?: RenderEmpty;
  /** The body of the tooltip (box, position and `aria-hidden` stay). */
  renderTooltip?: RenderTooltip;
  /** Extra classes for the root element (which always carries `kc-chart kc-timetable`). */
  className?: string;
  style?: CSSProperties;
}

/** Host width under which `density: 'auto'` switches to the compact single-day layout. */
export const COMPACT_BREAKPOINT_PX = 640;
const LOADING_HEIGHT = 240;
const TEXT_PAD = 6;
/** Headers of the mirror table (no `KcTexts` keys exist for them). */
const TABLE_HEADERS = ['Día', 'Inicio', 'Fin', 'Título', 'Subtítulo', 'Grupo'] as const;

/** The local `HH:mm`, refreshed every minute while `active` and no override is given. */
function useClock(active: boolean, override: string | undefined): string | null {
  const [clock, setClock] = useState<string | null>(() =>
    active && override === undefined ? localHHmm() : null,
  );
  useEffect(() => {
    if (!active || override !== undefined) {
      setClock(null);
      return undefined;
    }
    setClock(localHHmm());
    const timer = setInterval(() => setClock(localHHmm()), 60_000);
    return () => clearInterval(timer);
  }, [active, override]);
  if (!active) return null;
  return override ?? clock;
}

/**
 * Weekly schedule grid: columns = days, rows = time, each event a block spanning its real
 * start–end; overlapping blocks share the column (lanes) and get the conflict outline. Compact
 * mode (narrow hosts) shows one day with a switcher; printing always draws the whole week.
 * Geometry, lanes and colours from `computeTimetable` of `kai-charts-core`; same DOM as the
 * Angular `kc-timetable`.
 *
 * ```tsx
 * <Timetable events={classes} colorBy="group" nowLine csv showTable onEventClick={open} />
 * ```
 */
export function Timetable({
  days = DEFAULT_TIMETABLE_DAYS,
  range,
  events = [],
  colorBy = 'group',
  density = 'auto',
  day: dayProp,
  onDayChange,
  nowLine = false,
  now,
  hourHeight,
  emptyText,
  label = '',
  loading = false,
  showTable = false,
  csv = false,
  csvFileName = 'horario',
  printable = false,
  onEventClick,
  tooltipTheme: tooltipThemeProp,
  tooltipRows,
  renderEmpty,
  renderTooltip,
  className,
  style: styleProp,
}: TimetableProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const texts = config.texts;
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  const rootRef = useRef<HTMLDivElement>(null);
  const switchRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  const fonts = useFontSizes(rootRef);
  const printing = usePrinting();
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const uid = useId();

  // Uncontrolled day unless `day` is given (then the host decides on `onDayChange`).
  const [internalDay, setInternalDay] = useState(() => defaultTimetableDay(days));
  const selectedDay = dayProp ?? internalDay;
  const setDay = useCallback(
    (next: number) => {
      const clamped = Math.min(days.length - 1, Math.max(0, next));
      if (dayProp === undefined) setInternalDay(clamped);
      onDayChange?.(clamped);
    },
    [days.length, dayProp, onDayChange],
  );

  const compact =
    !printing && (density === 'compact' || (density === 'auto' && width < COMPACT_BREAKPOINT_PX));
  const nowText = useClock(nowLine, now);

  const layout = useMemo(
    () =>
      computeTimetable({
        days,
        range,
        events,
        colorBy,
        width,
        hourHeight,
        now: nowText,
        density: compact ? 'compact' : 'comfortable',
        selectedDay,
        fontSize: fonts.value,
        texts: {
          timetableConflict: texts.timetableConflict,
          timetableDuration: texts.timetableDuration,
        },
      }),
    [
      days,
      range,
      events,
      colorBy,
      width,
      hourHeight,
      nowText,
      compact,
      selectedDay,
      fonts.value,
      texts,
    ],
  );

  const activate = (view: TimetableEventView) =>
    onEventClick?.({ datum: view.event, index: view.index });

  const show = (view: TimetableEventView, target: EventTarget | null) => {
    const el = target as SVGGraphicsElement | null;
    const plot = rootRef.current?.querySelector<HTMLElement>('.kc-plot');
    const rect = el?.getBoundingClientRect();
    const base = plot?.getBoundingClientRect();
    if (!rect || !base) return;
    const x = rect.left - base.left + rect.width / 2;
    const y = rect.top - base.top;
    const rows = [
      ...(view.subtitle ? [{ name: '', value: view.subtitle }] : []),
      { name: '', value: `${view.startText} – ${view.endText} · ${view.durationText}` },
      ...(view.group ? [{ name: '', value: view.group, color: view.color }] : []),
      ...(view.conflictText ? [{ name: '', value: view.conflictText, active: true }] : []),
    ];
    setTooltip({
      x,
      y,
      placement: edgeTooltipPlacement(x, base.width),
      title: view.label,
      rows,
      index: view.index,
    });
  };

  const onEventKeyDown = (event: KeyboardEvent<SVGGElement>, view: TimetableEventView) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(view);
    } else if (event.key === 'Escape') {
      setTooltip(null);
    }
  };

  const onSwitchKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = Math.min(days.length - 1, Math.max(0, selectedDay + delta));
    if (next === selectedDay) return;
    setDay(next);
    switchRef.current
      ?.querySelectorAll<HTMLButtonElement>('button[data-kc-part="day-button"]')
      [next]?.focus();
  };

  const exportCsv = () => downloadCsv(timetableCsv(events, days), csvFileName);

  const classes = ['kc-chart', 'kc-timetable'];
  if (compact) classes.push('kc-timetable--compact');
  if (printable) classes.push('kc-timetable--printable');
  if (className) classes.push(className);
  const rootClass = classes.join(' ');

  let content;
  if (loading) {
    content = <ChartState kind="loading" height={LOADING_HEIGHT} text={config.loadingText} />;
  } else if (layout.empty) {
    content = (
      <ChartState
        kind="empty"
        height={LOADING_HEIGHT}
        text={emptyText ?? texts.timetableEmpty}
        renderEmpty={renderEmpty}
      />
    );
  } else {
    const l = layout;
    const gutterRight = l.gutter.width - 4;
    const plotRight = l.width;
    const titleSize = fonts.value;
    const subtitleSize = Math.round(fonts.value * 0.9);
    content = (
      <>
        {compact && (
          <div
            ref={switchRef}
            data-kc-part="day-switch"
            className="kc-timetable__day-switch"
            role="group"
            aria-label={label || undefined}
            onKeyDown={onSwitchKeyDown}
          >
            {days.map((name, index) => (
              <button
                key={index}
                type="button"
                data-kc-part="day-button"
                className="kc-timetable__day-button"
                aria-pressed={index === selectedDay}
                onClick={() => setDay(index)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <div className="kc-plot">
          <svg
            className="kc-svg kc-timetable__svg"
            data-kc-part="plot"
            viewBox={`0 0 ${l.width} ${l.height}`}
            role="group"
            aria-label={label || undefined}
          >
            {l.rows.map((row) => (
              <line
                key={row.minutes}
                data-kc-part="grid-line"
                className={
                  row.major
                    ? 'kc-timetable__grid-line'
                    : 'kc-timetable__grid-line kc-timetable__grid-line--minor'
                }
                x1={l.gutter.width}
                y1={row.y}
                x2={plotRight}
                y2={row.y}
              />
            ))}
            {l.rows
              .filter((row) => row.major)
              .map((row) => (
                <text
                  key={`t-${row.minutes}`}
                  data-kc-part="time-label"
                  className="kc-timetable__time-label kc-tick"
                  x={gutterRight}
                  y={row.y + 4}
                >
                  {row.label}
                </text>
              ))}
            {l.days.map((d) => (
              <g key={d.index}>
                <line
                  className="kc-timetable__day-line"
                  x1={d.x}
                  y1={l.header.height}
                  x2={d.x}
                  y2={l.height}
                />
                <text
                  data-kc-part="day-header"
                  className="kc-timetable__day-header"
                  x={d.x + d.width / 2}
                  y={l.header.height - 8}
                >
                  {d.label}
                </text>
              </g>
            ))}
            {l.events.map((view) => {
              const clickable = onEventClick !== undefined;
              const titleText = view.conflictText
                ? `${view.description} · ${view.conflictText}`
                : view.description;
              const clipId = `${uid}-${String(view.id)}`;
              return (
                <g
                  key={view.id}
                  data-kc-part="event"
                  className="kc-timetable__event"
                  data-id={String(view.id)}
                  data-day={view.day}
                  data-conflict={view.conflict ? 'true' : 'false'}
                  style={{ '--kc-timetable-color': view.color } as CSSProperties}
                  tabIndex={0}
                  role={clickable ? 'button' : undefined}
                  aria-label={titleText}
                  onMouseEnter={(e) => show(view, e.currentTarget)}
                  onMouseLeave={() => setTooltip(null)}
                  onFocus={(e) => show(view, e.currentTarget)}
                  onBlur={() => setTooltip(null)}
                  onClick={clickable ? () => activate(view) : undefined}
                  onKeyDown={(e) => onEventKeyDown(e, view)}
                >
                  <title>{titleText}</title>
                  <clipPath id={clipId}>
                    <rect
                      x={view.x + 1}
                      y={view.y + 1}
                      width={Math.max(0, view.width - 2)}
                      height={Math.max(0, view.height - 2)}
                    />
                  </clipPath>
                  <rect
                    data-kc-part="block"
                    className="kc-timetable__block"
                    x={view.x + 1}
                    y={view.y + 1}
                    width={Math.max(0, view.width - 2)}
                    height={Math.max(0, view.height - 2)}
                  />
                  <text
                    data-kc-part="title"
                    className="kc-timetable__title"
                    x={view.x + TEXT_PAD}
                    y={view.y + TEXT_PAD + titleSize}
                    clipPath={`url(#${clipId})`}
                  >
                    {view.label}
                  </text>
                  {view.fits && view.subtitle && (
                    <text
                      data-kc-part="subtitle"
                      className="kc-timetable__subtitle"
                      x={view.x + TEXT_PAD}
                      y={view.y + TEXT_PAD + titleSize + subtitleSize + 2}
                      clipPath={`url(#${clipId})`}
                    >
                      {view.subtitle}
                    </text>
                  )}
                </g>
              );
            })}
            {nowLine && l.nowY !== null && (
              <>
                <line
                  data-kc-part="now-line"
                  className="kc-timetable__now-line"
                  x1={l.gutter.width}
                  y1={l.nowY}
                  x2={plotRight}
                  y2={l.nowY}
                />
                <text className="kc-timetable__now-label" x={gutterRight} y={l.nowY + 4}>
                  {texts.timetableNow}
                </text>
              </>
            )}
          </svg>
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {l.groups.length > 0 && (
          <div data-kc-part="legend" className="kc-timetable__legend">
            {l.groups.map((g) => (
              <span
                key={g.key}
                data-kc-part="legend-item"
                className="kc-timetable__legend-item"
                style={{ '--kc-timetable-color': g.color } as CSSProperties}
              >
                <i className="kc-timetable__legend-swatch" aria-hidden="true" />
                <span>{g.key}</span>
              </span>
            ))}
          </div>
        )}
        {csv && (
          <div className="kc-timetable__actions">
            <button
              type="button"
              data-kc-part="csv"
              className="kc-timetable__csv"
              disabled={events.length === 0}
              onClick={exportCsv}
            >
              {texts.timetableCsv}
            </button>
          </div>
        )}
        {showTable && (
          <div className="kc-table-wrap" data-kc-part="mirror-table">
            <table className="kc-table">
              {label && <caption>{label}</caption>}
              <thead>
                <tr>
                  {TABLE_HEADERS.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {events.map((e, i) => (
                  <tr key={`${e.id}-${i}`}>
                    <th scope="row">{days[e.day] ?? String(e.day)}</th>
                    <td>{e.start}</td>
                    <td>{e.end}</td>
                    <td>{e.title}</td>
                    <td>{e.subtitle ?? ''}</td>
                    <td>{e.group ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClass} style={style}>
      {content}
    </div>
  );
}
