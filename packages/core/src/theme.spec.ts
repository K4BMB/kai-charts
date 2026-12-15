import { describe, expect, it } from 'vitest';
import {
  KC_DEFAULTS,
  KC_THEME_SOFT,
  mergeConfig,
  resolveTheme,
  themeCss,
  themeStyle,
} from './index.js';

describe('theme (C14.1)', () => {
  it('writes the style keys as --kc-* tokens (numbers in px) and leaves input defaults out', () => {
    expect(
      themeStyle({
        fontSize: 13,
        tickFontSize: '0.9rem',
        palette: ['#111111', '#222222'],
        tickColor: '#999999',
        lineWidth: 4,
        gridDash: '4 4',
        gradient: { from: 0.3 },
        tooltipRadius: 8,
        showGrid: false,
        barRadius: 6,
        legendPosition: 'top',
      }),
    ).toEqual({
      '--kc-font-size': '13px',
      '--kc-tick-font-size': '0.9rem',
      '--kc-color-1': '#111111',
      '--kc-color-2': '#222222',
      '--kc-tick-color': '#999999',
      '--kc-line-width': '4',
      '--kc-grid-dash': '4 4',
      '--kc-gradient-from-opacity': '0.3',
      '--kc-tooltip-radius': '8px',
    });
  });

  it('without a theme there are no tokens: the built-in look', () => {
    expect(KC_DEFAULTS.theme).toEqual({});
    expect(themeStyle(KC_DEFAULTS.theme)).toEqual({});
    expect(themeStyle(undefined)).toEqual({});
  });

  it("preset 'soft' in one line", () => {
    expect(resolveTheme('soft')).toBe(KC_THEME_SOFT);
    const tokens = themeStyle('soft');
    expect(tokens['--kc-line-width']).toBe('4');
    expect(tokens['--kc-tick-font-size']).toBe('12px');
    expect(tokens['--kc-tooltip-opacity']).toBe('1');
    expect(tokens['--kc-line-shadow']).toContain('drop-shadow');
    expect(KC_THEME_SOFT).toMatchObject({
      showGrid: false,
      showValueAxis: false,
      fill: 'gradient',
      barFill: 'gradient',
      legendPosition: 'top',
    });
    expect(themeCss({ fontSize: 13, tickColor: '#999' })).toBe(
      '--kc-font-size: 13px; --kc-tick-color: #999;',
    );
  });

  it('tokens: any other public token through the provider, after the named keys', () => {
    const style = themeStyle({
      track: '#eee',
      tokens: {
        '--kc-cell-bar-height': '4px',
        '--kc-gauge-track': '#e5e7eb',
        '--kc-track': '#ddd',
      },
    });
    expect(style['--kc-cell-bar-height']).toBe('4px');
    expect(style['--kc-gauge-track']).toBe('#e5e7eb');
    expect(style['--kc-track']).toBe('#ddd');
    const merged = mergeConfig(mergeConfig(KC_DEFAULTS, { theme: { tokens: { '--kc-a': '1' } } }), {
      theme: { tokens: { '--kc-b': '2' } },
    });
    expect(merged.theme.tokens).toEqual({ '--kc-a': '1', '--kc-b': '2' });
  });

  it('nested providers merge the theme by key (the gradient too)', () => {
    const app = mergeConfig(KC_DEFAULTS, { theme: 'soft' });
    const part = mergeConfig(app, { theme: { palette: ['#4f46e5'], gradient: { from: 0.5 } } });
    expect(part.theme).toMatchObject({
      showGrid: false,
      lineWidth: 4,
      palette: ['#4f46e5'],
      gradient: { from: 0.5, to: 1 },
    });
    expect(mergeConfig(app, { locale: 'en-US' }).theme).toBe(app.theme);
  });
});
