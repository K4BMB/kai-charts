import { useMemo, useState, type CSSProperties } from 'react';
import {
  BarChart,
  KC_DEFAULT_PALETTE,
  KaiChartsProvider,
  KpiCard,
  LineChart,
  RingChart,
  themeStyle,
  type KcTheme,
  type TooltipTheme,
} from 'kai-charts-react';
import { KPIS, LINE_SAMPLE, PROCEDURES_BY_DAY, RINGS } from '../sample-data';
import { KpiIcon } from '../kpi-icon';
import { ColorField, RangeField, SelectField, TextField } from './fields';
import { literal, useCopy } from './shared';

/** Fallbacks printed in the color pickers while a token is unset (the values of `tokens.css`). */
const DEFAULTS = {
  palette: KC_DEFAULT_PALETTE.slice(0, 6),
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

type ColorKey = Exclude<keyof typeof DEFAULTS, 'palette'>;
const COLOR_FIELDS: readonly { key: ColorKey; label: string }[] = [
  { key: 'success', label: 'Éxito (success)' },
  { key: 'warning', label: 'Aviso (warning)' },
  { key: 'danger', label: 'Peligro (danger)' },
  { key: 'info', label: 'Información (info)' },
  { key: 'text', label: 'Texto (text)' },
  { key: 'muted', label: 'Texto secundario (muted)' },
  { key: 'tickColor', label: 'Ejes (tickColor)' },
  { key: 'axis', label: 'Línea base (axis)' },
  { key: 'grid', label: 'Cuadrícula (grid)' },
  { key: 'surface', label: 'Superficie (surface)' },
  { key: 'track', label: 'Pista (track)' },
  { key: 'focus', label: 'Foco (focus)' },
];

const TOOLTIP_THEMES = [
  { value: '', label: 'Por defecto (oscuro)' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'light', label: 'Claro' },
] as const;

/** Numeric tokens: `0` = unset (the component default). */
interface Sizes {
  fontSize: number;
  tickFontSize: number;
  valueFontSize: number;
  legendFontSize: number;
  tooltipFontSize: number;
  radius: number;
  barRadius: number;
  lineWidth: number;
  pointRadius: number;
  areaOpacity: number;
}
const SIZE_FIELDS: readonly {
  key: keyof Sizes;
  label: string;
  min: number;
  max: number;
  step?: number;
  unit: string;
}[] = [
  { key: 'fontSize', label: 'Letra base (fontSize)', min: 0, max: 20, unit: 'px' },
  { key: 'tickFontSize', label: 'Letra de los ejes (tickFontSize)', min: 0, max: 20, unit: 'px' },
  {
    key: 'valueFontSize',
    label: 'Letra de los valores (valueFontSize)',
    min: 0,
    max: 20,
    unit: 'px',
  },
  {
    key: 'legendFontSize',
    label: 'Letra de la leyenda (legendFontSize)',
    min: 0,
    max: 20,
    unit: 'px',
  },
  {
    key: 'tooltipFontSize',
    label: 'Letra del tooltip (tooltipFontSize)',
    min: 0,
    max: 20,
    unit: 'px',
  },
  { key: 'radius', label: 'Radio de esquinas (radius)', min: 0, max: 20, unit: 'px' },
  { key: 'barRadius', label: 'Radio de las barras (barRadius)', min: 0, max: 16, unit: 'px' },
  {
    key: 'lineWidth',
    label: 'Grosor de las líneas (lineWidth)',
    min: 0,
    max: 8,
    step: 0.5,
    unit: 'px',
  },
  { key: 'pointRadius', label: 'Radio de los puntos (pointRadius)', min: 0, max: 8, unit: 'px' },
  {
    key: 'areaOpacity',
    label: 'Opacidad del área (areaOpacity)',
    min: 0,
    max: 1,
    step: 0.05,
    unit: '',
  },
];

const INITIAL_SIZES: Sizes = {
  fontSize: 0,
  tickFontSize: 0,
  valueFontSize: 0,
  legendFontSize: 0,
  tooltipFontSize: 0,
  radius: 0,
  barRadius: 0,
  lineWidth: 0,
  pointRadius: 0,
  areaOpacity: 0,
};

/** `--kc-*` declarations of a theme, one per line, ready for a stylesheet. */
function themeCssBlock(theme: KcTheme): string {
  const entries = Object.entries(themeStyle(theme));
  if (entries.length === 0) return ':root {\n  /* sin cambios: el tema por defecto */\n}';
  return `:root {\n${entries.map(([token, value]) => `  ${token}: ${value};`).join('\n')}\n}`;
}

/** The `<KaiChartsProvider>` line with the theme as a TypeScript object. */
function themeConfig(theme: KcTheme, pointRadius: number): string {
  const object = literal(theme, '', 'const theme: KcTheme = '.length);
  const lines = [
    "import { KaiChartsProvider, type KcTheme } from 'kai-charts-react';",
    '',
    `const theme: KcTheme = ${object};`,
    '',
    '<KaiChartsProvider config={{ theme }}>',
    '  {/* …tus gráficos… */}',
    '</KaiChartsProvider>',
  ];
  if (pointRadius > 0)
    lines.push(
      '',
      `// El radio de los puntos es una prop: <LineChart pointRadius={${pointRadius}} />`,
    );
  return lines.join('\n');
}

/**
 * «Tema» panel (C14.10): sliders and color pickers for the tokens of `KcTheme`, a live preview
 * of a bar chart, a line chart, a ring and a KPI card under `themeStyle(theme)`, and the theme
 * as CSS (`--kc-*`) or as the provider configuration.
 */
export function ThemePanel() {
  const [sizes, setSizes] = useState<Sizes>(INITIAL_SIZES);
  const [palette, setPalette] = useState<string[]>(['', '', '', '', '', '']);
  const [colors, setColors] = useState<Record<ColorKey, string>>({
    success: '',
    warning: '',
    danger: '',
    info: '',
    text: '',
    muted: '',
    tickColor: '',
    axis: '',
    grid: '',
    surface: '',
    track: '',
    focus: '',
  });
  const [gridDash, setGridDash] = useState('');
  const [tooltipTheme, setTooltipTheme] = useState<'' | TooltipTheme>('');
  const [cssCopied, copyCss] = useCopy();
  const [configCopied, copyConfig] = useCopy();

  const setSize = (key: keyof Sizes) => (value: number) =>
    setSizes((current) => ({ ...current, [key]: value }));
  const setColor = (key: ColorKey) => (value: string) =>
    setColors((current) => ({ ...current, [key]: value }));
  const setPaletteAt = (index: number) => (value: string) =>
    setPalette((current) => current.map((color, i) => (i === index ? value : color)));

  /** Only the tokens that were set: an empty theme prints an empty object. */
  const theme = useMemo<KcTheme>(() => {
    const next: KcTheme = {};
    if (sizes.fontSize) next.fontSize = sizes.fontSize;
    if (sizes.tickFontSize) next.tickFontSize = sizes.tickFontSize;
    if (sizes.valueFontSize) next.valueFontSize = sizes.valueFontSize;
    if (sizes.legendFontSize) next.legendFontSize = sizes.legendFontSize;
    if (sizes.tooltipFontSize) next.tooltipFontSize = sizes.tooltipFontSize;
    if (palette.some((color) => color)) {
      next.palette = palette.map((color, i) => color || DEFAULTS.palette[i]);
    }
    for (const field of COLOR_FIELDS) {
      const value = colors[field.key];
      if (value) next[field.key] = value;
    }
    if (sizes.radius) next.radius = sizes.radius;
    if (sizes.barRadius) next.barRadius = sizes.barRadius;
    if (sizes.lineWidth) next.lineWidth = sizes.lineWidth;
    if (sizes.areaOpacity) next.areaOpacity = sizes.areaOpacity;
    if (gridDash) next.gridDash = gridDash;
    if (tooltipTheme) next.tooltipTheme = tooltipTheme;
    return next;
  }, [sizes, palette, colors, gridDash, tooltipTheme]);

  const css = useMemo(() => themeCssBlock(theme), [theme]);
  const config = useMemo(() => themeConfig(theme, sizes.pointRadius), [theme, sizes.pointRadius]);
  const previewStyle = useMemo(() => themeStyle(theme) as CSSProperties, [theme]);
  const kpi = KPIS[0];

  return (
    <div className="play">
      <aside className="panel">
        <section>
          <h2>Letra y formas</h2>
          <div className="options">
            {SIZE_FIELDS.map((field) => (
              <RangeField
                key={field.key}
                label={field.label}
                value={sizes[field.key]}
                min={field.min}
                max={field.max}
                step={field.step}
                unit={field.unit}
                auto
                onChange={setSize(field.key)}
              />
            ))}
            <TextField
              label="Guiones de la cuadrícula (gridDash)"
              value={gridDash}
              placeholder="4 4"
              onChange={setGridDash}
            />
            <SelectField
              label="Tooltip (tooltipTheme)"
              value={tooltipTheme}
              options={TOOLTIP_THEMES}
              onChange={setTooltipTheme}
            />
          </div>
        </section>
        <section>
          <h2>Colores</h2>
          <div className="options">
            {palette.map((color, i) => (
              <ColorField
                key={i}
                label={`Serie ${i + 1} (palette[${i}])`}
                value={color}
                fallback={DEFAULTS.palette[i]}
                onChange={setPaletteAt(i)}
              />
            ))}
            {COLOR_FIELDS.map((field) => (
              <ColorField
                key={field.key}
                label={field.label}
                value={colors[field.key]}
                fallback={DEFAULTS[field.key]}
                onChange={setColor(field.key)}
              />
            ))}
          </div>
        </section>
        <section>
          <h2>CSS</h2>
          <pre>
            <code>{css}</code>
          </pre>
          <button type="button" onClick={() => copyCss(css)}>
            {cssCopied ? '¡Copiado!' : 'Copiar CSS'}
          </button>
        </section>
        <section>
          <h2>Configuración</h2>
          <pre>
            <code>{config}</code>
          </pre>
          <button type="button" onClick={() => copyConfig(config)}>
            {configCopied ? '¡Copiado!' : 'Copiar configuración'}
          </button>
        </section>
      </aside>

      <div className="stage">
        <div className="card">
          <KaiChartsProvider config={{ theme }}>
            <div className="stack theme-preview" style={previewStyle}>
              <BarChart
                categories={PROCEDURES_BY_DAY.categories}
                series={PROCEDURES_BY_DAY.series}
                height={200}
                label="Trámites por día"
              />
              <LineChart
                categories={LINE_SAMPLE.categories}
                series={LINE_SAMPLE.series}
                height={200}
                area
                pointRadius={sizes.pointRadius || undefined}
                label="Tendencia"
              />
              <RingChart items={RINGS} centerLabel="Avance" centerValue="72%" size={150} />
              <KpiCard
                label={kpi.label}
                value={kpi.value}
                subtext={kpi.subtext}
                trend={kpi.trend}
                icon={<KpiIcon name={kpi.icon} />}
              />
            </div>
          </KaiChartsProvider>
        </div>
        <p className="status">
          Mueve los controles y los cuatro gráficos cambian a la vez. «Copiar CSS» da las variables{' '}
          <code>--kc-*</code> para tu hoja de estilos; «Copiar configuración», el objeto para{' '}
          <code>{'<KaiChartsProvider theme>'}</code>.
        </p>
      </div>
    </div>
  );
}
