import type { LegendAlign, LegendMarker, LegendPosition } from './bar-chart.js';
import type { BarFill, TooltipTheme } from './types.js';

/**
 * App-wide look of kai-charts, in one object (`provideKaiCharts({ theme })` in Angular,
 * `<KaiChartsProvider config={{ theme }}>` in React). Every key is optional.
 *
 * - The style keys become the public `--kc-*` tokens, set as `style` on the root of each
 *   component (`themeStyle`), so they work the same in Angular, React and headless drawing.
 *   Sizes in numbers are px.
 * - The last group gives defaults to component inputs that cannot be tokens because they change
 *   the layout (grid, value axis, bar radius, fill, legend). An input on the component still wins.
 */
export interface KcTheme {
  // Type
  fontFamily?: string;
  /** Base size of every chart (`--kc-font-size`); the layouts measure it. */
  fontSize?: number | string;
  tickFontSize?: number | string;
  valueFontSize?: number | string;
  legendFontSize?: number | string;
  tooltipFontSize?: number | string;
  /** Weight of values that stand out (KPI value, ring center, totals). */
  fontWeightStrong?: number | string;
  // Colors
  /** Series colors in order (`--kc-color-1` … `--kc-color-10`). */
  palette?: readonly string[];
  success?: string;
  warning?: string;
  danger?: string;
  info?: string;
  positive?: string;
  negative?: string;
  /** Text of labels and values. */
  text?: string;
  /** Secondary text: ticks, captions, empty states. */
  muted?: string;
  /** Axis labels only (default: `muted`). */
  tickColor?: string;
  axis?: string;
  grid?: string;
  border?: string;
  /** Background behind the charts: map borders, fixed table cells, ring gaps. */
  surface?: string;
  /** Empty part of progress bars, rings and cell bars. */
  track?: string;
  focus?: string;
  // Shapes
  /** Corner radius of tooltips, buttons and cards (`--kc-radius`). */
  radius?: number | string;
  /** Stroke of the lines, in px. */
  lineWidth?: number;
  /** CSS `filter` under the lines, e.g. `drop-shadow(0 13px 10px rgb(0 0 0 / 0.1))`. */
  lineShadow?: string;
  /** Opacity of the area under a line (0–1). */
  areaOpacity?: number;
  /** Dash of the grid lines, e.g. `'4 4'` (default solid). */
  gridDash?: string;
  /** Stroke of the axis baseline, in px. */
  axisWidth?: number;
  /** Opacities of the gradients (`fill="gradient"`, `barFill="gradient"`): start and end. */
  gradient?: { from?: number; to?: number };
  // Legend and tooltip
  legendMarkerSize?: number | string;
  legendGap?: number | string;
  tooltipBg?: string;
  tooltipText?: string;
  /** 1 = solid tooltip (default 0.82, with a blur behind). */
  tooltipOpacity?: number;
  tooltipRadius?: number | string;
  /** CSS padding of the tooltip, e.g. `'8px 12px'`. */
  tooltipPadding?: string;

  // Defaults of component inputs (bars, lines, lists); an input on the component wins.
  showGrid?: boolean;
  showValueAxis?: boolean;
  /** Bars: corner radius in px. */
  barRadius?: number;
  /** Bars: `gradient` = from light to full color. */
  fill?: BarFill;
  /** Ranking and progress lists: `gradient` bars. */
  barFill?: BarFill;
  legendPosition?: LegendPosition;
  legendAlign?: LegendAlign;
  legendMarker?: LegendMarker;
  /** Tooltips: `dark` (default) or `light` (surface, text color, a hairline). */
  tooltipTheme?: TooltipTheme;

  /**
   * Any other public token, written as is (with its unit): `{ '--kc-cell-bar-height': '4px',
   * '--kc-gauge-track': '#e5e7eb' }`. Applied after the named keys.
   */
  tokens?: Readonly<Record<`--kc-${string}`, string>>;
}

/** A theme, or the name of a preset (`'soft'`). */
export type KcThemeInput = KcTheme | 'soft';

