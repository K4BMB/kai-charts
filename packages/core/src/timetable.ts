import { seriesColor } from './palette.js';
import { KC_TEXTS, KcTexts } from './texts.js';
import { round2 } from './text.js';
import { severityColor } from './tone.js';

/** One class / booking of a weekly schedule. Times are `HH:mm` (24 h). */
export interface TimetableEvent {
  /** Stable id for events, keys and `conflictsWith`. */
  id: string | number;
  /** Index into `days` (0 = first column). */
  day: number;
  start: string;
  end: string;
  title: string;
  subtitle?: string;
  /** Category that drives the colour when `colorBy: 'group'`. */
  group?: string;
  /** Explicit flag: `true` marks the block even without overlap, `false` never marks it. */
  conflict?: boolean;
  /** Any CSS colour; wins over `colorBy`. */
  color?: string;
  meta?: unknown;
}

/** Vertical scale of the grid: `HH:mm` bounds and the step of the rows. */
export interface TimetableRange {
  start: string;
  end: string;
  stepMinutes: number;
}

export type TimetableColorBy = 'group' | 'conflict' | 'none';
export type TimetableDensity = 'comfortable' | 'compact';

export const DEFAULT_TIMETABLE_DAYS: readonly string[] = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DEFAULT_TIMETABLE_RANGE: TimetableRange = {
  start: '07:00',
  end: '21:00',
  stepMinutes: 30,
};
/** Default pixels per hour (`hourHeight`). */
export const TIMETABLE_HOUR_PX = 48;
/** Default width of the time axis (gutter) and height of the day header, px. */
export const TIMETABLE_GUTTER_PX = 44;
export const TIMETABLE_HEADER_PX = 24;
/** Colour of the non-conflicting blocks when `colorBy: 'conflict'`. */
export const TIMETABLE_MUTED_COLOR =
  'var(--kc-timetable-muted, var(--kc-muted, color-mix(in srgb, currentColor 45%, transparent)))';

export interface TimetableOptions {
  /** Column labels (default Lun…Sáb). */
  days?: readonly string[] | null;
  range?: Partial<TimetableRange> | null;
  events?: readonly TimetableEvent[] | null;
  /** `'group'` (default): palette by group in first-seen order; `'conflict'`: muted, conflicts critical; `'none'`: one colour. */
  colorBy?: TimetableColorBy | null;
  /** Total width in px (the renderer measures the host). */
  width: number;
  /** Pixels per hour (default 48). */
  hourHeight?: number | null;
  gutterWidth?: number | null;
  headerHeight?: number | null;
  /** `HH:mm` of the now line; `null`/`undefined` draws none. */
  now?: string | null;
  /** `'compact'`: only `selectedDay` at full width (one day per screen). */
  density?: TimetableDensity | null;
  /** Day shown in compact mode (clamped; default 0). */
  selectedDay?: number | null;
  /** Font size of the block texts, px (default 12): decides `fits`. */
  fontSize?: number | null;
  texts?: Partial<Pick<KcTexts, 'timetableConflict' | 'timetableDuration'>> | null;
}

export interface TimetableDayView {
  /** Index into `days` (the compact layout keeps the real index). */
  index: number;
  label: string;
  x: number;
  width: number;
}

export interface TimetableRowView {
  /** Minutes since midnight. */
  minutes: number;
  /** `07:30`. */
  label: string;
  y: number;
  /** On the hour: thicker line and a time label in the gutter. */
  major: boolean;
}

export interface TimetableEventView {
  event: TimetableEvent;
  /** Position in the original `events` (the click event reports it). */
  index: number;
  id: string | number;
  day: number;
  /** Minutes since midnight, clipped to the range. */
  startMinutes: number;
  endMinutes: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Column inside its overlap cluster (0-based) and columns of the cluster. */
  lane: number;
  lanes: number;
  color: string;
  conflict: boolean;
  /** Ids of the events of the same day whose interval intersects this one. */
  conflictsWith: (string | number)[];
  /** `08:30`, `10:00` (as given, not clipped). */
  startText: string;
  endText: string;
  /** `1 h 30 min`. */
  durationText: string;
  /** The title. */
  label: string;
  subtitle?: string;
  group?: string;
  /** Height ≥ 2 text lines: the subtitle is drawn. */
  fits: boolean;
  /** `título · 08:30–10:00 · 1 h 30 min` (the `<title>` of the block). */
  description: string;
  /** `Choque con A, B`, or `null` without conflicts. */
  conflictText: string | null;
}

