import { useMemo, useState } from 'react';
import {
  LineChart,
  type ChartPointEvent,
  type CurveType,
  type EndLabelMode,
  type ReferenceBand,
  type ReferenceLine,
  type LegendAlign,
  type LegendMarker,
  type LegendPosition,
  type TooltipRowsFn,
} from 'kai-charts-react';
import { LINE_SAMPLE, NINETY_DAYS_LINE, NO_DATA } from '../../sample-data';
import {
  Check,
  LocaleFormatFields,
  NumberField,
  RangeField,
  SelectField,
  TextField,
} from '../fields';
import {
  LABEL_ROTATIONS,
  LEGEND_ALIGNS,
  LEGEND_MARKERS,
  LEGEND_POSITIONS,
  labelRotationOf,
  type LabelRotationOption,
} from '../legend-options';
import { MatrixEditor, useMatrixData } from '../matrix-editor';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import {
  constLine,
  formatProps,
  jsx,
  legendValue,
  literal,
  resolveFormat,
  snippet,
  type FormatKey,
  type LegendMode,
} from '../shared';

/** «Fila con la posición»: `tooltipRows` adds the point's position (1-based) from `index`. */
const POSITION_ROW: TooltipRowsFn = ({ rows, index }) => [
  ...rows,
  { name: 'Posición', value: String((index ?? 0) + 1) },
];
const POSITION_ROW_CODE =
  "tooltipRows={({ rows, index }) => [...rows, { name: 'Posición', value: String((index ?? 0) + 1) }]}";

const END_LABELS = [
  { value: 'value', label: 'Valor' },
  { value: 'name', label: 'Nombre de la serie' },
  { value: 'both', label: 'Nombre · valor' },
  { value: 'auto', label: 'Automático según el ancho' },
] as const;
const CURVES = [
  { value: 'smooth', label: 'Suave (monótona)' },
  { value: 'linear', label: 'Recta' },
] as const;
const LEGEND_MODES = [
  { value: 'auto', label: 'Automática' },
  { value: 'true', label: 'Siempre' },
  { value: 'false', label: 'Nunca' },
] as const;

