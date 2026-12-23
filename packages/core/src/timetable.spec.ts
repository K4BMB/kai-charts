import { describe, expect, it } from 'vitest';
import { KC_PARTS } from './parts.js';
import { KC_TEXTS } from './texts.js';
import {
  DEFAULT_TIMETABLE_DAYS,
  computeTimetable,
  defaultTimetableDay,
  formatDuration,
  formatHHmm,
  localHHmm,
  parseHHmm,
  timetableCsv,
  type TimetableEvent,
} from './timetable.js';

// 6 days, 9 events: a pair (A/B) and a triple chain (C/D/E) on the same day, one explicit
// `conflict: true` without overlap (F) and an explicit `conflict: false` inside an overlap (G/H).
const EVENTS: TimetableEvent[] = [
  { id: 'A', day: 0, start: '08:30', end: '10:00', title: 'Matemática II', group: 'Nocturno' },
  { id: 'B', day: 0, start: '09:00', end: '11:00', title: 'Física I', group: 'Diurno' },
  { id: 'C', day: 1, start: '07:00', end: '09:00', title: 'Química', group: 'Diurno' },
  { id: 'D', day: 1, start: '08:00', end: '10:00', title: 'Inglés', group: 'Nocturno' },
  { id: 'E', day: 1, start: '09:30', end: '10:30', title: 'Historia', group: 'Diurno' },
  { id: 'F', day: 2, start: '14:00', end: '15:30', title: 'Lab', group: 'Diurno', conflict: true },
  { id: 'G', day: 3, start: '16:00', end: '18:00', title: 'Taller', conflict: false },
  { id: 'H', day: 3, start: '17:00', end: '19:00', title: 'Seminario', subtitle: 'Aula 2' },
  { id: 'I', day: 5, start: '20:00', end: '20:30', title: 'Tutoría', group: 'Sabatino' },
];

const base = { width: 644, events: EVENTS };
const byId = (id: string) => computeTimetable(base).events.find((e) => e.id === id)!;

describe('timetable helpers', () => {
  it('parses and formats HH:mm', () => {
    expect(parseHHmm('08:30')).toBe(510);
    expect(parseHHmm('7:05')).toBe(425);
    expect(parseHHmm('24:00')).toBe(1440);
    expect(parseHHmm('24:30')).toBeNull();
    expect(parseHHmm('8h30')).toBeNull();
    expect(parseHHmm(undefined)).toBeNull();
    expect(formatHHmm(510)).toBe('08:30');
    expect(localHHmm(new Date(2026, 0, 5, 9, 7))).toBe('09:07');
  });

  it('formats durations in Spanish', () => {
    expect(formatDuration(90)).toBe('1 h 30 min');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(90, (h, m) => `${h}h${m}`)).toBe('1h30');
  });

  it('defaults the compact day to the weekday when the grid has it', () => {
    expect(defaultTimetableDay(DEFAULT_TIMETABLE_DAYS, new Date(2026, 0, 7))).toBe(2); // Wednesday
    expect(defaultTimetableDay(DEFAULT_TIMETABLE_DAYS, new Date(2026, 0, 11))).toBe(0); // Sunday
    expect(defaultTimetableDay(['Lun', 'Mar'], new Date(2026, 0, 9))).toBe(0); // Friday
  });
});

