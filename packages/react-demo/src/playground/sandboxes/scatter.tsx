import { useMemo, useState } from 'react';
import {
  ScatterChart,
  type LegendPosition,
  type ReferenceLine,
  type ScatterPointEvent,
  type ScatterScale,
  type ScatterSeries,
} from 'kai-charts-react';
import { HOURS_FORMAT, SCATTER_SERIES } from '../../sample-data';
import {
  Check,
  LocaleFormatFields,
  NumberField,
  RangeField,
  SelectField,
  TextField,
} from '../fields';
import { LEGEND_POSITIONS } from '../legend-options';
import { RowsEditor, type RowsColumn } from '../rows-editor';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { DEFAULT_LOCALE, constLine, jsx, literal, randomInt, snippet } from '../shared';

/** One editable point: its series by name, day (x), hours (y) and records (`size`). */
type PointRow = {
  series: string;
  x: number | null;
  y: number | null;
  size: number | null;
};

const SCALES = [
  { value: 'linear', label: 'Lineal' },
  { value: 'log', label: 'Logarítmica' },
] as const;

/** `includeZero` (R9): omitted (the nice range of the data), forced zero or fitted to the data. */
const INCLUDE_ZERO = [
  { value: 'auto', label: 'Automático (rango de los datos)' },
  { value: 'true', label: 'Incluir el cero' },
  { value: 'false', label: 'Ajustar al rango con margen' },
] as const;
type IncludeZeroOption = (typeof INCLUDE_ZERO)[number]['value'];

const SERIES_NAMES = SCATTER_SERIES.map((s) => s.name);
const SERIES_OPTIONS = SERIES_NAMES.map((name) => ({ value: name, label: name }));

const INITIAL_ROWS: PointRow[] = SCATTER_SERIES.flatMap((s) =>
  s.points.map((p) => ({ series: s.name, x: Number(p.x), y: p.y, size: p.size ?? null })),
);

/** Rows → one cloud per series name (series order of the sample); blank cells are skipped. */
const toSeries = (rows: readonly PointRow[]): ScatterSeries[] =>
  SERIES_NAMES.map((name) => ({
    name,
    points: rows
      .filter((row) => row.series === name && row.x !== null && row.y !== null)
      .map((row) => ({
        x: row.x as number,
        y: row.y as number,
        size: row.size ?? undefined,
      })),
  }));

/**
 * Sandbox of `ScatterChart`: the response times of a month (two clouds, hours on a log axis),
 * editable point by point; scales, medians, size legend, reference line, mirror table and
 * `onPointClick`.
 */
