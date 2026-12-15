import { describe, expect, it } from 'vitest';
import { KC_DEFAULTS, mergeConfig } from './defaults.js';
import { mapEmptyLegendText } from './venezuela-map.js';
import { periodError, periodLabel, periodPresetLabel } from './period.js';
import { KC_TEXTS, mergeTexts } from './texts.js';

describe('KcTexts', () => {
  it('a partial dictionary changes only its keys', () => {
    const t = mergeTexts(KC_TEXTS, {
      emptyText: 'No data',
      pageRange: (a, b, n) => `${a}-${b} of ${n}`,
    });
    expect(t.emptyText).toBe('No data');
    expect(t.pageRange(1, 20, 200)).toBe('1-20 of 200');
    expect(t.exportLabel).toBe('Exportar CSV');
    expect(mergeTexts(KC_TEXTS, { emptyText: undefined }).emptyText).toBe('Sin datos');
  });

  it('defaults are the 0.15 texts', () => {
    expect(KC_TEXTS.pageRange(1, 20, 200)).toBe('1–20 de 200');
    expect(KC_TEXTS.mapEmpty(19, 26)).toBe('Sin datos: 19 de 26');
    expect(mapEmptyLegendText({ empty: 19, total: 26 })).toBe('Sin datos: 19 de 26');
    expect(mapEmptyLegendText({ empty: 19, total: 26 }, 'Vacíos')).toBe('Vacíos: 19 de 26');
    expect(periodLabel({ from: '2026-10-12', to: '2026-10-18' }, 'week')).toBe('Sem 42');
    expect(periodLabel({ from: '2026-10-01', to: '2026-12-31' }, 'quarter')).toBe('T4 2026');
    expect(periodPresetLabel('last30')).toBe('Últimos 30 días');
  });

  it('period texts come from the dictionary', () => {
    const en = {
      weekLabel: (w: number) => `Week ${w}`,
      quarterLabel: (q: number, y: number) => `Q${q} ${y}`,
    };
    expect(periodLabel({ from: '2026-10-12', to: '2026-10-18' }, 'week', 'en-US', en)).toBe(
      'Week 42',
    );
    expect(periodLabel({ from: '2026-10-01', to: '2026-12-31' }, 'quarter', 'en-US', en)).toBe(
      'Q4 2026',
    );
    expect(periodError({ from: 'x', to: '2026-01-01' }, 366, { invalidDate: 'Invalid date' })).toBe(
      'Invalid date',
    );
    expect(
      periodError({ from: '2026-01-01', to: '2027-06-01' }, 31, {
        rangeTooLong: (n) => `Max ${n} days`,
      }),
    ).toBe('Max 31 days');
    expect(periodPresetLabel('month', { presetMonth: 'Month' })).toBe('Month');
  });

  it('mergeConfig keeps the top-level texts working and in sync', () => {
    const a = mergeConfig(KC_DEFAULTS, { texts: { emptyText: 'No data', exportLabel: 'Export' } });
    expect(a.emptyText).toBe('No data');
    expect(a.texts.exportLabel).toBe('Export');
    const b = mergeConfig(a, { emptyText: 'Nothing', locale: 'en-US' });
    expect(b.texts.emptyText).toBe('Nothing');
    expect(b.texts.exportLabel).toBe('Export');
    expect(b.locale).toBe('en-US');
    expect(mergeConfig(KC_DEFAULTS, undefined)).toBe(KC_DEFAULTS);
  });
});