/**
 * Preset `soft`: the look of a soft dashboard in one line — no grid nor value axis, grey 12 px
 * ticks, rounded bars from light to full color, a solid dark tooltip, 4 px lines with a soft
 * shadow, the legend on top at the start with round markers and a faint track.
 */
export const KC_THEME_SOFT: KcTheme = {
  tickFontSize: 12,
  tickColor: '#98a2b3',
  track: 'rgb(152 162 179 / 0.15)',
  lineWidth: 4,
  lineShadow: 'drop-shadow(0 13px 10px rgb(0 0 0 / 0.1))',
  gradient: { from: 0.35, to: 1 },
  tooltipBg: '#101828',
  tooltipText: '#ffffff',
  tooltipOpacity: 1,
  tooltipRadius: 8,
  tooltipPadding: '8px 12px',
  showGrid: false,
  showValueAxis: false,
  barRadius: 6,
  fill: 'gradient',
  barFill: 'gradient',
  legendPosition: 'top',
  legendAlign: 'start',
  legendMarker: 'circle',
};

/** Named presets of `KcThemeInput`. */
export const KC_THEMES: Readonly<Record<'soft', KcTheme>> = { soft: KC_THEME_SOFT };

/** The theme object of a theme or a preset name (`undefined` → `{}`). */
export function resolveTheme(theme: KcThemeInput | null | undefined): KcTheme {
  if (!theme) return {};
  return typeof theme === 'string' ? (KC_THEMES[theme] ?? {}) : theme;
}

/** `theme` over `parent`: keys of `theme` win; `gradient` merges by key. */
export function mergeTheme(parent: KcTheme, theme: KcThemeInput | null | undefined): KcTheme {
  const next = resolveTheme(theme);
  if (!theme) return parent;
  const gradient =
    parent.gradient || next.gradient ? { ...parent.gradient, ...next.gradient } : undefined;
  const tokens = parent.tokens || next.tokens ? { ...parent.tokens, ...next.tokens } : undefined;
  return { ...parent, ...next, ...(gradient ? { gradient } : {}), ...(tokens ? { tokens } : {}) };
}

const px = (value: number | string): string => (typeof value === 'number' ? `${value}px` : value);
const plain = (value: number | string): string => String(value);

/** Theme key → token and how its value is written. */
const TOKENS: readonly [keyof KcTheme, string, (value: never) => string][] = [
  ['fontFamily', '--kc-font-family', plain],
  ['fontSize', '--kc-font-size', px],
  ['tickFontSize', '--kc-tick-font-size', px],
  ['valueFontSize', '--kc-value-font-size', px],
  ['legendFontSize', '--kc-legend-font-size', px],
  ['tooltipFontSize', '--kc-tooltip-font-size', px],
  ['fontWeightStrong', '--kc-font-weight-strong', plain],
  ['success', '--kc-success', plain],
  ['warning', '--kc-warning', plain],
  ['danger', '--kc-danger', plain],
  ['info', '--kc-info', plain],
  ['positive', '--kc-positive', plain],
  ['negative', '--kc-negative', plain],
  ['text', '--kc-text', plain],
  ['muted', '--kc-muted', plain],
  ['tickColor', '--kc-tick-color', plain],
  ['axis', '--kc-axis', plain],
  ['grid', '--kc-grid', plain],
  ['border', '--kc-border', plain],
  ['surface', '--kc-surface', plain],
  ['track', '--kc-track', plain],
  ['focus', '--kc-focus', plain],
  ['radius', '--kc-radius', px],
  ['lineWidth', '--kc-line-width', plain],
  ['lineShadow', '--kc-line-shadow', plain],
  ['areaOpacity', '--kc-area-opacity', plain],
  ['gridDash', '--kc-grid-dash', plain],
  ['axisWidth', '--kc-axis-width', plain],
  ['legendMarkerSize', '--kc-legend-marker-size', px],
  ['legendGap', '--kc-legend-gap', px],
  ['tooltipBg', '--kc-tooltip-bg', plain],
  ['tooltipText', '--kc-tooltip-text', plain],
  ['tooltipOpacity', '--kc-tooltip-opacity', plain],
  ['tooltipRadius', '--kc-tooltip-radius', px],
  ['tooltipPadding', '--kc-tooltip-padding', plain],
];

