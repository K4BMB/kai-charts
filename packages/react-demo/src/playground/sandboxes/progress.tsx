import { useMemo, useState } from 'react';
import { ProgressList, type ListValueColor, type ProgressItem, type Tone } from 'kai-charts-react';
import { DENSITY, JOURNEY_PROGRESS } from '../../sample-data';
import {
  Check,
  LocaleFormatFields,
  NumberField,
  RangeField,
  SelectField,
  TextField,
} from '../fields';
import { RowsEditor, type RowsColumn } from '../rows-editor';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { constLine, formatProps, jsx, resolveFormat, snippet, type FormatKey } from '../shared';

type ProgressRow = {
  label: string;
  value: number | null;
  target: number | null;
  projected: number | null;
  tone: string;
  caption: string;
};

const TONES = [
  { value: 'neutral', label: 'neutral' },
  { value: 'success', label: 'success' },
  { value: 'warning', label: 'warning' },
  { value: 'danger', label: 'danger' },
  { value: 'info', label: 'info' },
];

const VALUE_COLORS = [
  { value: 'row', label: 'Fila (row)' },
  { value: 'text', label: 'Texto (text)' },
] as const;

const COLUMNS: RowsColumn<ProgressRow>[] = [
  { key: 'label', label: 'Etiqueta', type: 'text' },
  {
    key: 'value',
    label: 'Valor',
    type: 'number',
    random: () => Math.round(Math.random() * 250) / 10,
  },
  {
    key: 'target',
    label: 'Meta (target)',
    type: 'number',
    random: () => Math.round(Math.random() * 250) / 10,
  },
  {
    key: 'projected',
    label: 'Proyectado (projected)',
    type: 'number',
    random: () => Math.round(Math.random() * 250) / 10,
  },
  { key: 'tone', label: 'Tono', type: 'select', options: TONES },
  { key: 'caption', label: 'Nota', type: 'text' },
];

const INITIAL_ROWS: ProgressRow[] = DENSITY.map((item) => ({
  label: item.label,
  value: item.value,
  target: null,
  projected: null,
  tone: item.tone ?? 'neutral',
  caption: item.caption ?? '',
}));

const newRow = (rows: readonly ProgressRow[]): ProgressRow => ({
  label: `Región ${rows.length + 1}`,
  value: Math.round(Math.random() * 250) / 10,
  target: null,
  projected: null,
  tone: 'neutral',
  caption: '',
});

/** `neutral` is the component default tone and is left out of the item. */
const toItems = (rows: readonly ProgressRow[]): ProgressItem[] =>
  rows.map((row) => ({
    label: row.label || 'Fila',
    value: row.value ?? 0,
    target: row.target ?? undefined,
    projected: row.projected ?? undefined,
    tone: row.tone === 'neutral' ? undefined : (row.tone as Tone),
    caption: row.caption || undefined,
  }));

