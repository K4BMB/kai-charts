import { buildMonthGrid } from './calendar.js';
import {
  currentPeriod,
  detectPeriodPreset,
  isoWeek,
  periodDays,
  periodError,
  periodLabel,
  periodRange,
  shiftPeriod,
} from './period.js';

describe('periodRange', () => {
  it('builds each preset around an anchor (weeks start on Monday)', () => {
    // 2026-10-15 is a Thursday.
    expect(periodRange('week', '2026-10-15')).toEqual({ from: '2026-10-12', to: '2026-10-18' });
    expect(periodRange('week', '2026-10-15', { weekStartsOn: 0 })).toEqual({
      from: '2026-10-11',
      to: '2026-10-17',
    });
    expect(periodRange('fortnight', '2026-10-15')).toEqual({
      from: '2026-10-01',
      to: '2026-10-15',
    });
    expect(periodRange('fortnight', '2026-10-16')).toEqual({
      from: '2026-10-16',
      to: '2026-10-31',
    });
    expect(periodRange('fortnight', '2026-02-20')).toEqual({
      from: '2026-02-16',
      to: '2026-02-28',
    });
    expect(periodRange('month', '2026-10-15')).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(periodRange('quarter', '2026-11-03')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(periodRange('year', '2026-11-03')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('defaults to the current month', () => {
    expect(currentPeriod('month', new Date(2026, 11, 11))).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
  });
});

describe('shiftPeriod', () => {
  it('moves each preset by one period', () => {
    expect(shiftPeriod({ from: '2026-10-12', to: '2026-10-18' }, 'week', 1)).toEqual({
      from: '2026-10-19',
      to: '2026-10-25',
    });
    expect(shiftPeriod({ from: '2026-10-01', to: '2026-10-15' }, 'fortnight', -1)).toEqual({
      from: '2026-09-16',
      to: '2026-09-30',
    });
    expect(shiftPeriod({ from: '2026-10-16', to: '2026-10-31' }, 'fortnight', 1)).toEqual({
      from: '2026-11-01',
      to: '2026-11-15',
    });
    expect(shiftPeriod({ from: '2026-01-01', to: '2026-01-31' }, 'month', -1)).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    });
    expect(shiftPeriod({ from: '2026-10-01', to: '2026-12-31' }, 'quarter', 1)).toEqual({
      from: '2027-01-01',
      to: '2027-03-31',
    });
    expect(shiftPeriod({ from: '2026-01-01', to: '2026-12-31' }, 'year', -1).from).toBe(
      '2025-01-01',
    );
    // Custom ranges move by their own length (10 days).
    expect(shiftPeriod({ from: '2026-10-01', to: '2026-10-10' }, 'custom', 1)).toEqual({
      from: '2026-10-11',
      to: '2026-10-20',
    });
  });
});

describe('labels and validation', () => {
  it('writes the human label of each preset', () => {
    expect(periodLabel({ from: '2026-10-01', to: '2026-10-15' }, 'fortnight')).toBe(
      '1–15 oct 2026',
    );
    expect(periodLabel({ from: '2026-10-01', to: '2026-10-31' }, 'month')).toBe('Oct 2026');
    expect(periodLabel({ from: '2026-10-12', to: '2026-10-18' }, 'week')).toBe('Sem 42');
    expect(periodLabel({ from: '2026-10-01', to: '2026-12-31' }, 'quarter')).toBe('T4 2026');
    expect(periodLabel({ from: '2026-01-01', to: '2026-12-31' }, 'year')).toBe('2026');
    expect(periodLabel({ from: '2026-09-20', to: '2026-10-05' }, 'custom')).toBe(
      '20 sept – 5 oct 2026',
    );
    expect(periodLabel({ from: '2026-12-28', to: '2027-01-03' }, 'custom')).toBe(
      '28 dic 2026 – 3 ene 2027',
    );
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53);
  });

  it('detects the preset of a range and validates ranges', () => {
    expect(detectPeriodPreset({ from: '2026-10-01', to: '2026-10-31' })).toBe('month');
    expect(detectPeriodPreset({ from: '2026-10-16', to: '2026-10-31' })).toBe('fortnight');
    expect(detectPeriodPreset({ from: '2026-10-03', to: '2026-10-09' })).toBe('custom');
    expect(periodDays({ from: '2026-01-01', to: '2026-12-31' })).toBe(365);
    expect(periodError({ from: '2026-10-10', to: '2026-10-01' })).toBe(
      'La fecha final es anterior a la inicial',
    );
    expect(periodError({ from: '2025-01-01', to: '2026-12-31' })).toBe(
      'El rango no puede superar 366 días',
    );
    expect(periodError({ from: '2025-01-01', to: '2026-12-31' }, null)).toBeNull();
    expect(periodError({ from: '2026-02-30', to: '2026-03-01' })).toBe('Fecha inválida');
  });
});

describe('buildMonthGrid range', () => {
  it('flags the days of a range and its ends', () => {
    const grid = buildMonthGrid(2026, 10, [], [], {
      range: { from: '2026-10-05', to: '2026-10-07' },
    });
    const days = grid.weeks.flat().filter((d) => d.inRange);
    expect(days.map((d) => d.iso)).toEqual(['2026-10-05', '2026-10-06', '2026-10-07']);
    expect(days[0].rangeStart && days[2].rangeEnd && !days[1].rangeStart).toBe(true);
  });
});