/**
 * The `--kc-*` tokens of a theme, ready for a `style` object (`{ '--kc-font-size': '13px' }`).
 * Keys that are input defaults (grid, axis, radius, fill, legend) are not tokens and are left out.
 */
export function themeStyle(theme: KcThemeInput | null | undefined): Record<string, string> {
  const t = resolveTheme(theme);
  const style: Record<string, string> = {};
  for (const [key, token, write] of TOKENS) {
    const value = t[key];
    if (value !== undefined && value !== null && value !== '') {
      style[token] = (write as (v: unknown) => string)(value);
    }
  }
  t.palette?.slice(0, 10).forEach((color, i) => {
    if (color) style[`--kc-color-${i + 1}`] = color;
  });
  if (t.gradient?.from !== undefined) style['--kc-gradient-from-opacity'] = String(t.gradient.from);
  if (t.gradient?.to !== undefined) style['--kc-gradient-to-opacity'] = String(t.gradient.to);
  for (const [token, value] of Object.entries(t.tokens ?? {})) {
    if (token.startsWith('--kc-') && value !== undefined && value !== null && value !== '') {
      style[token] = String(value);
    }
  }
  return style;
}

/** `themeStyle` as a CSS declaration list (`--kc-font-size: 13px; …`), for HTML strings and PDFs. */
export function themeCss(theme: KcThemeInput | null | undefined): string;
/**
 * A light/dark pair (R3) as full rules: `:root { … }` (or `selector { … }`) for the light theme
 * and `${darkSelector} { … }` (default `.dark`) for the dark one; with `darkSelector: 'media'`
 * the dark block is `@media (prefers-color-scheme: dark) { :root { … } }`.
 */
export function themeCss(theme: KcThemePair, selector?: string): string;
export function themeCss(
  theme: KcThemeInput | KcThemePair | null | undefined,
  selector = ':root',
): string {
  if (isThemePair(theme)) {
    const light = `${selector} { ${declarations(theme.light)} }`;
    const dark = declarations(theme.dark);
    const darkSelector = theme.darkSelector ?? '.dark';
    return darkSelector === 'media'
      ? `${light}\n@media (prefers-color-scheme: dark) { ${selector} { ${dark} } }`
      : `${light}\n${darkSelector} { ${dark} }`;
  }
  return declarations(theme);
}

function declarations(theme: KcThemeInput | null | undefined): string {
  return Object.entries(themeStyle(theme))
    .map(([token, value]) => `${token}: ${value};`)
    .join(' ');
}

/**
 * A theme for each color scheme (R3): the renderers print it once as a `<style data-kc-theme>`
 * rule (`themeCss`) instead of inline tokens, so the charts follow the app's `.dark` class.
 * `darkSelector`: the selector of the dark block (default `.dark`), or `'media'` for
 * `@media (prefers-color-scheme: dark)`.
 */
export interface KcThemePair {
  light: KcThemeInput;
  dark: KcThemeInput;
  darkSelector?: string;
}

/** True for a `{ light, dark }` pair (a plain theme or a preset name is not one). */
export function isThemePair(theme: unknown): theme is KcThemePair {
  return (
    typeof theme === 'object' &&
    theme !== null &&
    'light' in theme &&
    'dark' in theme &&
    (theme as KcThemePair).light !== undefined &&
    (theme as KcThemePair).dark !== undefined
  );
}

/**
 * `--kc-*` values of a component's inputs, only those that are set (numbers get `unit`, e.g.
 * `'px'`): `{ '--kc-kpi-value-size': '24px' }`. Unset inputs leave the CSS default.
 */
export function inputTokens(
  entries: readonly (readonly [
    token: string,
    value: number | string | null | undefined,
    unit?: string,
  ])[],
): Record<string, string> {
  const style: Record<string, string> = {};
  for (const [token, value, unit = ''] of entries) {
    if (value === null || value === undefined || value === '') continue;
    style[token] = typeof value === 'number' ? `${value}${unit}` : value;
  }
  return style;
}
