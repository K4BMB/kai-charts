import { useMemo, useState } from 'react';
import {
  GaugeChart,
  KC_DEFAULT_PALETTE,
  gaugeBandOf,
  type GaugeBand,
  type GaugeSweep,
  type GaugeTarget,
  type Tone,
} from 'kai-charts-react';
import { GAUGE_BANDS, GAUGE_TARGET } from '../../sample-data';
import {
  Check,
  ColorField,
  LocaleFormatFields,
  NumberField,
  RangeField,
  SelectField,
  TextField,
} from '../fields';
import { RowsEditor, type RowsColumn } from '../rows-editor';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { DEFAULT_LOCALE, constLine, jsx, literal, snippet } from '../shared';

type BandRow = {
  from: number | null;
  to: number | null;
  label: string;
  tone: string;
  color: string;
};

/** Default text of `target.label` (`KcTexts.targetLabel`). */
const TARGET_LABEL = 'Meta';

/** Tone of a band; `''` leaves it out (the band takes the palette color of its index). */
const TONES = [
  { value: '', label: '(paleta)' },
  ...(['success', 'warning', 'danger', 'info', 'neutral'] as const).map((tone) => ({
    value: tone,
    label: tone,
  })),
];

const SWEEPS = [
  { value: '180', label: 'Medio círculo 180°' },
  { value: '240', label: 'Arco de 240°' },
] as const;

/** Fallbacks of the tone tokens (`--kc-success` …): the swatch of a band without its own color. */
const TONE_SWATCH: Record<string, string> = {
  success: '#16a34a',
  warning: '#f59e0b',
  danger: '#dc2626',
  info: '#0ea5e9',
  neutral: KC_DEFAULT_PALETTE[0],
};

/** Swatch of a band: its color, else its tone, else the palette color of its index. */
function bandColor(band: GaugeBand | undefined, index: number): string {
  return (
    band?.color ??
    TONE_SWATCH[band?.tone ?? ''] ??
    KC_DEFAULT_PALETTE[index % KC_DEFAULT_PALETTE.length]
  );
}

const INITIAL_ROWS: BandRow[] = GAUGE_BANDS.map((band) => ({
  from: band.from,
  to: band.to,
  label: band.label ?? '',
  tone: band.tone ?? '',
  color: band.color ?? '',
}));

/** Empty cells are left out of the band (`color` wins over `tone`, no tone = palette color). */
const toBands = (rows: readonly BandRow[]): GaugeBand[] =>
  rows.map((row) => ({
    from: row.from ?? 0,
    to: row.to ?? 0,
    label: row.label || undefined,
    tone: (row.tone || undefined) as Tone | undefined,
    color: row.color || undefined,
  }));

/**
 * Sandbox of `GaugeChart`: the value (or `null`), range and shape, editable traffic-light bands,
 * the goal, texts, sizes, colors and `onGaugeClick`. The number keeps the default format (a
 * percent of 0–100), so only the locale is offered.
 */
