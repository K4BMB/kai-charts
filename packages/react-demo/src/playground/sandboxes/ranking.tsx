import { useMemo, useState } from 'react';
import {
  RankingList,
  type ListValueColor,
  type RankStyle,
  type RankingItem,
  type RankingSort,
} from 'kai-charts-react';
import { CITIZENS_BY_STATE, JOURNEY_PERFORMANCE } from '../../sample-data';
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
  randomInt,
  resolveFormat,
  snippet,
  type FormatKey,
} from '../shared';

type RankingRow = {
  id?: string;
  label: string;
  sublabel: string;
  value: number | null;
  target: number | null;
  color: string;
};

const SORTS = [
  { value: 'desc', label: 'Descendente' },
  { value: 'asc', label: 'Ascendente' },
  { value: 'none', label: 'Sin ordenar' },
] as const;

const RANK_STYLES = [
  { value: 'circle', label: 'Círculo (circle)' },
  { value: 'plain', label: 'Número (plain)' },
  { value: 'none', label: 'Ninguna (none)' },
] as const;

const VALUE_COLORS = [
  { value: 'text', label: 'Texto (text)' },
  { value: 'row', label: 'Fila (row)' },
] as const;

/** Swatch of `rankSurface` while unset (the row color at 10 %). */
const ROW_SURFACE = '#e9effd';

const COLUMNS: RowsColumn<RankingRow>[] = [
  { key: 'label', label: 'Etiqueta', type: 'text' },
  { key: 'sublabel', label: 'Subetiqueta', type: 'text' },
  { key: 'value', label: 'Valor', type: 'number', random: () => randomInt(500, 6000) },
  { key: 'target', label: 'Meta (target)', type: 'number', random: () => randomInt(500, 6000) },
  { key: 'color', label: 'Color', type: 'color', fallback: () => defaultColor(0) },
];

const INITIAL_ROWS: RankingRow[] = CITIZENS_BY_STATE.map((item) => ({
  id: item.id,
  label: item.label,
  sublabel: item.sublabel ?? '',
  value: item.value,
  target: null,
  color: item.color ?? '',
}));

const newRow = (rows: readonly RankingRow[]): RankingRow => ({
  label: `Estado ${rows.length + 1}`,
  sublabel: '',
  value: randomInt(500, 6000),
  target: null,
  color: '',
});

const toItems = (rows: readonly RankingRow[]): RankingItem[] =>
  rows.map((row) => ({
    id: row.id,
    label: row.label || 'Fila',
    sublabel: row.sublabel || undefined,
    value: row.value ?? 0,
    target: row.target ?? undefined,
    color: row.color || undefined,
  }));