describe('computeTimetable', () => {
  it('geometry: 07:00–21:00 step 30 at 48 px/h, six columns over the gutter', () => {
    const l = computeTimetable(base);
    expect(l.gutter.width).toBe(44);
    expect(l.header.height).toBe(24);
    expect(l.width).toBe(644);
    expect(l.height).toBe(24 + 14 * 48);
    expect(l.days).toHaveLength(6);
    expect(l.days.map((d) => d.label)).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']);
    expect(l.days[0]).toEqual({ index: 0, label: 'Lun', x: 44, width: 100 });
    expect(l.days[5].x).toBe(544);
    expect(l.rows).toHaveLength(29);
    expect(l.rows[0]).toEqual({ minutes: 420, label: '07:00', y: 24, major: true });
    expect(l.rows[1]).toEqual({ minutes: 450, label: '07:30', y: 48, major: false });
    expect(l.rows[28]).toEqual({ minutes: 1260, label: '21:00', y: 696, major: true });
    expect(l.range).toEqual({ start: '07:00', end: '21:00', stepMinutes: 30 });
    expect(l.empty).toBe(false);
    expect(l.compact).toBe(false);
    expect(l.selectedDay).toBeNull();
  });

  it('a lone event takes the whole column with its real start–end', () => {
    const i = byId('I');
    expect(i).toMatchObject({ lane: 0, lanes: 1, x: 544, width: 100, conflict: false });
    expect(i.y).toBe(24 + 13 * 48);
    expect(i.height).toBe(24);
    expect(i.startText).toBe('20:00');
    expect(i.endText).toBe('20:30');
    expect(i.durationText).toBe('30 min');
    expect(i.fits).toBe(false);
    expect(i.label).toBe('Tutoría');
    expect(i.description).toBe('Tutoría · 20:00–20:30 · 30 min');
    expect(i.conflictText).toBeNull();
    expect(i.conflictsWith).toEqual([]);
  });

  it('a pair of overlapping events splits the column in two lanes and both conflict', () => {
    const a = byId('A');
    const b = byId('B');
    expect(a).toMatchObject({ lane: 0, lanes: 2, x: 44, width: 50, conflict: true });
    expect(b).toMatchObject({ lane: 1, lanes: 2, x: 94, width: 50, conflict: true });
    expect(a.y).toBe(24 + 1.5 * 48);
    expect(a.height).toBe(72);
    expect(a.fits).toBe(true);
    expect(a.durationText).toBe('1 h 30 min');
    expect(a.conflictsWith).toEqual(['B']);
    expect(b.conflictsWith).toEqual(['A']);
    expect(a.conflictText).toBe('Choque con Física I');
    expect(a.description).toBe('Matemática II · 08:30–10:00 · 1 h 30 min');
  });

  it('a chain forms one cluster; lanes are greedy and conflictsWith is pairwise', () => {
    const c = byId('C');
    const d = byId('D');
    const e = byId('E');
    // C 07–09, D 08–10, E 09:30–10:30: E reuses lane 0 (C ended at 09:00), 2 lanes in all.
    expect([c.lane, d.lane, e.lane]).toEqual([0, 1, 0]);
    expect([c.lanes, d.lanes, e.lanes]).toEqual([2, 2, 2]);
    expect([c.conflict, d.conflict, e.conflict]).toEqual([true, true, true]);
    expect(c.conflictsWith).toEqual(['D']);
    expect(d.conflictsWith).toEqual(['C', 'E']);
    expect(e.conflictsWith).toEqual(['D']);
    expect(d.conflictText).toBe('Choque con Química, Historia');
    expect(c.width).toBe(50);
    expect(e.x).toBe(144);
  });

  it('keeps an explicit conflict: true without overlap and an explicit false inside one', () => {
    const f = byId('F');
    expect(f).toMatchObject({ lanes: 1, conflict: true, conflictsWith: [] });
    expect(f.conflictText).toBeNull();
    const g = byId('G');
    const h = byId('H');
    expect(g).toMatchObject({ lanes: 2, conflict: false, conflictsWith: ['H'] });
    expect(h).toMatchObject({ lanes: 2, conflict: true, conflictsWith: ['G'] });
  });

  it('touching intervals do not overlap', () => {
    const l = computeTimetable({
      width: 344,
      days: ['Lun'],
      events: [
        { id: 1, day: 0, start: '08:00', end: '09:00', title: 'Uno' },
        { id: 2, day: 0, start: '09:00', end: '10:00', title: 'Dos' },
      ],
    });
    expect(l.events.map((e) => e.lanes)).toEqual([1, 1]);
    expect(l.events.map((e) => e.conflict)).toEqual([false, false]);
    expect(l.events.map((e) => e.width)).toEqual([300, 300]);
  });

  it('colours by group in first-seen order; conflict and none modes; event colour wins', () => {
    const l = computeTimetable(base);
    expect(l.groups.map((g) => g.key)).toEqual(['Nocturno', 'Diurno', '', 'Sabatino']);
    expect(byId('A').color).toBe('var(--kc-color-1, #2563eb)');
    expect(byId('B').color).toBe('var(--kc-color-2, #16a34a)');
    expect(byId('G').color).toBe('var(--kc-color-3, #f59e0b)');
    const conflict = computeTimetable({ ...base, colorBy: 'conflict' });
    const colorOf = (id: string) => conflict.events.find((e) => e.id === id)!.color;
    expect(colorOf('A')).toBe('var(--kc-critical, var(--kc-danger, #dc2626))');
    expect(colorOf('G')).toContain('--kc-timetable-muted');
    expect(conflict.groups).toEqual([]);
    const none = computeTimetable({ ...base, colorBy: 'none' });
    expect(new Set(none.events.map((e) => e.color))).toEqual(
      new Set(['var(--kc-color-1, #2563eb)']),
    );
    const custom = computeTimetable({
      ...base,
      events: [{ ...EVENTS[0], color: '#123456' }],
    });
    expect(custom.events[0].color).toBe('#123456');
  });

  it('now line: y inside the range, null outside or without now', () => {
    expect(computeTimetable({ ...base, now: '08:30' }).nowY).toBe(24 + 1.5 * 48);
    expect(computeTimetable({ ...base, now: '07:00' }).nowY).toBe(24);
    expect(computeTimetable({ ...base, now: '21:00' }).nowY).toBe(696);
    expect(computeTimetable({ ...base, now: '06:59' }).nowY).toBeNull();
    expect(computeTimetable({ ...base, now: '22:00' }).nowY).toBeNull();
    expect(computeTimetable({ ...base, now: 'x' }).nowY).toBeNull();
    expect(computeTimetable(base).nowY).toBeNull();
  });

  it('clips events to the range and drops invalid ones', () => {
    const l = computeTimetable({
      width: 144,
      days: ['Lun'],
      range: { start: '08:00', end: '12:00', stepMinutes: 60 },
      events: [
        { id: 'early', day: 0, start: '06:00', end: '09:00', title: 'Temprano' },
        { id: 'out', day: 0, start: '13:00', end: '14:00', title: 'Fuera' },
        { id: 'bad', day: 0, start: '10:00', end: '09:00', title: 'Invertido' },
        { id: 'nan', day: 0, start: 'x', end: '11:00', title: 'Mal' },
        { id: 'day', day: 3, start: '09:00', end: '11:00', title: 'Otro día' },
      ],
    });
    expect(l.events.map((e) => e.id)).toEqual(['early']);
    expect(l.events[0]).toMatchObject({ y: 24, height: 48, startText: '06:00', endText: '09:00' });
    expect(l.events[0].durationText).toBe('1 h');
    expect(l.rows).toHaveLength(5);
    expect(l.height).toBe(24 + 4 * 48);
    expect(l.empty).toBe(false);
  });

  it('respects hourHeight, gutterWidth, headerHeight and a custom range', () => {
    const l = computeTimetable({
      ...base,
      hourHeight: 60,
      gutterWidth: 50,
      headerHeight: 30,
      range: { start: '08:00', end: '10:00' },
    });
    expect(l.height).toBe(150);
    expect(l.days[0].x).toBe(50);
    expect(l.days[0].width).toBe(99);
    expect(l.rows.map((r) => r.label)).toEqual(['08:00', '08:30', '09:00', '09:30', '10:00']);
    expect(byId('A').y).toBe(24 + 72);
    expect(l.events.find((e) => e.id === 'A')!.y).toBe(60);
  });

  it('compact: only the selected day at full width, same flags as the full week', () => {
    const l = computeTimetable({ ...base, width: 390, density: 'compact', selectedDay: 1 });
    expect(l.compact).toBe(true);
    expect(l.selectedDay).toBe(1);
    expect(l.days).toEqual([{ index: 1, label: 'Mar', x: 44, width: 346 }]);
    expect(l.events.map((e) => e.id)).toEqual(['C', 'D', 'E']);
    expect(l.events.map((e) => e.width)).toEqual([173, 173, 173]);
    expect(l.events[1].x).toBe(217);
    expect(l.events.map((e) => e.conflict)).toEqual([true, true, true]);
    expect(l.empty).toBe(false);
    expect(l.groups.map((g) => g.key)).toEqual(['Nocturno', 'Diurno', '', 'Sabatino']);
    // Selected day is clamped; a day with nothing keeps its header and no events.
    const clamped = computeTimetable({ ...base, density: 'compact', selectedDay: 9 });
    expect(clamped.selectedDay).toBe(5);
    const quiet = computeTimetable({ ...base, density: 'compact', selectedDay: 4 });
    expect(quiet.days[0].label).toBe('Vie');
    expect(quiet.events).toEqual([]);
    expect(quiet.empty).toBe(false);
  });

  it('empty without events (or with none drawable)', () => {
    const l = computeTimetable({ width: 644 });
    expect(l.empty).toBe(true);
    expect(l.events).toEqual([]);
    expect(l.days).toHaveLength(6);
    expect(l.rows).toHaveLength(29);
    expect(computeTimetable({ width: 644, events: null }).empty).toBe(true);
    expect(
      computeTimetable({
        width: 644,
        events: [{ id: 1, day: 9, start: '08:00', end: '09:00', title: 'x' }],
      }).empty,
    ).toBe(true);
  });

  it('invalid ranges fall back to the defaults', () => {
    const l = computeTimetable({
      width: 644,
      range: { start: '22:00', end: '07:00', stepMinutes: 0 },
    });
    expect(l.range).toEqual({ start: '07:00', end: '21:00', stepMinutes: 30 });
  });

  it('texts override the conflict and duration formats', () => {
    const l = computeTimetable({
      ...base,
      texts: {
        timetableConflict: (t) => `Clash with ${t}`,
        timetableDuration: (h, m) => `${h}:${String(m).padStart(2, '0')}`,
      },
    });
    const a = l.events.find((e) => e.id === 'A')!;
    expect(a.conflictText).toBe('Clash with Física I');
    expect(a.durationText).toBe('1:30');
  });
});

