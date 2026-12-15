import { useMemo, useState } from 'react';
import { KpiCard } from 'kai-charts-react';
import { KpiIcon } from '../../kpi-icon';
import { KPIS } from '../../sample-data';
import {
  Check,
  ColorField,
  LocaleFormatFields,
  NumberField,
  RangeField,
  SelectField,
  TextField,
} from '../fields';
import { SandboxLayout } from '../sandbox-layout';
import { defaultColor, formatProps, jsx, resolveFormat, type FormatKey } from '../shared';

const SAMPLE = KPIS[0];

type KpiVariant = 'plain' | 'card' | 'compact';
/** «Recortar en una línea»: automatic (only `compact` truncates), always or never. */
type TruncateMode = 'auto' | 'true' | 'false';

const VARIANTS = [
  { value: 'plain', label: 'Sin marco (plain)' },
  { value: 'card', label: 'Tarjeta (card)' },
  { value: 'compact', label: 'Compacta (compact)' },
] as const;

const TRUNCATE_MODES = [
  { value: 'auto', label: 'Automático' },
  { value: 'true', label: 'Sí' },
  { value: 'false', label: 'No' },
] as const;

/** `hex` at `ratio` over white: what the default icon circle (accent at 12 %) looks like. */
function tint(hex: string, ratio: number): string {
  const rgb = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x2563eb;
  const channel = (shift: number) =>
    Math.round(((rgb >> shift) & 255) * ratio + 255 * (1 - ratio))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/** KPI card sandbox: plain fields instead of rows; the card sits in a 320 px box. */
const SPARK: (number | null)[] = [3100, 3350, null, 3900, 4100, 4400, 4672];

export function KpiSandbox() {
  const [label, setLabel] = useState(SAMPLE.label);
  const [value, setValue] = useState<number | null>(
    typeof SAMPLE.value === 'number' ? SAMPLE.value : null,
  );
  const [subtext, setSubtext] = useState(SAMPLE.subtext ?? '');
  const [trend, setTrend] = useState<number | null>(SAMPLE.trend ?? null);

  const [invertTrend, setInvertTrend] = useState(false);
  const [color, setColor] = useState('');
  const [locale, setLocale] = useState('es-VE');
  const [format, setFormat] = useState<FormatKey>('number');
  const [loading, setLoading] = useState(false);
  const [variant, setVariant] = useState<KpiVariant>('plain');
  /** 0.18: mini trend (last seven days, one gap) and the goal of the period. */
  const [showSpark, setShowSpark] = useState(false);
  const [sparkPartialLast, setSparkPartialLast] = useState(true);
  const [target, setTarget] = useState<number | null>(null);
  /** Sizes in px; `0` leaves the prop unset (the default of the variant). */
  const [iconCircleSize, setIconCircleSize] = useState(0);
  const [iconSize, setIconSize] = useState(0);
  const [labelSize, setLabelSize] = useState(0);
  const [valueSize, setValueSize] = useState(0);
  const [metaSize, setMetaSize] = useState(0);
  const [accentSurface, setAccentSurface] = useState('');
  const [truncateMode, setTruncateMode] = useState<TruncateMode>('auto');
  /** `undefined` = automatic: the card truncates only in the compact variant. */
  const truncate = truncateMode === 'auto' ? undefined : truncateMode === 'true';

  const code = useMemo(() => {
    const props = [`label="${label}"`, `value={${value ?? 0}}`];
    if (subtext) props.push(`subtext="${subtext}"`);
    if (trend !== null) props.push(`trend={${trend}}`);
    if (invertTrend) props.push('invertTrend');
    if (color) props.push(`color="${color}"`);
    props.push(...formatProps(locale, format));
    if (loading) props.push('loading');
    if (variant !== 'plain') props.push(`variant="${variant}"`);
    if (showSpark) {
      props.push(`spark={[${SPARK.join(', ')}]}`);
      if (sparkPartialLast) props.push('sparkPartialLast');
    }
    if (target) props.push(`target={${target}}`);
    const sizes = { iconCircleSize, iconSize, labelSize, valueSize, metaSize };
    for (const [name, px] of Object.entries(sizes)) if (px > 0) props.push(`${name}={${px}}`);
    if (accentSurface) props.push(`accentSurface="${accentSurface}"`);
    if (truncate === true) props.push('truncate');
    if (truncate === false) props.push('truncate={false}');
    props.push('icon={<CalendarIcon />}');
    return jsx('KpiCard', props);
  }, [
    label,
    value,
    subtext,
    trend,
    invertTrend,
    color,
    locale,
    format,
    loading,
    variant,
    showSpark,
    sparkPartialLast,
    target,
    iconCircleSize,
    iconSize,
    labelSize,
    valueSize,
    metaSize,
    accentSurface,
    truncate,
  ]);

  return (
    <SandboxLayout
      data={
        <div className="options">
          <TextField label="Etiqueta (label)" value={label} onChange={setLabel} wide />
          <NumberField label="Valor" value={value} onChange={setValue} />
          <NumberField
            label="Tendencia (razón)"
            value={trend}
            placeholder="ninguna"
            onChange={setTrend}
          />
          <TextField
            label="Texto secundario (subtext)"
            value={subtext}
            onChange={setSubtext}
            wide
          />
        </div>
      }
      options={
        <>
          <Check label="Tendencia invertida" checked={invertTrend} onChange={setInvertTrend} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Minitendencia (spark)" checked={showSpark} onChange={setShowSpark} />
          <Check
            label="Último punto parcial"
            checked={sparkPartialLast}
            onChange={setSparkPartialLast}
          />
          <NumberField label="Meta (target)" value={target} onChange={setTarget} min={0} />
          <SelectField
            label="Variante (variant)"
            value={variant}
            options={VARIANTS}
            onChange={setVariant}
            wide
          />
          <SelectField
            label="Recortar en una línea (truncate)"
            value={truncateMode}
            options={TRUNCATE_MODES}
            onChange={setTruncateMode}
          />
          <ColorField
            label="Color del icono"
            value={color}
            fallback={defaultColor(0)}
            onChange={setColor}
          />
          <ColorField
            label="Fondo del círculo (accentSurface)"
            value={accentSurface}
            fallback={tint(color || defaultColor(0), 0.12)}
            onChange={setAccentSurface}
          />
          <RangeField
            label="Círculo del icono (iconCircleSize)"
            value={iconCircleSize}
            min={0}
            max={80}
            unit="px"
            auto
            onChange={setIconCircleSize}
          />
          <RangeField
            label="Dibujo del icono (iconSize)"
            value={iconSize}
            min={0}
            max={48}
            unit="px"
            auto
            onChange={setIconSize}
          />
          <RangeField
            label="Letra de la etiqueta (labelSize)"
            value={labelSize}
            min={0}
            max={28}
            unit="px"
            auto
            onChange={setLabelSize}
          />
          <RangeField
            label="Letra del valor (valueSize)"
            value={valueSize}
            min={0}
            max={56}
            unit="px"
            auto
            onChange={setValueSize}
          />
          <RangeField
            label="Letra de la nota (metaSize)"
            value={metaSize}
            min={0}
            max={24}
            unit="px"
            auto
            onChange={setMetaSize}
          />
          <LocaleFormatFields
            locale={locale}
            onLocale={setLocale}
            format={format}
            onFormat={setFormat}
          />
        </>
      }
      code={code}
      cardClassName="kpi-box"
      chart={
        <KpiCard
          label={label}
          value={value ?? 0}
          subtext={subtext}
          trend={trend ?? undefined}
          invertTrend={invertTrend}
          color={color || undefined}
          locale={locale}
          valueFormat={resolveFormat(format)}
          loading={loading}
          variant={variant}
          spark={showSpark ? SPARK : undefined}
          sparkPartialLast={sparkPartialLast}
          target={target || undefined}
          iconCircleSize={iconCircleSize || undefined}
          iconSize={iconSize || undefined}
          accentSurface={accentSurface || undefined}
          labelSize={labelSize || undefined}
          valueSize={valueSize || undefined}
          metaSize={metaSize || undefined}
          truncate={truncate}
          icon={<KpiIcon name="calendar" />}
        />
      }
      lastEvent={null}
      hint={
        <>
          Edita los campos del panel y la tarjeta se actualiza al instante. <code>KpiCard</code> no
          emite eventos.
        </>
      }
    />
  );
}