/** Line chart sandbox: same matrix editor as the bars, line-specific options. */
export function LineSandbox() {
  const matrix = useMatrixData(LINE_SAMPLE);

  const [curve, setCurve] = useState<CurveType>('smooth');
  const [area, setArea] = useState(false);
  const [includeZero, setIncludeZero] = useState(true);
  const [showEndValues, setShowEndValues] = useState(false);
  // C20: scrollable category axis.
  const [scrollable, setScrollable] = useState(false);
  /** What the end labels say (`endLabel`). */
  const [endLabel, setEndLabel] = useState<EndLabelMode>('value');
  /** Legend placement and marker, and font sizes per role (`legend*`, `tickFontSize`, `valueFontSize`). */
  const [legendPosition, setLegendPosition] = useState<LegendPosition>('bottom');
  const [legendAlign, setLegendAlign] = useState<LegendAlign>('center');
  const [legendMarker, setLegendMarker] = useState<LegendMarker>('square');
  const [tickFont, setTickFont] = useState<number | null>(null);
  const [valueFont, setValueFont] = useState<number | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showValueAxis, setShowValueAxis] = useState(true);
  const [showCategoryAxis, setShowCategoryAxis] = useState(true);
  const [rotation, setRotation] = useState<LabelRotationOption>('auto');
  const [showTable, setShowTable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [legend, setLegend] = useState<LegendMode>('auto');
  const [height, setHeight] = useState(280);
  const [pointRadius, setPointRadius] = useState(3);
  const [goal, setGoal] = useState<number | null>(null);
  const [band, setBand] = useState(false);
  const [highlightOutside, setHighlightOutside] = useState(false);
  const [consecutiveAlert, setConsecutiveAlert] = useState<number | null>(null);
  /** Last category partial (`partialFrom`) and its text (`partialLabel`). */
  const [partialLast, setPartialLast] = useState(false);
  const [partialLabel, setPartialLabel] = useState('Parcial · corte 14:00');
  const [label, setLabel] = useState('Ciudadanos atendidos por jornada');
  const [locale, setLocale] = useState('es-VE');
  const [format, setFormat] = useState<FormatKey>('number');
  const [positionRow, setPositionRow] = useState(false);
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const { categories, chartSeries } = matrix;
  const partialFrom = partialLast && categories.length ? categories.length - 1 : null;
  const referenceLines = useMemo<ReferenceLine[]>(
    () => (goal === null ? [] : [{ value: goal, label: 'Meta' }]),
    [goal],
  );
  /** Band of ±10 % around the first series. */
  const reference = useMemo<ReferenceBand | null>(
    () => (band ? { series: 0, tolerancePercent: 10 } : null),
    [band],
  );

  const labelRotation = labelRotationOf(rotation);
  const code = useMemo(() => {
    const props = ['categories={categories}', 'series={series}'];
    if (curve !== 'smooth') props.push(`curve="${curve}"`);
    if (area) props.push('area');
    if (!includeZero) props.push('includeZero={false}');
    if (showEndValues) props.push('showEndValues');
    if (scrollable) props.push('scrollable', 'scrollButtons');
    if (showEndValues && endLabel !== 'value') props.push(`endLabel="${endLabel}"`);
    if (legendPosition !== 'bottom') props.push(`legendPosition="${legendPosition}"`);
    if (legendAlign !== 'center') props.push(`legendAlign="${legendAlign}"`);
    if (legendMarker !== 'square') props.push(`legendMarker="${legendMarker}"`);
    if (tickFont !== null) props.push(`tickFontSize={${tickFont}}`);
    if (valueFont !== null) props.push(`valueFontSize={${valueFont}}`);
    if (partialFrom !== null) {
      props.push(`partialFrom={${partialFrom}}`);
      if (partialLabel !== 'Parcial') props.push(`partialLabel="${partialLabel}"`);
    }
    if (!showGrid) props.push('showGrid={false}');
    if (!showValueAxis) props.push('showValueAxis={false}');
    if (!showCategoryAxis) props.push('showCategoryAxis={false}');
    if (labelRotation !== undefined) props.push(`labelRotation={${labelRotation}}`);
    if (showTable) props.push('showTable');
    if (legend !== 'auto') props.push(`showLegend={${legend}}`);
    if (height !== 280) props.push(`height={${height}}`);
    if (pointRadius !== 3) props.push(`pointRadius={${pointRadius}}`);
    if (label) props.push(`label="${label}"`);
    props.push(...formatProps(locale, format));
    if (loading) props.push('loading');
    if (referenceLines.length) props.push(`referenceLines={${literal(referenceLines)}}`);
    if (reference) props.push(`reference={${literal(reference)}}`);
    if (highlightOutside) props.push('highlightOutside');
    if (consecutiveAlert !== null) props.push(`consecutiveAlert={${consecutiveAlert}}`);
    if (positionRow) props.push(POSITION_ROW_CODE);
    props.push('onPointClick={onPointClick}');
    if (reference) props.push('onOutsideChange={onOutsideChange}');
    return snippet(
      [constLine('categories', categories), constLine('series', chartSeries)],
      jsx('LineChart', props),
    );
  }, [
    categories,
    chartSeries,
    curve,
    area,
    includeZero,
    showEndValues,
    scrollable,
    endLabel,
    legendPosition,
    legendAlign,
    legendMarker,
    tickFont,
    valueFont,
    partialFrom,
    partialLabel,
    showGrid,
    showValueAxis,
    showCategoryAxis,
    labelRotation,
    showTable,
    legend,
    height,
    pointRadius,
    referenceLines,
    reference,
    highlightOutside,
    consecutiveAlert,
    positionRow,
    label,
    locale,
    format,
    loading,
  ]);

  const onOutsideChange = (indexes: number[]) =>
    setLastEvent({
      name: 'onOutsideChange',
      summary: <>{indexes.map((i) => categories[i]).join(', ') || 'ninguno'}</>,
    });

  const onPointClick = (e: ChartPointEvent) =>
    setLastEvent({
      name: 'onPointClick',
      summary: (
        <>
          <strong>{e.category}</strong> · {e.series} = {e.value}
        </>
      ),
    });

  return (
    <SandboxLayout
      data={<MatrixEditor state={matrix} />}
      options={
        <>
          <SelectField label="Curva" value={curve} options={CURVES} onChange={setCurve} />
          <SelectField label="Leyenda" value={legend} options={LEGEND_MODES} onChange={setLegend} />
          <Check label="Área" checked={area} onChange={setArea} />
          <Check label="Incluir cero" checked={includeZero} onChange={setIncludeZero} />
          <Check label="Valores finales" checked={showEndValues} onChange={setShowEndValues} />
          <Check label="Desplazable (C20)" checked={scrollable} onChange={setScrollable} />
          {scrollable && (
            <button type="button" className="chip" onClick={() => matrix.load(NINETY_DAYS_LINE)}>
              Cargar 90 días
            </button>
          )}
          <SelectField
            label="Texto final (endLabel)"
            value={endLabel}
            options={END_LABELS}
            onChange={setEndLabel}
          />
          <SelectField
            label="Posición de la leyenda (legendPosition)"
            value={legendPosition}
            options={LEGEND_POSITIONS}
            onChange={setLegendPosition}
          />
          <SelectField
            label="Alineación de la leyenda (legendAlign)"
            value={legendAlign}
            options={LEGEND_ALIGNS}
            onChange={setLegendAlign}
          />
          <SelectField
            label="Marcador de la leyenda (legendMarker)"
            value={legendMarker}
            options={LEGEND_MARKERS}
            onChange={setLegendMarker}
          />
          <NumberField
            label="Letra de los ejes en px (tickFontSize)"
            value={tickFont}
            onChange={setTickFont}
            placeholder="La del tema"
            min={8}
          />
          <NumberField
            label="Letra de los valores en px (valueFontSize)"
            value={valueFont}
            onChange={setValueFont}
            placeholder="La del tema"
            min={8}
          />
          <Check
            label={
              <>
                Fila con la posición (<code>tooltipRows</code>)
              </>
            }
            checked={positionRow}
            onChange={setPositionRow}
          />
          <Check
            label="Última categoría parcial (partialFrom)"
            checked={partialLast}
            onChange={setPartialLast}
          />
          {partialLast && (
            <TextField
              label="Texto parcial (partialLabel)"
              value={partialLabel}
              onChange={setPartialLabel}
            />
          )}
          <Check label="Grilla" checked={showGrid} onChange={setShowGrid} />
          <Check label="Eje de valores" checked={showValueAxis} onChange={setShowValueAxis} />
          <Check
            label="Eje de categorías"
            checked={showCategoryAxis}
            onChange={setShowCategoryAxis}
          />
          <SelectField
            label="Giro de las etiquetas (labelRotation)"
            value={rotation}
            options={LABEL_ROTATIONS}
            onChange={setRotation}
            wide
          />
          <Check label="Tabla espejo" checked={showTable} onChange={setShowTable} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Sin datos" checked={empty} onChange={setEmpty} />
          <NumberField
            label="Meta (referenceLines)"
            value={goal}
            onChange={setGoal}
            placeholder="Sin meta"
          />
          <Check
            label="Banda ±10 % de la 1.ª serie (reference)"
            checked={band}
            onChange={setBand}
          />
          <Check
            label="Resaltar fuera (highlightOutside)"
            checked={highlightOutside}
            onChange={setHighlightOutside}
          />
          <NumberField
            label="Alerta tras N puntos (consecutiveAlert)"
            value={consecutiveAlert}
            onChange={setConsecutiveAlert}
            placeholder="Sin alerta"
            min={2}
            step={1}
          />
          <RangeField
            label="Alto"
            value={height}
            min={160}
            max={480}
            step={20}
            unit="px"
            onChange={setHeight}
          />
          <RangeField
            label="Radio de punto"
            value={pointRadius}
            min={0}
            max={8}
            unit="px"
            onChange={setPointRadius}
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
        <LineChart
          categories={categories}
          series={empty ? NO_DATA : chartSeries}
          curve={curve}
          area={area}
          includeZero={includeZero}
          showEndValues={showEndValues}
          scrollable={scrollable}
          scrollButtons
          endLabel={endLabel}
          showGrid={showGrid}
          showValueAxis={showValueAxis}
          showCategoryAxis={showCategoryAxis}
          labelRotation={labelRotation}
          showTable={showTable}
          showLegend={legendValue(legend)}
          legendPosition={legendPosition}
          legendAlign={legendAlign}
          legendMarker={legendMarker}
          tickFontSize={tickFont ?? undefined}
          valueFontSize={valueFont ?? undefined}
          height={height}
          pointRadius={pointRadius}
          loading={loading}
          label={label}
          locale={locale}
          valueFormat={resolveFormat(format)}
          referenceLines={referenceLines}
          partialFrom={partialFrom}
          partialLabel={partialLabel}
          reference={reference}
          highlightOutside={highlightOutside}
          consecutiveAlert={consecutiveAlert}
          tooltipRows={positionRow ? POSITION_ROW : undefined}
          onPointClick={onPointClick}
          onOutsideChange={onOutsideChange}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Edita los números del panel y el gráfico se actualiza al instante. Clic en un punto para
          ver <code>onPointClick</code>.
        </>
      }
    />
  );
}
