import { describe, expect, it } from 'vitest';
import { buildMonthGrid, monthNavigation } from './calendar.js';
import {
  activePeriodChip,
  clampPeriod,
  detectPeriodPreset,
  periodChipRange,
  periodChips,
  periodLabel,
  periodRange,
  periodSelection,
  periodStep,
  type PeriodPickerContext,
  type PeriodShortcut,
} from './period.js';

// 2026-12-14 is a Monday.
const TODAY = '2026-12-14';
const journey: PeriodShortcut = {
  id: 'journey',
  label: 'Toda la jornada',
  range: () => ({ from: '2026-12-08', to: '2026-12-15' }),
};
const context = (extra: Partial<PeriodPickerContext> = {}): PeriodPickerContext => ({
  today: TODAY,
  presets: ['today', 'yesterday', 'last7', 'month', 'custom'],
  shortcuts: [journey],
  ...extra,
});
const shortMonth = (month: number) =>
  new Intl.DateTimeFormat('es-VE', { month: 'short' })
    .format(new Date(2026, month, 1))
    .replace(/\.$/, '');

describe('today, yesterday and the last 7 days (C15)', () => {
  it('builds the three new presets around the anchor', () => {
    expect(periodRange('today', TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(periodRange('yesterday', TODAY)).toEqual({ from: '2026-12-13', to: '2026-12-13' });
    expect(periodRange('last7', TODAY)).toEqual({ from: '2026-12-08', to: TODAY });
    expect(periodRange('yesterday', '2027-01-01')).toEqual({
      from: '2026-12-31',
      to: '2026-12-31',
    });
  });

  it('detects them only with today, and only among the chips when they are given', () => {
    const day = { from: TODAY, to: TODAY };
    expect(detectPeriodPreset(day)).toBe('custom');
    expect(detectPeriodPreset(day, { today: TODAY })).toBe('today');
    expect(detectPeriodPreset({ from: '2026-12-08', to: TODAY }, { today: TODAY })).toBe('last7');
    const yesterday = { from: '2026-12-13', to: '2026-12-13' };
    expect(detectPeriodPreset(yesterday, { today: TODAY, presets: ['today', 'month'] })).toBe(
      'custom',
    );
    expect(detectPeriodPreset(yesterday, { today: TODAY })).toBe('yesterday');
    // Calendar periods keep being recognised whatever the chips.
    expect(detectPeriodPreset({ from: '2026-12-01', to: '2026-12-31' }, { today: TODAY })).toBe(
      'month',
    );
  });
});

describe('bounds (min / max)', () => {
  it('cuts a range to the bounds and returns null when no day is inside', () => {
    const december = { from: '2026-12-01', to: '2026-12-31' };
    expect(clampPeriod(december)).toEqual(december);
    expect(clampPeriod(december, { max: TODAY })).toEqual({ from: '2026-12-01', to: TODAY });
    expect(clampPeriod(december, { min: '2026-12-10', max: TODAY })).toEqual({
      from: '2026-12-10',
      to: TODAY,
    });
    expect(clampPeriod({ from: '2027-01-01', to: '2027-01-31' }, { max: TODAY })).toBeNull();
    expect(clampPeriod(december, { min: 'nope' })).toEqual(december);
  });

  it('labels a cut calendar period by its days', () => {
    expect(periodLabel({ from: '2026-12-01', to: '2026-12-31' }, 'month')).toBe(
      `${shortMonth(11).charAt(0).toUpperCase()}${shortMonth(11).slice(1)} 2026`,
    );
    expect(periodLabel({ from: '2026-12-01', to: TODAY }, 'month')).toBe(
      `1–14 ${shortMonth(11)} 2026`,
    );
    expect(periodLabel({ from: '2026-10-12', to: '2026-10-14' }, 'week')).toBe(
      `12–14 ${shortMonth(9)} 2026`,
    );
  });

  it('disables the calendar days outside and the months without any day inside', () => {
    const grid = buildMonthGrid(2026, 12, [], [], { today: TODAY, min: '2026-12-03', max: TODAY });
    const days = grid.weeks.flat().filter((d) => d.inMonth);
    expect(days.filter((d) => d.disabled).map((d) => d.day)).toEqual([
      1, 2, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
    ]);
    expect(
      buildMonthGrid(2026, 12, [], [], { today: TODAY })
        .weeks.flat()
        .some((d) => d.disabled),
    ).toBe(false);
    expect(monthNavigation(2026, 12, { min: '2026-12-03', max: TODAY })).toEqual({
      previous: false,
      next: false,
    });
    expect(monthNavigation(2026, 12, { min: '2026-11-30' })).toEqual({
      previous: true,
      next: true,
    });
    expect(monthNavigation(2026, 12)).toEqual({ previous: true, next: true });
  });
});

describe('picker decisions (core, shared by both renderers)', () => {
  const december = { from: '2026-12-01', to: '2026-12-31' };

  it('orders the chips: presets, shortcuts, then «Personalizado»; disables what is out of bounds', () => {
    const chips = periodChips(december, context(), {});
    expect(chips.map((c) => c.key)).toEqual([
      'today',
      'yesterday',
      'last7',
      'month',
      'shortcut:journey',
      'custom',
    ]);
    expect(chips.map((c) => c.label)).toEqual([
      'Hoy',
      'Ayer',
      'Últimos 7 días',
      'Mes',
      'Toda la jornada',
      'Personalizado',
    ]);
    expect(chips.some((c) => c.disabled)).toBe(false);
    const bounded = periodChips(december, context({ min: TODAY, max: TODAY }), {});
    expect(bounded.filter((c) => c.disabled).map((c) => c.key)).toEqual(['yesterday']);
    const after = periodChips(december, context({ min: '2026-12-20' }), {});
    // «Toda la jornada» (8–15 dic) is also before the first allowed day.
    expect(after.filter((c) => c.disabled).map((c) => c.key)).toEqual([
      'today',
      'yesterday',
      'last7',
      'shortcut:journey',
    ]);
  });

  it('applies chips from today (relative), around today or from (calendar) and cut to the bounds', () => {
    const ctx = context({ max: TODAY });
    expect(periodChipRange({ preset: 'today', shortcut: null }, december, ctx)).toEqual({
      from: TODAY,
      to: TODAY,
    });
    expect(periodChipRange({ preset: 'month', shortcut: null }, december, ctx)).toEqual({
      from: '2026-12-01',
      to: TODAY,
    });
    const october = { from: '2026-10-01', to: '2026-10-31' };
    expect(periodChipRange({ preset: 'month', shortcut: null }, october, ctx)).toEqual(october);
    expect(periodChipRange({ preset: 'custom', shortcut: 'journey' }, october, ctx)).toEqual({
      from: '2026-12-08',
      to: TODAY,
    });
  });

  it('steps with the arrows and returns null past the bounds', () => {
    const ctx = context({ min: '2026-11-10', max: TODAY });
    const today = { from: TODAY, to: TODAY };
    expect(periodStep(today, 'today', 1, ctx)).toBeNull();
    expect(periodStep(today, 'today', -1, ctx)).toEqual({ from: '2026-12-13', to: '2026-12-13' });
    expect(periodStep({ from: '2026-12-01', to: TODAY }, 'month', -1, ctx)).toEqual({
      from: '2026-11-10',
      to: '2026-11-30',
    });
    expect(periodStep({ from: '2026-11-10', to: '2026-11-30' }, 'month', -1, ctx)).toBeNull();
  });

  it('selects from what the host hands back, then detects', () => {
    const ctx = context();
    expect(
      periodSelection({ from: '2026-12-08', to: '2026-12-15', shortcut: 'journey' }, ctx),
    ).toEqual({ preset: 'custom', shortcut: 'journey' });
    // A stepped «Hoy» written back keeps stepping by days without opening the calendars.
    expect(periodSelection({ from: '2026-12-10', to: '2026-12-10', preset: 'today' }, ctx)).toEqual(
      { preset: 'today', shortcut: null },
    );
    // A preset whose shape does not fit is ignored.
    expect(periodSelection({ from: '2026-12-02', to: '2026-12-09', preset: 'month' }, ctx)).toEqual(
      { preset: 'custom', shortcut: null },
    );
    expect(periodSelection({ from: '2026-12-08', to: TODAY }, ctx)).toEqual({
      preset: 'last7',
      shortcut: null,
    });
    expect(periodSelection({ from: '2026-12-08', to: '2026-12-15' }, ctx)).toEqual({
      preset: 'custom',
      shortcut: 'journey',
    });
    expect(periodSelection(december, ctx)).toEqual({ preset: 'month', shortcut: null });
  });

  it('presses relative chips and shortcuts only while the range is still theirs', () => {
    const ctx = context();
    expect(
      activePeriodChip({ from: TODAY, to: TODAY }, { preset: 'today', shortcut: null }, ctx),
    ).toBe('today');
    expect(
      activePeriodChip(
        { from: '2026-12-13', to: '2026-12-13' },
        { preset: 'today', shortcut: null },
        ctx,
      ),
    ).toBeNull();
    expect(
      activePeriodChip(
        { from: '2026-11-01', to: '2026-11-30' },
        { preset: 'month', shortcut: null },
        ctx,
      ),
    ).toBe('month');
    expect(
      activePeriodChip(
        { from: '2026-12-08', to: '2026-12-15' },
        { preset: 'custom', shortcut: 'journey' },
        ctx,
      ),
    ).toBe('shortcut:journey');
    expect(
      activePeriodChip(
        { from: '2026-12-16', to: '2026-12-23' },
        { preset: 'custom', shortcut: 'journey' },
        ctx,
      ),
    ).toBeNull();
    expect(activePeriodChip(december, { preset: 'custom', shortcut: null }, ctx)).toBe('custom');
  });
});