describe('timetableCsv', () => {
  it('writes one line per event in input order with the resolved conflict flag', () => {
    const lines = timetableCsv(EVENTS).split('\r\n');
    expect(lines[0]).toBe('day,start,end,title,subtitle,group,conflict');
    expect(lines).toHaveLength(11);
    expect(lines[1]).toBe('Lun,08:30,10:00,Matemática II,,Nocturno,true');
    expect(lines[6]).toBe('Mié,14:00,15:30,Lab,,Diurno,true');
    expect(lines[7]).toBe('Jue,16:00,18:00,Taller,,,false');
    expect(lines[8]).toBe('Jue,17:00,19:00,Seminario,Aula 2,,true');
    expect(lines[9]).toBe('Sáb,20:00,20:30,Tutoría,,Sabatino,false');
    expect(lines[10]).toBe('');
  });

  it('quotes fields, uses the day index outside `days` and keeps invalid events', () => {
    const csv = timetableCsv(
      [
        { id: 1, day: 0, start: '08:00', end: '09:00', title: 'Lab, "A"', group: 'Diurno' },
        { id: 2, day: 7, start: 'x', end: '09:00', title: 'Mal', conflict: true },
      ],
      ['Lunes'],
    );
    expect(csv.split('\r\n')[1]).toBe('Lunes,08:00,09:00,"Lab, ""A""",,Diurno,false');
    expect(csv.split('\r\n')[2]).toBe('7,x,09:00,Mal,,,true');
  });
});

describe('timetable parts and texts', () => {
  it('registers the timetable parts', () => {
    expect(KC_PARTS.timetable).toEqual([
      'day-switch',
      'day-button',
      'plot',
      'day-header',
      'time-label',
      'grid-line',
      'event',
      'block',
      'title',
      'subtitle',
      'now-line',
      'legend',
      'legend-item',
      'tooltip',
      'empty',
      'loading',
      'mirror-table',
      'csv',
    ]);
  });

  it('has Spanish defaults', () => {
    expect(KC_TEXTS.timetableEmpty).toBe('Sin clases');
    expect(KC_TEXTS.timetableConflict('Física I')).toBe('Choque con Física I');
    expect(KC_TEXTS.timetableNow).toBe('Ahora');
    expect(KC_TEXTS.timetableCsv).toBe('Descargar CSV');
    expect(KC_TEXTS.timetableDuration(1, 30)).toBe('1 h 30 min');
    expect(KC_TEXTS.timetableDuration(0, 45)).toBe('45 min');
  });
});