export function RankingSandbox() {
  const [rows, setRows] = useState<RankingRow[]>(INITIAL_ROWS);

  const [limit, setLimit] = useState<number | null>(null);
  const [sort, setSort] = useState<RankingSort>('desc');
  const [showBars, setShowBars] = useState(true);
  /** Bars from light to full color (`barFill: 'gradient'`). */
  const [gradient, setGradient] = useState(false);
  const [showRank, setShowRank] = useState(true);
  const [label, setLabel] = useState('Ciudadanos atendidos por estado');
  const [locale, setLocale] = useState('es-VE');
  const [format, setFormat] = useState<FormatKey>('number');
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [rankStyle, setRankStyle] = useState<RankStyle>('circle');
  const [rankFirstColor, setRankFirstColor] = useState('');
  const [rankColor, setRankColor] = useState('');
  const [rankSurface, setRankSurface] = useState('');
  const [valueColor, setValueColor] = useState<ListValueColor>('text');
  const [dividers, setDividers] = useState(true);
  /** Sizes in px; `0` leaves the prop unset (the stylesheet default). */
  const [rankSize, setRankSize] = useState(0);
  const [trackHeight, setTrackHeight] = useState(0);
  const [labelSize, setLabelSize] = useState(0);
  const [valueSize, setValueSize] = useState(0);
  const [sublabelSize, setSublabelSize] = useState(0);
  /** `0` is a valid radius and gap: blank (`null`) leaves them unset. */
  const [trackRadius, setTrackRadius] = useState<number | null>(null);
  const [rowGapPx, setRowGapPx] = useState<number | null>(null);
  /** Loads the goal example: procedures per service point and day against a goal of 38. */
  const loadJourneys = () => {
    setRows(
      JOURNEY_PERFORMANCE.map((item) => ({
        label: item.label,
        sublabel: item.sublabel ?? '',
        value: item.value,
        target: item.target ?? null,
        color: '',
      })),
    );
    setSort('none');
    setLabel('Trámites por estación y día');
  };
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const items = useMemo(() => toItems(rows), [rows]);

  const code = useMemo(() => {
    const props = ['items={items}'];
    if (limit !== null) props.push(`limit={${limit}}`);
    if (sort !== 'desc') props.push(`sort="${sort}"`);
    if (!showBars) props.push('showBars={false}');
    if (gradient) props.push('barFill="gradient"');
    if (!showRank) props.push('showRank={false}');
    if (rankStyle !== 'circle') props.push(`rankStyle="${rankStyle}"`);
    if (rankSize > 0) props.push(`rankSize={${rankSize}}`);
    if (rankFirstColor) props.push(`rankFirstColor="${rankFirstColor}"`);
    if (rankColor) props.push(`rankColor="${rankColor}"`);
    if (rankSurface) props.push(`rankSurface="${rankSurface}"`);
    if (valueColor !== 'text') props.push(`valueColor="${valueColor}"`);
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
    return snippet([constLine('items', items)], jsx('RankingList', props));
  }, [
    items,
    limit,
    sort,
    showBars,
    gradient,
    showRank,
    rankStyle,
    rankSize,
    rankFirstColor,
    rankColor,
    rankSurface,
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

  const onItemClick = (item: RankingItem) =>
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
          label="Filas del ranking"
        />
      }
      options={
        <>
          <button type="button" className="secondary" onClick={loadJourneys}>
            Ejemplo: rendimiento contra la meta de 38
          </button>
          <NumberField
            label="Límite (limit)"
            value={limit}
            placeholder="todas"
            step={1}
            min={1}
            onChange={setLimit}
          />
          <SelectField label="Orden (sort)" value={sort} options={SORTS} onChange={setSort} />
          <Check label="Barras" checked={showBars} onChange={setShowBars} />
          <Check label="Degradado (barFill)" checked={gradient} onChange={setGradient} />
          <Check label="Posición" checked={showRank} onChange={setShowRank} />
          <Check label="Divisores (dividers)" checked={dividers} onChange={setDividers} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Sin datos" checked={empty} onChange={setEmpty} />
          <SelectField
            label="Estilo de la posición (rankStyle)"
            value={rankStyle}
            options={RANK_STYLES}
            onChange={setRankStyle}
          />
          <SelectField
            label="Color del valor (valueColor)"
            value={valueColor}
            options={VALUE_COLORS}
            onChange={setValueColor}
          />
          <RangeField
            label="Tamaño de la posición (rankSize)"
            value={rankSize}
            min={0}
            max={40}
            unit="px"
            auto
            onChange={setRankSize}
          />
          <ColorField
            label="Primera posición (rankFirstColor)"
            value={rankFirstColor}
            fallback={defaultColor(0)}
            onChange={setRankFirstColor}
          />
          <ColorField
            label="Demás posiciones (rankColor)"
            value={rankColor}
            fallback={defaultColor(0)}
            onChange={setRankColor}
          />
          <ColorField
            label="Fondo de la posición (rankSurface)"
            value={rankSurface}
            fallback={ROW_SURFACE}
            onChange={setRankSurface}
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
            label="Letra de la subetiqueta (sublabelSize)"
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
        <RankingList
          items={empty ? [] : items}
          limit={limit ?? undefined}
          sort={sort}
          showBars={showBars}
          barFill={gradient ? 'gradient' : 'solid'}
          showRank={showRank}
          rankStyle={rankStyle}
          rankSize={rankSize || undefined}
          rankFirstColor={rankFirstColor || undefined}
          rankColor={rankColor || undefined}
          rankSurface={rankSurface || undefined}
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
          Edita las filas del panel y el ranking se actualiza al instante. Clic en una fila para ver{' '}
          <code>onItemClick</code>.
        </>
      }
    />
  );
}