/** A group of the legend (`colorBy: 'group'`), in first-seen order. */
export interface TimetableGroupView {
  key: string;
  color: string;
}

export interface TimetableLayout {
  width: number;
  height: number;
  header: { height: number };
  gutter: { width: number };
  days: TimetableDayView[];
  rows: TimetableRowView[];
  events: TimetableEventView[];
  /** y of the now line, or `null` (no `now` or outside the range). */
  nowY: number | null;
  /** No drawable event at all (the compact layout still reports the whole set). */
  empty: boolean;
  compact: boolean;
  /** Day shown in compact mode (`null` when comfortable). */
  selectedDay: number | null;
  groups: TimetableGroupView[];
  range: TimetableRange;
}

/** Minutes since midnight of an `HH:mm` text, or `null` when it is not a valid 24 h time. */
export function parseHHmm(text: string | null | undefined): number | null {
  if (typeof text !== 'string') return null;
  const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(text);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours > 24 || minutes > 59 || (hours === 24 && minutes > 0)) return null;
  return hours * 60 + minutes;
}

/** `HH:mm` of minutes since midnight. */
export function formatHHmm(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** `1 h 30 min`, `2 h`, `45 min` (`0 min` for nothing). */
export function formatDuration(
  minutes: number,
  text: KcTexts['timetableDuration'] = KC_TEXTS.timetableDuration,
): string {
  const total = Math.max(0, Math.round(minutes));
  return text(Math.floor(total / 60), total % 60);
}

/** `HH:mm` of a date in local time (what the renderers pass as `now`). */
export function localHHmm(date: Date = new Date()): string {
  return formatHHmm(date.getHours() * 60 + date.getMinutes());
}

/**
 * Default compact day: the weekday of `date` (Mon = 0 … Sun = 6) when `days` has that many
 * columns, else 0.
 */
export function defaultTimetableDay(days: readonly string[], date: Date = new Date()): number {
  const weekday = (date.getDay() + 6) % 7;
  return weekday < days.length ? weekday : 0;
}

interface Interval {
  index: number;
  id: string | number;
  day: number;
  start: number;
  end: number;
}

interface ConflictInfo {
  lane: number;
  lanes: number;
  conflict: boolean;
  conflictsWith: (string | number)[];
}

/**
 * Overlap clusters and greedy lanes per day. Events of the same day whose intervals intersect
 * (touching does not count) form a cluster; every member of a cluster with ≥ 2 lanes is a
 * conflict unless the input says `conflict: false`; an input `conflict: true` is kept as is.
 */
function resolveLanes(
  intervals: readonly Interval[],
  events: readonly TimetableEvent[],
): Map<number, ConflictInfo> {
  const result = new Map<number, ConflictInfo>();
  const byDay = new Map<number, Interval[]>();
  for (const it of intervals) {
    const list = byDay.get(it.day) ?? [];
    list.push(it);
    byDay.set(it.day, list);
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start || a.end - b.end || a.index - b.index);
    let cluster: Interval[] = [];
    let laneEnds: number[] = [];
    let clusterEnd = -Infinity;
    const flush = () => {
      const lanes = laneEnds.length;
      for (const member of cluster) {
        const info = result.get(member.index)!;
        info.lanes = lanes;
        const explicit = events[member.index].conflict;
        info.conflict = explicit ?? lanes >= 2;
        info.conflictsWith = cluster
          .filter((o) => o !== member && o.start < member.end && member.start < o.end)
          .map((o) => o.id);
      }
      cluster = [];
      laneEnds = [];
    };
    for (const it of list) {
      if (cluster.length && it.start >= clusterEnd) flush();
      let lane = laneEnds.findIndex((end) => end <= it.start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(it.end);
      } else {
        laneEnds[lane] = it.end;
      }
      result.set(it.index, { lane, lanes: 1, conflict: false, conflictsWith: [] });
      cluster.push(it);
      clusterEnd = cluster.length === 1 ? it.end : Math.max(clusterEnd, it.end);
    }
    if (cluster.length) flush();
  }
  return result;
}

