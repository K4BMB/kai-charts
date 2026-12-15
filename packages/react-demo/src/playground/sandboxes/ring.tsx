import { useMemo, useState } from 'react';
import {
  RingChart,
  type RingItem,
  type RingLegendPosition,
  type RingLineCap,
} from 'kai-charts-react';
import { RINGS } from '../../sample-data';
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
import {
  constLine,
  defaultColor,
  formatProps,
  jsx,
  resolveFormat,
  snippet,
  type FormatKey,
} from '../shared';

type RingRow = { name: string; value: number | null; max: number | null; color: string };

/** Opacity of the track when it takes the ring color (component default). */
const TRACK_OPACITY = 0.14;

const LINE_CAPS = [
  { value: 'round', label: 'Redondos (round)' },
  { value: 'butt', label: 'Rectos (butt)' },
] as const;

const LEGEND_POSITIONS = [
  { value: 'bottom', label: 'Abajo (bottom)' },
  { value: 'right', label: 'Derecha (right)' },
  { value: 'none', label: 'Ninguna (none)' },
] as const;

const angleText = (angle: number | null): string => (angle === null ? 'auto' : `${angle}°`);

const COLUMNS: RowsColumn<RingRow>[] = [
  { key: 'name', label: 'Nombre', type: 'text' },
  {
    key: 'value',
    label: 'Valor',
    type: 'number',
    random: () => Math.round(Math.random() * 1000) / 1000,
  },
  { key: 'max', label: 'Máximo', type: 'number', placeholder: '1' },
  { key: 'color', label: 'Color', type: 'color', fallback: defaultColor },
];

const INITIAL_ROWS: RingRow[] = RINGS.map((ring) => ({
  name: ring.name,
  value: ring.value,
  max: ring.max ?? 1,
  color: ring.color ?? '',
}));

const newRow = (rows: readonly RingRow[]): RingRow => ({
  name: `Anillo ${rows.length + 1}`,
  value: Math.round(Math.random() * 1000) / 1000,
  max: 1,
  color: '',
});

/** `max` 1 (or blank) is the component default and is left out of the item. */
const toItems = (rows: readonly RingRow[]): RingItem[] =>
  rows.map((row) => ({
    name: row.name || 'Anillo',
    value: row.value ?? 0,
    max: row.max !== null && row.max !== 1 ? row.max : undefined,
    color: row.color || undefined,
  }));

