import { describe, expect, it } from 'vitest';

// Vite (under vitest) inlines every stylesheet of the core as text.
declare global {
  interface ImportMeta {
    glob<T>(
      pattern: string,
      options: { query: string; import: string; eager: true },
    ): Record<string, T>;
  }
}

const SHEETS = import.meta.glob<string>('../styles/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const sheet = (file: string): string => SHEETS[`../styles/${file}`] ?? '';

describe('core styles', () => {
  it('reads every stylesheet of the core', () => {
    expect(Object.keys(SHEETS).length).toBeGreaterThan(10);
    expect(sheet('tooltip.css')).toContain('.kc-tooltip--light');
  });

  // A CSS-wide keyword as the fallback of var() makes a custom property invalid, so every var()
  // that reads it falls back to its own default. In 0.20 the light tooltip took the white text of
  // the dark one: white on white in «Mapa con escala por tramos» when the app has no `--kc-text`.
  it('never uses a CSS-wide keyword as the var() fallback of a custom property', () => {
    const offenders = Object.entries(SHEETS).flatMap(([path, css]) =>
      css
        .split('\n')
        .map((text, i) => `${path.replace('../styles/', '')}:${i + 1} ${text.trim()}`)
        .filter((line) =>
          /--[\w-]+\s*:\s*var\([^;]*,\s*(inherit|initial|unset|revert)\s*\)/.test(line),
        ),
    );
    expect(offenders).toEqual([]);
  });

  it('gives the light tooltip the app text color, or else the color of the chart', () => {
    const light = /\.kc-tooltip--light\s*\{([^}]*)\}/.exec(sheet('tooltip.css'))?.[1] ?? '';
    expect(light).toMatch(/--kc-tooltip-text:\s*var\(--kc-text,\s*currentColor\)/);
    expect(light).toMatch(/--kc-tooltip-bg:\s*var\(--kc-surface,\s*#ffffff\)/);
  });
});