/** Valid, non-empty intervals of the events (invalid times, `end ≤ start` or a day outside `days` are skipped). */
function intervalsOf(
  events: readonly TimetableEvent[],
  dayCount: number,
  clip?: { start: number; end: number },
): Interval[] {
  const out: Interval[] = [];
  events.forEach((event, index) => {
    const start = parseHHmm(event.start);
    const end = parseHHmm(event.end);
    if (start === null || end === null || end <= start) return;
    if (!Number.isInteger(event.day) || event.day < 0 || event.day >= dayCount) return;
    if (clip) {
      const s = Math.max(start, clip.start);
      const e = Math.min(end, clip.end);
      if (e <= s) return;
      out.push({ index, id: event.id, day: event.day, start: s, end: e });
      return;
    }
    out.push({ index, id: event.id, day: event.day, start, end });
  });
  return out;
}

function resolveRange(range?: Partial<TimetableRange> | null): TimetableRange {
  const merged: TimetableRange = { ...DEFAULT_TIMETABLE_RANGE, ...(range ?? {}) };
  let start = parseHHmm(merged.start) ?? parseHHmm(DEFAULT_TIMETABLE_RANGE.start)!;
  let end = parseHHmm(merged.end) ?? parseHHmm(DEFAULT_TIMETABLE_RANGE.end)!;
  if (end <= start) {
    start = parseHHmm(DEFAULT_TIMETABLE_RANGE.start)!;
    end = parseHHmm(DEFAULT_TIMETABLE_RANGE.end)!;
  }
  const step =
    Number.isFinite(merged.stepMinutes) && merged.stepMinutes > 0
      ? merged.stepMinutes
      : DEFAULT_TIMETABLE_RANGE.stepMinutes;
  return { start: formatHHmm(start), end: formatHHmm(end), stepMinutes: step };
}

/** Geometry, lanes, colours and texts of a weekly schedule grid. */
export function computeTimetable(options: TimetableOptions): TimetableLayout {
  const days = options.days?.length ? options.days : DEFAULT_TIMETABLE_DAYS;
  const range = resolveRange(options.range);
  const events = options.events ?? [];
  const colorBy = options.colorBy ?? 'group';
  const hourHeight = positive(options.hourHeight, TIMETABLE_HOUR_PX);
  const gutter = positive(options.gutterWidth, TIMETABLE_GUTTER_PX);
  const header = positive(options.headerHeight, TIMETABLE_HEADER_PX);
  const fontSize = positive(options.fontSize, 12);
  const conflictText = options.texts?.timetableConflict ?? KC_TEXTS.timetableConflict;
  const durationText = options.texts?.timetableDuration ?? KC_TEXTS.timetableDuration;
  const compact = options.density === 'compact';
  const selectedDay = compact
    ? Math.min(days.length - 1, Math.max(0, Math.trunc(options.selectedDay ?? 0)))
    : null;

  const rangeStart = parseHHmm(range.start)!;
  const rangeEnd = parseHHmm(range.end)!;
  const plotWidth = Math.max(0, options.width - gutter);
  const yOf = (minutes: number) => round2(header + ((minutes - rangeStart) / 60) * hourHeight);
  const height = yOf(rangeEnd);

  const visibleDays = compact ? [selectedDay!] : days.map((_, i) => i);
  const dayWidth = visibleDays.length ? round2(plotWidth / visibleDays.length) : plotWidth;
  const dayViews: TimetableDayView[] = visibleDays.map((index, slot) => ({
    index,
    label: days[index],
    x: round2(gutter + slot * dayWidth),
    width: dayWidth,
  }));
  const dayX = new Map(dayViews.map((d) => [d.index, d.x]));

  const rows: TimetableRowView[] = [];
  for (let m = rangeStart; m <= rangeEnd; m += range.stepMinutes) {
    rows.push({ minutes: m, label: formatHHmm(m), y: yOf(m), major: m % 60 === 0 });
  }

  // Lanes and conflicts are resolved over the whole week (clipped to the range), so the compact
  // layout shows the same flags as the full one.
  const intervals = intervalsOf(events, days.length, { start: rangeStart, end: rangeEnd });
  const lanes = resolveLanes(intervals, events);
  const empty = intervals.length === 0;

  // Palette by group in first-seen order (over every drawable event, not only the visible day).
  const groupColors = new Map<string, string>();
  for (const it of intervals) {
    const key = events[it.index].group ?? '';
    if (!groupColors.has(key)) groupColors.set(key, seriesColor(groupColors.size));
  }
  const titleOf = new Map<string | number, string>();
  for (const it of intervals) titleOf.set(it.id, events[it.index].title);
  const minHeight = 2 * fontSize * 1.25 + 6;

  const views: TimetableEventView[] = [];
  for (const it of intervals) {
    const x0 = dayX.get(it.day);
    if (x0 === undefined) continue;
    const event = events[it.index];
    const info = lanes.get(it.index)!;
    const width = round2(dayWidth / info.lanes);
    const y = yOf(it.start);
    const h = round2(yOf(it.end) - y);
    const duration = durationText(Math.floor((it.end - it.start) / 60), (it.end - it.start) % 60);
    const color = colorOf(event, info.conflict, colorBy, groupColors);
    const startText = formatHHmm(parseHHmm(event.start)!);
    const endText = formatHHmm(parseHHmm(event.end)!);
    const names = info.conflictsWith.map((id) => titleOf.get(id) ?? String(id));
    views.push({
      event,
      index: it.index,
      id: it.id,
      day: it.day,
      startMinutes: it.start,
      endMinutes: it.end,
      x: round2(x0 + info.lane * width),
      y,
      width,
      height: h,
      lane: info.lane,
      lanes: info.lanes,
      color,
      conflict: info.conflict,
      conflictsWith: info.conflictsWith,
      startText,
      endText,
      durationText: duration,
      label: event.title,
      subtitle: event.subtitle,
      group: event.group,
      fits: h >= minHeight,
      description: `${event.title} · ${startText}–${endText} · ${duration}`,
      conflictText: names.length ? conflictText(names.join(', ')) : null,
    });
  }

  const now = parseHHmm(options.now);
  const nowY = now !== null && now >= rangeStart && now <= rangeEnd ? yOf(now) : null;

  return {
    width: options.width,
    height,
    header: { height: header },
    gutter: { width: gutter },
    days: dayViews,
    rows,
    events: views,
    nowY,
    empty,
    compact,
    selectedDay,
    groups: colorBy === 'group' ? [...groupColors].map(([key, color]) => ({ key, color })) : [],
    range,
  };
}