export function RingSandbox() {
  const [rows, setRows] = useState<RingRow[]>(INITIAL_ROWS);

  const [size, setSize] = useState(200);
  const [thickness, setThickness] = useState(0);
  const [gap, setGap] = useState(4);
  const [centerLabel, setCenterLabel] = useState('Saldo');
  const [centerValue, setCenterValue] = useState<number | null>(0.917);
  const [centerTrend, setCenterTrend] = useState<number | null>(0.038);
  const [invertTrend, setInvertTrend] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [label, setLabel] = useState('Atención nacional');
  const [locale, setLocale] = useState('es-VE');
  const [format, setFormat] = useState<FormatKey>('percent');
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [legendPosition, setLegendPosition] = useState<RingLegendPosition>('bottom');
  /** `null` = the component default (`0` and `startAngle + 360`: a full ring). */
  const [startAngle, setStartAngle] = useState<number | null>(null);
  const [endAngle, setEndAngle] = useState<number | null>(null);
  const [trackColor, setTrackColor] = useState('');
  const [trackOpacity, setTrackOpacity] = useState(TRACK_OPACITY);
  const [lineCap, setLineCap] = useState<RingLineCap>('round');
  /** Sizes in px; `0` leaves the prop unset (the stylesheet default). */
  const [centerLabelSize, setCenterLabelSize] = useState(0);
  const [centerValueSize, setCenterValueSize] = useState(0);
  const [centerValueColor, setCenterValueColor] = useState('');
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const items = useMemo(() => toItems(rows), [rows]);
  /** Where the sliders sit while the angles are unset. */
  const startShown = startAngle ?? 0;
  const endShown = endAngle ?? startShown + 360;
  /** `trackOpacity` only matters while the track takes the ring color (no `trackColor`). */
  const chartTrackOpacity = trackColor || trackOpacity === TRACK_OPACITY ? undefined : trackOpacity;
  /** «Completo»: both angles back to the default (a closed ring from the top). */
  const fullRing = () => {
    setStartAngle(null);
    setEndAngle(null);
  };
  /** «Medio anillo»: from -90° to 90°, the upper half. */
  const halfRing = () => {
    setStartAngle(-90);
    setEndAngle(90);
  };

  const code = useMemo(() => {
    const props = ['items={items}'];
    if (size !== 200) props.push(`size={${size}}`);
    if (thickness > 0) props.push(`thickness={${thickness}}`);
    if (gap !== 4) props.push(`gap={${gap}}`);
    if (centerLabel) props.push(`centerLabel="${centerLabel}"`);
    if (centerValue !== null) props.push(`centerValue={${centerValue}}`);
    if (centerTrend !== null) props.push(`centerTrend={${centerTrend}}`);
    if (invertTrend) props.push('invertTrend');
    if (!showLegend) props.push('showLegend={false}');
    if (legendPosition !== 'bottom') props.push(`legendPosition="${legendPosition}"`);
    if (startAngle !== null && startAngle !== 0) props.push(`startAngle={${startAngle}}`);
    if (endAngle !== null && endAngle !== (startAngle ?? 0) + 360)
      props.push(`endAngle={${endAngle}}`);
    if (trackColor) props.push(`trackColor="${trackColor}"`);
    if (chartTrackOpacity !== undefined) props.push(`trackOpacity={${chartTrackOpacity}}`);
    if (lineCap !== 'round') props.push(`lineCap="${lineCap}"`);
    if (centerLabelSize > 0) props.push(`centerLabelSize={${centerLabelSize}}`);
    if (centerValueSize > 0) props.push(`centerValueSize={${centerValueSize}}`);
    if (centerValueColor) props.push(`centerValueColor="${centerValueColor}"`);
    if (label) props.push(`label="${label}"`);
    props.push(...formatProps(locale, format, 'percent'));
    if (loading) props.push('loading');
    props.push('onRingClick={onRingClick}');
    return snippet([constLine('items', items)], jsx('RingChart', props));
  }, [
    items,
    size,
    thickness,
    gap,
    centerLabel,
    centerValue,
    centerTrend,
    invertTrend,
    showLegend,
    legendPosition,
    startAngle,
    endAngle,
    trackColor,
    chartTrackOpacity,
    lineCap,
    centerLabelSize,
    centerValueSize,
    centerValueColor,
    label,
    locale,
    format,
    loading,
  ]);

  const onRingClick = (item: RingItem) =>
    setLastEvent({
      name: 'onRingClick',
      summary: (
        <>
          <strong>{item.name}</strong> = {item.value}
        </>
      ),
    });

  return (
    <SandboxLayout
      data={
        <RowsEditor
          columns={COLUMNS}
          rows={rows}
          onChange={setRows}
          newRow={newRow}
          json={items}
          label="Anillos"
        />
      }
      options={
        <>
          <RangeField
            label="Tamaño"
            value={size}
            min={120}
            max={320}
            step={10}
            unit="px"
            onChange={setSize}
          />
          <RangeField
            label="Grosor"
            value={thickness}
            min={0}
            max={24}
            unit="px"
            valueText={thickness === 0 ? 'auto' : undefined}
            onChange={setThickness}
          />
          <RangeField label="Separación" value={gap} min={0} max={12} unit="px" onChange={setGap} />
          <SelectField
            label="Extremos de los arcos (lineCap)"
            value={lineCap}
            options={LINE_CAPS}
            onChange={setLineCap}
          />
          <RangeField
            label="Ángulo inicial (startAngle)"
            value={startShown}
            min={-180}
            max={180}
            step={5}
            valueText={angleText(startAngle)}
            onChange={setStartAngle}
          />
          <RangeField
            label="Ángulo final (endAngle)"
            value={endShown}
            min={-180}
            max={540}
            step={5}
            valueText={angleText(endAngle)}
            onChange={setEndAngle}
          />
          <div className="actions wide">
            <button type="button" className="secondary" onClick={fullRing}>
              Completo
            </button>
            <button type="button" className="secondary" onClick={halfRing}>
              Medio anillo
            </button>
          </div>
          <ColorField
            label="Color de la pista (trackColor)"
            value={trackColor}
            fallback="#e5e7eb"
            onChange={setTrackColor}
          />
          <RangeField
            label="Opacidad de la pista (trackOpacity)"
            value={trackOpacity}
            min={0}
            max={1}
            step={0.01}
            disabled={!!trackColor}
            onChange={setTrackOpacity}
          />
          <TextField label="Texto central" value={centerLabel} onChange={setCenterLabel} />
          <NumberField
            label="Valor central"
            value={centerValue}
            placeholder="ninguno"
            onChange={setCenterValue}
          />
          <NumberField
            label="Tendencia central (razón)"
            value={centerTrend}
            placeholder="ninguna"
            onChange={setCenterTrend}
          />
          <RangeField
            label="Letra del texto central (centerLabelSize)"
            value={centerLabelSize}
            min={0}
            max={28}
            unit="px"
            auto
            onChange={setCenterLabelSize}
          />
          <RangeField
            label="Letra del valor central (centerValueSize)"
            value={centerValueSize}
            min={0}
            max={56}
            unit="px"
            auto
            onChange={setCenterValueSize}
          />
          <ColorField
            label="Color del valor central (centerValueColor)"
            value={centerValueColor}
            fallback="#1f2937"
            onChange={setCenterValueColor}
          />
          <Check label="Tendencia invertida" checked={invertTrend} onChange={setInvertTrend} />
          <Check label="Leyenda" checked={showLegend} onChange={setShowLegend} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Sin datos" checked={empty} onChange={setEmpty} />
          <SelectField
            label="Posición de la leyenda (legendPosition)"
            value={legendPosition}
            options={LEGEND_POSITIONS}
            onChange={setLegendPosition}
          />
          <TextField label="Etiqueta accesible (label)" value={label} onChange={setLabel} wide />
          <LocaleFormatFields
            locale={locale}
            onLocale={setLocale}
            format={format}
            onFormat={setFormat}
          />
        </>
      }
      code={code}
      chart={
        <RingChart
          items={empty ? [] : items}
          size={size}
          thickness={thickness > 0 ? thickness : undefined}
          gap={gap}
          centerLabel={centerLabel}
          centerValue={centerValue ?? undefined}
          centerTrend={centerTrend ?? undefined}
          invertTrend={invertTrend}
          showLegend={showLegend}
          legendPosition={legendPosition}
          startAngle={startAngle ?? undefined}
          endAngle={endAngle ?? undefined}
          trackColor={trackColor || undefined}
          trackOpacity={chartTrackOpacity}
          lineCap={lineCap === 'round' ? undefined : lineCap}
          centerLabelSize={centerLabelSize || undefined}
          centerValueSize={centerValueSize || undefined}
          centerValueColor={centerValueColor || undefined}
          label={label}
          locale={locale}
          valueFormat={resolveFormat(format, 'percent')}
          loading={loading}
          onRingClick={onRingClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Edita los anillos del panel y el gráfico se actualiza al instante. Clic en un anillo para
          ver <code>onRingClick</code>.
        </>
      }
    />
  );
}