export function ScatterSandbox() {
  const [rows, setRows] = useState<PointRow[]>(INITIAL_ROWS);
  const [yScale, setYScale] = useState<ScatterScale>('log');
  const [xScale, setXScale] = useState<ScatterScale>('linear');
  const [includeZeroOption, setIncludeZeroOption] = useState<IncludeZeroOption>('auto');
  const [showMedian, setShowMedian] = useState(true);
  const [showSizeLegend, setShowSizeLegend] = useState(true);
  const [legendPosition, setLegendPosition] = useState<LegendPosition>('bottom');
  const [goal, setGoal] = useState<number | null>(null);
  const [minR, setMinR] = useState(3);
  const [maxR, setMaxR] = useState(12);
  const [height, setHeight] = useState(300);
  const [showTable, setShowTable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [label, setLabel] = useState('Tiempos de respuesta por solicitud');
  const [xHeader, setXHeader] = useState('Día');
  const [valueHeader, setValueHeader] = useState('Horas');
  const [sizeHeader, setSizeHeader] = useState('Actas');
  const [locale, setLocale] = useState(DEFAULT_LOCALE);
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const series = useMemo(() => toSeries(rows), [rows]);
  const referenceLines = useMemo<ReferenceLine[]>(
    () => (goal === null ? [] : [{ value: goal, label: 'Plazo' }]),
    [goal],
  );
  const sizeRangePx = useMemo<[number, number]>(() => [minR, Math.max(minR, maxR)], [minR, maxR]);
  const includeZero = includeZeroOption === 'auto' ? undefined : includeZeroOption === 'true';
  const columns = useMemo<RowsColumn<PointRow>[]>(
    () => [
      { key: 'series', label: 'Serie', type: 'select', options: SERIES_OPTIONS },
      { key: 'x', label: 'Día (x)', type: 'number', random: () => randomInt(1, 30) },
      { key: 'y', label: 'Horas (y)', type: 'number' },
      { key: 'size', label: 'Actas (size)', type: 'number', random: () => randomInt(1, 400) },
    ],
    [],
  );
  const newRow = (current: readonly PointRow[]): PointRow => ({
    series: current[current.length - 1]?.series ?? SERIES_NAMES[0],
    x: randomInt(1, 30),
    y: 1,
    size: 1,
  });

  const code = useMemo(() => {
    const props = ['series={series}'];
    if (xScale !== 'linear') props.push(`xScale="${xScale}"`);
    if (yScale !== 'linear') props.push(`yScale="${yScale}"`);
    if (includeZero !== undefined) props.push(`includeZero={${includeZero}}`);
    props.push(`yFormat={${literal(HOURS_FORMAT)}}`);
    if (showMedian) props.push('showMedian');
    if (showSizeLegend) props.push('showSizeLegend');
    if (legendPosition !== 'bottom') props.push(`legendPosition="${legendPosition}"`);
    if (referenceLines.length) props.push(`referenceLines={${literal(referenceLines)}}`);
    if (minR !== 3 || maxR !== 12) props.push(`sizeRangePx={${literal(sizeRangePx)}}`);
    if (height !== 300) props.push(`height={${height}}`);
    if (xHeader) props.push(`xHeader="${xHeader}"`);
    if (valueHeader) props.push(`valueHeader="${valueHeader}"`);
    if (sizeHeader) props.push(`sizeHeader="${sizeHeader}"`);
    if (label) props.push(`label="${label}"`);
    if (locale !== DEFAULT_LOCALE) props.push(`locale="${locale}"`);
    if (showTable) props.push('showTable');
    if (loading) props.push('loading');
    props.push('onPointClick={onPointClick}');
    return snippet([constLine('series', series)], jsx('ScatterChart', props));
  }, [
    series,
    xScale,
    yScale,
    includeZero,
    showMedian,
    showSizeLegend,
    legendPosition,
    referenceLines,
    minR,
    maxR,
    sizeRangePx,
    height,
    xHeader,
    valueHeader,
    sizeHeader,
    label,
    locale,
    showTable,
    loading,
  ]);

  const onPointClick = (e: ScatterPointEvent) =>
    setLastEvent({
      name: 'onPointClick',
      summary: (
        <>
          <strong>{e.series.name}</strong> · día {String(e.point.x)} ={' '}
          {new Intl.NumberFormat(locale, HOURS_FORMAT).format(e.point.y)} h
          {e.point.size !== undefined && <> · {e.point.size} actas</>}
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
          json={series}
          label="Puntos de la dispersión"
        />
      }
      options={
        <>
          <SelectField
            label="Escala Y (yScale)"
            value={yScale}
            options={SCALES}
            onChange={setYScale}
          />
          <SelectField
            label="Escala X (xScale)"
            value={xScale}
            options={SCALES}
            onChange={setXScale}
          />
          <SelectField
            label="Cero en los ejes (includeZero)"
            value={includeZeroOption}
            options={INCLUDE_ZERO}
            onChange={setIncludeZeroOption}
            wide
          />
          <Check
            label="Mediana por serie (showMedian)"
            checked={showMedian}
            onChange={setShowMedian}
          />
          <Check
            label="Leyenda de tamaños (showSizeLegend)"
            checked={showSizeLegend}
            onChange={setShowSizeLegend}
          />
          <SelectField
            label="Posición de la leyenda (legendPosition)"
            value={legendPosition}
            options={LEGEND_POSITIONS}
            onChange={setLegendPosition}
          />
          <NumberField
            label="Plazo en horas (referenceLines)"
            value={goal}
            onChange={setGoal}
            placeholder="Sin plazo"
          />
          <RangeField
            label="Radio mínimo"
            value={minR}
            min={1}
            max={10}
            unit="px"
            onChange={setMinR}
          />
          <RangeField
            label="Radio máximo"
            value={maxR}
            min={4}
            max={30}
            unit="px"
            onChange={setMaxR}
          />
          <RangeField
            label="Alto"
            value={height}
            min={200}
            max={480}
            step={20}
            unit="px"
            onChange={setHeight}
          />
          <Check label="Tabla espejo" checked={showTable} onChange={setShowTable} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Sin datos" checked={empty} onChange={setEmpty} />
          <TextField label="Cabecera de x (xHeader)" value={xHeader} onChange={setXHeader} />
          <TextField
            label="Cabecera del valor (valueHeader)"
            value={valueHeader}
            onChange={setValueHeader}
          />
          <TextField
            label="Cabecera del tamaño (sizeHeader)"
            value={sizeHeader}
            onChange={setSizeHeader}
          />
          <TextField label="Etiqueta accesible (label)" value={label} onChange={setLabel} wide />
          <LocaleFormatFields locale={locale} onLocale={setLocale} />
        </>
      }
      code={code}
      chart={
        <ScatterChart
          series={empty ? [] : series}
          xScale={xScale}
          yScale={yScale}
          includeZero={includeZero}
          yFormat={HOURS_FORMAT}
          showMedian={showMedian}
          showSizeLegend={showSizeLegend}
          legendPosition={legendPosition}
          referenceLines={referenceLines}
          sizeRangePx={sizeRangePx}
          height={height}
          showTable={showTable}
          loading={loading}
          xHeader={xHeader || undefined}
          valueHeader={valueHeader || undefined}
          sizeHeader={sizeHeader || undefined}
          label={label}
          locale={locale}
          onPointClick={onPointClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Edita los puntos del panel y la nube se actualiza al instante. Con la escala logarítmica
          las dos nubes (cientos de horas y menos de dos) se leen a la vez. Clic en un punto para
          ver <code>onPointClick</code>.
        </>
      }
    />
  );
}