export function GaugeSandbox() {
  const [rows, setRows] = useState<BandRow[]>(INITIAL_ROWS);
  const [value, setValue] = useState<number | null>(72.5);
  const [noData, setNoData] = useState(false);
  const [min, setMin] = useState<number | null>(0);
  const [max, setMax] = useState<number | null>(100);
  const [sweep, setSweep] = useState<GaugeSweep>(180);
  const [hasTarget, setHasTarget] = useState(true);
  const [targetValue, setTargetValue] = useState<number | null>(GAUGE_TARGET.value);
  const [targetLabel, setTargetLabel] = useState(GAUGE_TARGET.label ?? TARGET_LABEL);
  const [caption, setCaption] = useState('terminan sin ir a la Sala');
  const [valueText, setValueText] = useState('');
  /** Stroke of the arc in px; `0` = automatic (10 % of the side). */
  const [thickness, setThickness] = useState(0);
  const [maxSizePx, setMaxSizePx] = useState(280);
  const [color, setColor] = useState('');
  const [trackColor, setTrackColor] = useState('');
  const [showTable, setShowTable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [label, setLabel] = useState('Precisión de la carga');
  const [locale, setLocale] = useState(DEFAULT_LOCALE);
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  /** Blank range fields fall back to the defaults (0–100). */
  const minValue = min ?? 0;
  const maxValue = max ?? 100;
  /** `null` draws only the track with «Sin datos». */
  const chartValue = noData ? null : value;
  const bands = useMemo(() => toBands(rows), [rows]);
  const target = useMemo<GaugeTarget | null>(
    () =>
      hasTarget && targetValue !== null
        ? { value: targetValue, label: targetLabel || undefined }
        : null,
    [hasTarget, targetValue, targetLabel],
  );
  const columns = useMemo<RowsColumn<BandRow>[]>(
    () => [
      { key: 'from', label: 'Desde', type: 'number' },
      { key: 'to', label: 'Hasta', type: 'number' },
      { key: 'label', label: 'Etiqueta', type: 'text' },
      { key: 'tone', label: 'Tono', type: 'select', options: TONES },
      {
        key: 'color',
        label: 'Color',
        type: 'color',
        fallback: (index) => bandColor(bands[index], index),
      },
    ],
    [bands],
  );
  /** Swatch of «Color del arco» while unset: the color of the band of the value. */
  const arcSwatch = useMemo(() => {
    if (chartValue === null) return KC_DEFAULT_PALETTE[0];
    const band = gaugeBandOf(bands, Math.min(maxValue, Math.max(minValue, chartValue)));
    return band ? bandColor(band, bands.indexOf(band)) : KC_DEFAULT_PALETTE[0];
  }, [bands, chartValue, minValue, maxValue]);

  /** «+ Fila» continues where the last band ends. */
  const newRow = (current: readonly BandRow[]): BandRow => {
    const from = current[current.length - 1]?.to ?? minValue;
    return { from, to: from + 10, label: '', tone: '', color: '' };
  };

  const code = useMemo(() => {
    const props = [`value={${chartValue === null ? 'null' : chartValue}}`];
    if (minValue !== 0) props.push(`min={${minValue}}`);
    if (maxValue !== 100) props.push(`max={${maxValue}}`);
    if (sweep !== 180) props.push(`sweep={${sweep}}`);
    const consts: string[] = [];
    if (bands.length > 0) {
      consts.push(constLine('bands', bands));
      props.push('bands={bands}');
    }
    if (target) {
      const goal = target.label === TARGET_LABEL ? { value: target.value } : target;
      props.push(`target={${literal(goal)}}`);
    }
    if (caption) props.push(`caption="${caption}"`);
    if (valueText) props.push(`valueText="${valueText}"`);
    if (thickness > 0) props.push(`thickness={${thickness}}`);
    if (maxSizePx !== 280) props.push(`maxSizePx={${maxSizePx}}`);
    if (color) props.push(`color="${color}"`);
    if (trackColor) props.push(`trackColor="${trackColor}"`);
    if (label) props.push(`label="${label}"`);
    if (locale !== DEFAULT_LOCALE) props.push(`locale="${locale}"`);
    if (showTable) props.push('showTable');
    if (loading) props.push('loading');
    props.push('onGaugeClick={onGaugeClick}');
    return snippet(consts, jsx('GaugeChart', props));
  }, [
    chartValue,
    minValue,
    maxValue,
    sweep,
    bands,
    target,
    caption,
    valueText,
    thickness,
    maxSizePx,
    color,
    trackColor,
    label,
    locale,
    showTable,
    loading,
  ]);

  const onGaugeClick = (clicked: number | null, band: GaugeBand | null) =>
    setLastEvent({
      name: 'onGaugeClick',
      summary: (
        <>
          <strong>
            {clicked === null ? 'null' : new Intl.NumberFormat(locale).format(clicked)}
          </strong>{' '}
          · {band ? (band.label ?? `${band.from}–${band.to}`) : 'sin banda'}
        </>
      ),
    });

  return (
    <SandboxLayout
      data={
        <RowsEditor
          columns={columns}
          rows={rows}
          onChange={setRows}
          newRow={newRow}
          json={bands}
          label="Bandas del medidor"
        />
      }
      options={
        <>
          <NumberField label="Valor" value={value} onChange={setValue} disabled={noData} />
          <Check label="Sin dato (null)" checked={noData} onChange={setNoData} />
          <NumberField label="Mínimo" value={min} placeholder="0" onChange={setMin} />
          <NumberField label="Máximo" value={max} placeholder="100" onChange={setMax} />
          <SelectField
            label="Forma"
            value={String(sweep)}
            options={SWEEPS}
            onChange={(next) => setSweep(next === '240' ? 240 : 180)}
            wide
          />
          <Check label="Meta" checked={hasTarget} onChange={setHasTarget} />
          <NumberField
            label="Valor de la meta"
            value={targetValue}
            onChange={setTargetValue}
            disabled={!hasTarget}
          />
          <TextField
            label="Rótulo"
            value={targetLabel}
            onChange={setTargetLabel}
            disabled={!hasTarget}
            wide
          />
          <TextField
            label="Texto bajo el número (caption)"
            value={caption}
            onChange={setCaption}
            wide
          />
          <TextField
            label="Texto propio del valor (valueText)"
            value={valueText}
            placeholder="El valor con su formato"
            onChange={setValueText}
            wide
          />
          <RangeField
            label="Grosor"
            value={thickness}
            min={0}
            max={40}
            unit="px"
            auto
            onChange={setThickness}
          />
          <RangeField
            label="Tamaño máximo"
            value={maxSizePx}
            min={120}
            max={400}
            step={10}
            unit="px"
            onChange={setMaxSizePx}
          />
          <ColorField
            label="Color del arco"
            value={color}
            fallback={arcSwatch}
            onChange={setColor}
          />
          <ColorField
            label="Color de la pista"
            value={trackColor}
            fallback="#e5e7eb"
            onChange={setTrackColor}
          />
          <Check label="Tabla espejo" checked={showTable} onChange={setShowTable} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <TextField label="Etiqueta accesible (label)" value={label} onChange={setLabel} wide />
          <LocaleFormatFields locale={locale} onLocale={setLocale} />
        </>
      }
      code={code}
      chart={
        <GaugeChart
          value={chartValue}
          min={minValue}
          max={maxValue}
          sweep={sweep}
          bands={bands}
          target={target}
          caption={caption}
          valueText={valueText || undefined}
          thickness={thickness || undefined}
          maxSizePx={maxSizePx}
          color={color || undefined}
          trackColor={trackColor || undefined}
          showTable={showTable}
          loading={loading}
          label={label}
          locale={locale}
          onGaugeClick={onGaugeClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Edita el valor, las bandas y la meta del panel y el medidor se actualiza al instante. Clic
          en el medidor para ver <code>onGaugeClick</code>.
        </>
      }
    />
  );
}