function colorOf(
  event: TimetableEvent,
  conflict: boolean,
  colorBy: TimetableColorBy,
  groups: Map<string, string>,
): string {
  if (event.color) return event.color;
  if (colorBy === 'conflict') return conflict ? severityColor('critical') : TIMETABLE_MUTED_COLOR;
  if (colorBy === 'group') return groups.get(event.group ?? '') ?? seriesColor(0);
  return seriesColor(0);
}

function positive(value: number | null | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * CSV of a schedule (`day,start,end,title,subtitle,group,conflict`), one line per event in the
 * input order; `day` is the label of `days` (the index when it is out of range) and `conflict`
 * the resolved flag (`true`/`false`, overlap clusters + explicit flags). RFC 4180 quoting, `\r\n`
 * line ends; the renderers add the BOM when they download it.
 */
export function timetableCsv(
  events: readonly TimetableEvent[],
  days: readonly string[] = DEFAULT_TIMETABLE_DAYS,
): string {
  const lanes = resolveLanes(intervalsOf(events, Number.POSITIVE_INFINITY), events);
  const lines = ['day,start,end,title,subtitle,group,conflict'];
  events.forEach((event, index) => {
    const conflict = lanes.get(index)?.conflict ?? event.conflict === true;
    lines.push(
      [
        csvField(days[event.day] ?? String(event.day)),
        csvField(event.start),
        csvField(event.end),
        csvField(event.title),
        csvField(event.subtitle ?? ''),
        csvField(event.group ?? ''),
        String(conflict),
      ].join(','),
    );
  });
  return lines.join('\r\n') + '\r\n';
}

/** Same quoting as the data table (`csvField` there is private). */
function csvField(text: string, delimiter: string = ','): string {
  const quote = /["\r\n]/.test(text) || text.includes(delimiter);
  return quote ? `"${text.replace(/"/g, '""')}"` : text;
}
