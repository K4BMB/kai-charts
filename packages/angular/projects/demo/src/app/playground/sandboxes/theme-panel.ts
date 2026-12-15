import {
  ChangeDetectionStrategy,
  Component,
  WritableSignal,
  computed,
  signal,
} from '@angular/core';
import {
  KC_DEFAULT_PALETTE,
  KcBarChart,
  KcKpiCard,
  KcLineChart,
  KcRingChart,
  KcTheme,
  TooltipTheme,
  themeStyle,
} from 'kai-charts';
import { KPIS, LINE_SAMPLE, PROCEDURES_BY_DAY, RINGS } from '../../sample-data';
import { copyToClipboard } from '../editors/clipboard';
import { CodeBox } from '../editors/code-box';
import { ColorField } from '../editors/color-field';
import { inputValue } from '../editors/dom';
import { RangeField } from '../editors/range-field';
import { tsLiteral } from '../editors/snippet';

/** Fallback swatches of the color pickers while a token is unset (the stylesheet defaults). */
const SWATCH = {
  success: '#16a34a',
  warning: '#f59e0b',
  danger: '#dc2626',
  info: '#0ea5e9',
  text: '#111827',
  muted: '#6b7280',
  tickColor: '#6b7280',
  axis: '#9ca3af',
  grid: '#e5e7eb',
  surface: '#ffffff',
  track: '#e5e7eb',
  focus: '#111827',
} as const;

type ColorKey = keyof typeof SWATCH;
const COLOR_KEYS = Object.keys(SWATCH) as ColorKey[];

/** Spanish label of each color token of the panel. */
const COLOR_LABELS: Record<ColorKey, string> = {
  success: 'Éxito (success)',
  warning: 'Alerta (warning)',
  danger: 'Peligro (danger)',
  info: 'Información (info)',
  text: 'Texto (text)',
  muted: 'Texto secundario (muted)',
  tickColor: 'Ejes: etiquetas (tickColor)',
  axis: 'Línea del eje (axis)',
  grid: 'Cuadrícula (grid)',
  surface: 'Superficie (surface)',
  track: 'Pista (track)',
  focus: 'Foco (focus)',
};

type SizeKey = 'fontSize' | 'tickFontSize' | 'valueFontSize' | 'legendFontSize' | 'tooltipFontSize';
const SIZE_KEYS: readonly SizeKey[] = [
  'fontSize',
  'tickFontSize',
  'valueFontSize',
  'legendFontSize',
  'tooltipFontSize',
];
const SIZE_LABELS: Record<SizeKey, string> = {
  fontSize: 'Letra base (fontSize)',
  tickFontSize: 'Letra de los ejes (tickFontSize)',
  valueFontSize: 'Letra de los valores (valueFontSize)',
  legendFontSize: 'Letra de la leyenda (legendFontSize)',
  tooltipFontSize: 'Letra del tooltip (tooltipFontSize)',
};

/** Palette slots offered (the theme accepts up to 10). */
const PALETTE_SLOTS = 6;

/** Defaults of the shape options; the theme only lists what differs. */
const DEFAULTS = { barRadius: 2, lineWidth: 2, pointRadius: 3, areaOpacity: 0.12 };

/**
 * «Tema» panel (C14.10): sliders and color pickers for the tokens of `KcTheme`, a live preview
 * of four components under `themeStyle(theme)` and two buttons that copy the `--kc-*` CSS or
 * the `provideKaiCharts({ theme })` configuration.
 */