export function ProgressSandbox() {
  const [rows, setRows] = useState<ProgressRow[]>(INITIAL_ROWS);

  const [max, setMax] = useState<number | null>(null);
  const [showValues, setShowValues] = useState(true);
  /** Bars from light to full color (`barFill: 'gradient'`). */
  const [gradient, setGradient] = useState(false);
  const [label, setLabel] = useState('Densidad de atención por región');
  const [locale, setLocale] = useState('es-VE');
  const [format, setFormat] = useState<FormatKey>('number');
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [valueColor, setValueColor] = useState<ListValueColor>('row');
  const [dividers, setDividers] = useState(true);
  /** Sizes in px; `0` leaves the prop unset (the stylesheet default). */
  const [trackHeight, setTrackHeight] = useState(0);
  const [labelSize, setLabelSize] = useState(0);
  const [valueSize, setValueSize] = useState(0);
  const [sublabelSize, setSublabelSize] = useState(0);
  /** `0` is a valid radius and gap: blank (`null`) leaves them unset. */
  const [trackRadius, setTrackRadius] = useState<number | null>(null);
  const [rowGapPx, setRowGapPx] = useState<number | null>(null);
  /** Loads the goal example: journeys in progress with their goal and projection. */
  const loadJourneys = () => {
    setRows(
      JOURNEY_PROGRESS.map((item) => ({
        label: item.label,
        value: item.value,
        target: item.target ?? null,
        projected: item.projected ?? null,
        tone: item.tone ?? 'neutral',
        caption: item.caption ?? '',
      })),
    );
    setLabel('Avance de las jornadas');
  };
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const items = useMemo(() => toItems(rows), [rows]);

  const code = useMemo(() => {
    const props = ['items={items}'];
    if (max !== null) props.push(`max={${max}}`);
    if (!showValues) props.push('showValues={false}');
    if (gradient) props.push('barFill="gradient"');
    if (valueColor !== 'row') props.push(`valueColor="${valueColor}"`);
    if (trackHeight > 0) props.push(`trackHeight={${trackHeight}}`);
    if (trackRadius !== null) props.push(`trackRadius={${trackRadius}}`);
    if (labelSize > 0) props.push(`labelSize={${labelSize}}`);
    if (valueSize > 0) props.push(`valueSize={${valueSize}}`);
    if (sublabelSize > 0) props.push(`sublabelSize={${sublabelSize}}`);
    if (!dividers) props.push('dividers={false}');
    if (rowGapPx !== null) props.push(`rowGapPx={${rowGapPx}}`);
    if (label) props.push(`label="${label}"`);
    props.push(...formatProps(locale, format));
    if (loading) props.push('loading');
    props.push('onItemClick={onItemClick}');
    return snippet([constLine('items', items)], jsx('ProgressList', props));
  }, [
    items,
    max,
    showValues,
    gradient,
    valueColor,
    trackHeight,
    trackRadius,
    labelSize,
    valueSize,
    sublabelSize,
    dividers,
    rowGapPx,
    label,
    locale,
    format,
    loading,
  ]);

  const onItemClick = (item: ProgressItem) =>
    setLastEvent({
      name: 'onItemClick',
      summary: (
        <>
          <strong>{item.label}</strong> = {item.value}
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
          label="Filas de progreso"
        />
      }
      options={
        <>
          <button type="button" className="secondary" onClick={loadJourneys}>
            Ejemplo: jornadas con meta y proyección
          </button>
          <NumberField label="Máximo (max)" value={max} placeholder="auto" onChange={setMax} />
          <Check label="Valores" checked={showValues} onChange={setShowValues} />
          <Check label="Degradado (barFill)" checked={gradient} onChange={setGradient} />
          <Check label="Divisores (dividers)" checked={dividers} onChange={setDividers} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Sin datos" checked={empty} onChange={setEmpty} />
          <SelectField
            label="Color del valor (valueColor)"
            value={valueColor}
            options={VALUE_COLORS}
            onChange={setValueColor}
          />
          <RangeField
            label="Alto de la pista (trackHeight)"
            value={trackHeight}
            min={0}
            max={24}
            unit="px"
            auto
            onChange={setTrackHeight}
          />
          <NumberField
            label="Radio de la pista (trackRadius)"
            value={trackRadius}
            placeholder="Redonda"
            step={1}
            min={0}
            onChange={setTrackRadius}
          />
          <RangeField
            label="Letra de la etiqueta (labelSize)"
            value={labelSize}
            min={0}
            max={24}
            unit="px"
            auto
            onChange={setLabelSize}
          />
          <RangeField
            label="Letra del valor (valueSize)"
            value={valueSize}
            min={0}
            max={28}
            unit="px"
            auto
            onChange={setValueSize}
          />
          <RangeField
            label="Letra de la nota (sublabelSize)"
            value={sublabelSize}
            min={0}
            max={20}
            unit="px"
            auto
            onChange={setSublabelSize}
          />
          <NumberField
            label="Separación entre filas (rowGapPx)"
            value={rowGapPx}
            placeholder="Por defecto"
            step={1}
            min={0}
            onChange={setRowGapPx}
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
        <ProgressList
          items={empty ? [] : items}
          max={max ?? undefined}
          showValues={showValues}
          barFill={gradient ? 'gradient' : 'solid'}
          valueColor={valueColor}
          trackHeight={trackHeight || undefined}
          trackRadius={trackRadius ?? undefined}
          labelSize={labelSize || undefined}
          valueSize={valueSize || undefined}
          sublabelSize={sublabelSize || undefined}
          dividers={dividers}
          rowGapPx={rowGapPx ?? undefined}
          label={label}
          locale={locale}
          valueFormat={resolveFormat(format)}
          loading={loading}
          onItemClick={onItemClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Edita las filas del panel y la lista se actualiza al instante. Clic en una fila para ver{' '}
          <code>onItemClick</code>.
        </>
      }
    />
  );
}