@Component({
  selector: 'app-theme-panel',
  imports: [KcBarChart, KcLineChart, KcRingChart, KcKpiCard, CodeBox, ColorField, RangeField],
  templateUrl: './theme-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemePanel {
  // Type: 0 = unset (the stylesheet default)
  protected readonly sizes: Record<SizeKey, WritableSignal<number>> = {
    fontSize: signal(0),
    tickFontSize: signal(0),
    valueFontSize: signal(0),
    legendFontSize: signal(0),
    tooltipFontSize: signal(0),
  };
  // Colors: '' = unset
  protected readonly palette = Array.from({ length: PALETTE_SLOTS }, () => signal(''));
  protected readonly colors: Record<ColorKey, WritableSignal<string>> = {
    success: signal(''),
    warning: signal(''),
    danger: signal(''),
    info: signal(''),
    text: signal(''),
    muted: signal(''),
    tickColor: signal(''),
    axis: signal(''),
    grid: signal(''),
    surface: signal(''),
    track: signal(''),
    focus: signal(''),
  };
  /** Rows of the panel: label, signal and swatch, so the template loops instead of repeating. */
  protected readonly sizeFields = SIZE_KEYS.map((key) => ({
    key,
    label: SIZE_LABELS[key],
    value: this.sizes[key],
  }));
  protected readonly paletteFields = this.palette.map((value, i) => ({
    label: `Color ${i + 1} (palette)`,
    value,
    fallback: KC_DEFAULT_PALETTE[i],
  }));
  protected readonly colorFields = COLOR_KEYS.map((key) => ({
    key,
    label: COLOR_LABELS[key],
    value: this.colors[key],
    fallback: SWATCH[key],
  }));
  // Shapes
  /** Corner radius of tooltips and cards in px; 0 = unset. */
  protected readonly radius = signal(0);
  protected readonly barRadius = signal(DEFAULTS.barRadius);
  protected readonly lineWidth = signal(DEFAULTS.lineWidth);
  /** Input of `kc-line-chart` (not a theme key): previewed on the line chart only. */
  protected readonly pointRadius = signal(DEFAULTS.pointRadius);
  /** Opacity of the area under the lines, in hundredths (slider 0–100). */
  protected readonly areaOpacity = signal(Math.round(DEFAULTS.areaOpacity * 100));
  protected readonly gridDash = signal('');
  protected readonly tooltipTheme = signal<TooltipTheme>('dark');

  protected readonly copied = signal<'css' | 'config' | null>(null);

  // Preview data
  protected readonly byDay = PROCEDURES_BY_DAY;
  protected readonly line = LINE_SAMPLE;
  protected readonly rings = RINGS;
  protected readonly kpi = KPIS[0];

  /** The `KcTheme` with only the keys the user set. */
  protected readonly theme = computed<KcTheme>(() => {
    const theme: KcTheme = {};
    for (const key of SIZE_KEYS) {
      const value = this.sizes[key]();
      if (value > 0) theme[key] = value;
    }
    const palette = this.palette.map((c) => c());
    if (palette.some((c) => c)) {
      theme.palette = palette.map((c, i) => c || KC_DEFAULT_PALETTE[i]);
    }
    for (const key of COLOR_KEYS) {
      const value = this.colors[key]();
      if (value) theme[key] = value;
    }
    if (this.radius() > 0) theme.radius = this.radius();
    if (this.barRadius() !== DEFAULTS.barRadius) theme.barRadius = this.barRadius();
    if (this.lineWidth() !== DEFAULTS.lineWidth) theme.lineWidth = this.lineWidth();
    const opacity = this.areaOpacity() / 100;
    if (opacity !== DEFAULTS.areaOpacity) theme.areaOpacity = opacity;
    if (this.gridDash()) theme.gridDash = this.gridDash();
    if (this.tooltipTheme() !== 'dark') theme.tooltipTheme = this.tooltipTheme();
    return theme;
  });
  /** `--kc-*` custom properties of the theme, the same object the preview binds to `[style]`. */
  protected readonly style = computed(() => themeStyle(this.theme()));
  protected readonly css = computed(() => {
    const lines = Object.entries(this.style()).map(([token, value]) => `  ${token}: ${value};`);
    return lines.length
      ? `:root {\n${lines.join('\n')}\n}`
      : '/* Sin tokens: el tema por defecto */';
  });
  protected readonly config = computed(() => {
    const theme = this.theme();
    const entries = Object.entries(theme).map(([key, value]) => `    ${key}: ${tsLiteral(value)},`);
    const body = entries.length ? `{\n${entries.join('\n')}\n  }` : '{}';
    const note =
      this.pointRadius() !== DEFAULTS.pointRadius
        ? `\n\n// pointRadius no es parte del tema: va como entrada del gráfico de líneas\n<kc-line-chart [pointRadius]="${this.pointRadius()}" … />`
        : '';
    return `provideKaiCharts({\n  theme: ${body},\n})${note}`;
  });

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected copyCss(): void {
    copyToClipboard(this.css());
    this.flash('css');
  }

  protected copyConfig(): void {
    copyToClipboard(this.config());
    this.flash('config');
  }

  /** Back to the default theme. */
  protected reset(): void {
    for (const key of SIZE_KEYS) this.sizes[key].set(0);
    this.palette.forEach((c) => c.set(''));
    for (const key of COLOR_KEYS) this.colors[key].set('');
    this.radius.set(0);
    this.barRadius.set(DEFAULTS.barRadius);
    this.lineWidth.set(DEFAULTS.lineWidth);
    this.pointRadius.set(DEFAULTS.pointRadius);
    this.areaOpacity.set(Math.round(DEFAULTS.areaOpacity * 100));
    this.gridDash.set('');
    this.tooltipTheme.set('dark');
  }

  private flash(which: 'css' | 'config'): void {
    this.copied.set(which);
    setTimeout(() => this.copied.set(null), 1500);
  }
}
