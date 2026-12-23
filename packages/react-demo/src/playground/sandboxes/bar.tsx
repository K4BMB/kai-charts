import { useMemo, useState } from 'react';
import {
  BarChart,
  type BarMarker,
  type ChartPointEvent,
  type Orientation,
  type ReferenceLine,
  type LegendAlign,
  type LegendMarker,
  type LegendPosition,
} from 'kai-charts-react';
import { NINETY_DAYS, NO_DATA, PROCEDURES_BY_DAY } from '../../sample-data';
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
  resolveFormat,
  snippet,
  type FormatKey,
  type LegendMode,
  literal,
} from '../shared';

const ORIENTATIONS = [
  { value: 'vertical', label: 'Vertical' },
  { value: 'horizontal', label: 'Horizontal' },
] as const;
const LEGEND_MODES = [
  { value: 'auto', label: 'Automática' },
  { value: 'true', label: 'Siempre' },
  { value: 'false', label: 'Nunca' },
] as const;
/** `categoryLabelLines` (R1) of the horizontal bars. */
const LABEL_LINES = [
  { value: 'auto', label: 'Automático (regla de 0.26)' },
  { value: '1', label: 'Una línea, nunca partir' },
  { value: '2', label: 'Dos líneas cuando la banda lo permite' },
] as const;
type LabelLinesOption = (typeof LABEL_LINES)[number]['value'];

/** Bar chart sandbox: the original playground, now one of nine. */
/** Compact value axis (`1,2 mil`) while bars and tooltips keep the full format. */
const COMPACT: Intl.NumberFormatOptions = { notation: 'compact', maximumFractionDigits: 1 };

export function BarSandbox() {
  const matrix = useMatrixData(PROCEDURES_BY_DAY);

  const [orientation, setOrientation] = useState<Orientation>('vertical');
  const [stacked, setStacked] = useState(false);
  const [showValues, setShowValues] = useState(false);
  // C20: scrollable category axis.
  const [scrollable, setScrollable] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [legend, setLegend] = useState<LegendMode>('auto');
  const [height, setHeight] = useState(280);
  const [barRadius, setBarRadius] = useState(2);
  const [barWidth, setBarWidth] = useState(0.7);
  const [showValueAxis, setShowValueAxis] = useState(true);
  const [compactAxis, setCompactAxis] = useState(false);
  const [colorBySign, setColorBySign] = useState(false);
  const [goal, setGoal] = useState<number | null>(null);
  const [p90, setP90] = useState(false);
  /** Bars in px (`barThicknessPx`, `barGapPx`) and the gradient fill. */
  const [thicknessPx, setThicknessPx] = useState<number | null>(null);
  const [gapPx, setGapPx] = useState<number | null>(null);
  const [gradient, setGradient] = useState(false);
  /** Legend placement and marker, and font sizes per role (`legend*`, `tickFontSize`, `valueFontSize`). */
  const [legendPosition, setLegendPosition] = useState<LegendPosition>('bottom');
  const [legendAlign, setLegendAlign] = useState<LegendAlign>('center');
  const [legendMarker, setLegendMarker] = useState<LegendMarker>('square');
  const [tickFont, setTickFont] = useState<number | null>(null);
  const [valueFont, setValueFont] = useState<number | null>(null);
  /** Last category partial (`partialFrom`) and its text (`partialLabel`). */
  const [partialLast, setPartialLast] = useState(false);
  const [partialLabel, setPartialLabel] = useState('Parcial · corte 14:00');
  const [showCategoryAxis, setShowCategoryAxis] = useState(true);
  const [rotation, setRotation] = useState<LabelRotationOption>('auto');
  const [labelLines, setLabelLines] = useState<LabelLinesOption>('auto');
  const [labelWidth, setLabelWidth] = useState<number | null>(null);
  const [label, setLabel] = useState('Trámites por día de jornada');
  const [locale, setLocale] = useState('es-VE');
  const [format, setFormat] = useState<FormatKey>('number');
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const { categories, chartSeries } = matrix;
  const partialFrom = partialLast && categories.length ? categories.length - 1 : null;
  const referenceLines = useMemo<ReferenceLine[]>(
    () => (goal === null ? [] : [{ value: goal, label: 'Meta' }]),
    [goal],
  );
  /** p90 marks: 1.6 × the first series, rounded (a demo of `markers`). */
  const markers = useMemo<BarMarker[]>(() => {
    const first = chartSeries[0];
    if (!p90 || !first) return [];
    return [{ name: 'p90', data: first.data.map((v) => (v == null ? null : Math.round(v * 1.6))) }];
  }, [p90, chartSeries]);

  const labelRotation = labelRotationOf(rotation);
  const categoryLabelLines = labelLines === 'auto' ? undefined : (Number(labelLines) as 1 | 2);
  const horizontal = orientation === 'horizontal';
  const code = useMemo(() => {
    const props = ['categories={categories}', 'series={series}'];
    if (orientation === 'horizontal') props.push('orientation="horizontal"');
    if (stacked) props.push('stacked');
    if (showValues) props.push('showValues');
    if (scrollable) props.push('scrollable', 'scrollButtons');
    if (!showGrid) props.push('showGrid={false}');
    if (showTable) props.push('showTable');
    if (legend !== 'auto') props.push(`showLegend={${legend}}`);
    if (height !== 280) props.push(`height={${height}}`);
    if (barRadius !== 2) props.push(`barRadius={${barRadius}}`);
    if (barWidth !== 0.7) props.push(`barWidth={${barWidth}}`);
    if (!showValueAxis) props.push('showValueAxis={false}');
    if (compactAxis) props.push("axisFormat={{ notation: 'compact' }}");
    if (colorBySign) props.push('colorBySign');
    if (referenceLines.length) props.push(`referenceLines={${literal(referenceLines)}}`);
    if (markers.length) props.push(`markers={${literal(markers)}}`);
    if (thicknessPx !== null) props.push(`barThicknessPx={${thicknessPx}}`);
    if (gapPx !== null) props.push(`barGapPx={${gapPx}}`);
    if (gradient) props.push('fill="gradient"');
    if (legendPosition !== 'bottom') props.push(`legendPosition="${legendPosition}"`);
    if (legendAlign !== 'center') props.push(`legendAlign="${legendAlign}"`);
    if (legendMarker !== 'square') props.push(`legendMarker="${legendMarker}"`);
    if (tickFont !== null) props.push(`tickFontSize={${tickFont}}`);
    if (valueFont !== null) props.push(`valueFontSize={${valueFont}}`);
    if (partialFrom !== null) {
      props.push(`partialFrom={${partialFrom}}`);
      if (partialLabel !== 'Parcial') props.push(`partialLabel="${partialLabel}"`);
    }
    if (!showCategoryAxis) props.push('showCategoryAxis={false}');
    if (labelRotation !== undefined) props.push(`labelRotation={${labelRotation}}`);
    if (horizontal && categoryLabelLines !== undefined)
      props.push(`categoryLabelLines={${categoryLabelLines}}`);
    if (horizontal && labelWidth !== null) props.push(`categoryLabelWidth={${labelWidth}}`);
    if (label) props.push(`label="${label}"`);
    props.push(...formatProps(locale, format));
    if (loading) props.push('loading');
    props.push('onBarClick={onBarClick}');
    return snippet(
      [constLine('categories', categories), constLine('series', chartSeries)],
      jsx('BarChart', props),
    );
  }, [
    categories,
    chartSeries,
    orientation,
    stacked,
    showValues,
    scrollable,
    showGrid,
    showTable,
    legend,
    height,
    barRadius,
    barWidth,
    showValueAxis,
    compactAxis,
    colorBySign,
    referenceLines,
    markers,
    thicknessPx,
    gapPx,
    gradient,
    legendPosition,
    legendAlign,
    legendMarker,
    tickFont,
    valueFont,
    partialFrom,
    partialLabel,
    showCategoryAxis,
    labelRotation,
    horizontal,
    categoryLabelLines,
    labelWidth,
    label,
    locale,
    format,
    loading,
  ]);

  const onBarClick = (e: ChartPointEvent) =>
    setLastEvent({
      name: 'onBarClick',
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
          <SelectField
            label="Orientación"
            value={orientation}
            options={ORIENTATIONS}
            onChange={setOrientation}
          />
          <SelectField label="Leyenda" value={legend} options={LEGEND_MODES} onChange={setLegend} />
          <Check label="Apilado" checked={stacked} onChange={setStacked} />
          <Check label="Valores" checked={showValues} onChange={setShowValues} />
          <Check label="Desplazable (C20)" checked={scrollable} onChange={setScrollable} />
          {scrollable && (
            <button type="button" className="chip" onClick={() => matrix.load(NINETY_DAYS)}>
              Cargar 90 días
            </button>
          )}
          <SelectField
            label="Giro de las etiquetas (labelRotation)"
            value={rotation}
            options={LABEL_ROTATIONS}
            onChange={setRotation}
            wide
          />
          {horizontal && (
            <>
              <SelectField
                label="Líneas de la etiqueta (categoryLabelLines)"
                value={labelLines}
                options={LABEL_LINES}
                onChange={setLabelLines}
                wide
              />
              <NumberField
                label="Ancho de la columna (categoryLabelWidth)"
                value={labelWidth}
                onChange={setLabelWidth}
                placeholder="auto"
              />
            </>
          )}
          <Check label="Grilla" checked={showGrid} onChange={setShowGrid} />
          <Check label="Eje de valores" checked={showValueAxis} onChange={setShowValueAxis} />
          <Check
            label="Eje compacto (axisFormat)"
            checked={compactAxis}
            onChange={setCompactAxis}
          />
          <Check label="Color por signo" checked={colorBySign} onChange={setColorBySign} />
          <NumberField
            label="Meta (referenceLines)"
            value={goal}
            onChange={setGoal}
            placeholder="Sin meta"
          />
          <Check label="Marca p90 (markers)" checked={p90} onChange={setP90} />
          <NumberField
            label="Grosor fijo en px (barThicknessPx)"
            value={thicknessPx}
            onChange={setThicknessPx}
            placeholder="Proporcional"
            min={1}
          />
          <NumberField
            label="Separación entre barras en px (barGapPx)"
            value={gapPx}
            onChange={setGapPx}
            placeholder="Automática"
            min={0}
          />
          <Check label="Degradado (fill)" checked={gradient} onChange={setGradient} />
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
          <Check
            label="Eje de categorías"
            checked={showCategoryAxis}
            onChange={setShowCategoryAxis}
          />
          <Check label="Tabla espejo" checked={showTable} onChange={setShowTable} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Sin datos" checked={empty} onChange={setEmpty} />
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
            label="Radio de barra"
            value={barRadius}
            min={0}
            max={12}
            unit="px"
            onChange={setBarRadius}
          />
          <RangeField
            label="Ancho de barra"
            value={barWidth}
            min={0.1}
            max={1}
            step={0.05}
            onChange={setBarWidth}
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
        <BarChart
          categories={categories}
          series={empty ? NO_DATA : chartSeries}
          orientation={orientation}
          stacked={stacked}
          showValues={showValues}
          scrollable={scrollable}
          scrollButtons
          showGrid={showGrid}
          showTable={showTable}
          showLegend={legendValue(legend)}
          legendPosition={legendPosition}
          legendAlign={legendAlign}
          legendMarker={legendMarker}
          tickFontSize={tickFont ?? undefined}
          valueFontSize={valueFont ?? undefined}
          height={height}
          barRadius={barRadius}
          barWidth={barWidth}
          showValueAxis={showValueAxis}
          colorBySign={colorBySign}
          referenceLines={referenceLines}
          markers={markers}
          barThicknessPx={thicknessPx ?? undefined}
          barGapPx={gapPx ?? undefined}
          fill={gradient ? 'gradient' : 'solid'}
          partialFrom={partialFrom}
          partialLabel={partialLabel}
          axisFormat={compactAxis ? COMPACT : undefined}
          showCategoryAxis={showCategoryAxis}
          labelRotation={labelRotation}
          categoryLabelLines={horizontal ? categoryLabelLines : undefined}
          categoryLabelWidth={horizontal && labelWidth !== null ? labelWidth : undefined}
          loading={loading}
          label={label}
          locale={locale}
          valueFormat={resolveFormat(format)}
          onBarClick={onBarClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Edita los números del panel y el gráfico se actualiza al instante. Clic en una barra para
          ver <code>onBarClick</code>.
        </>
      }
    />
  );
}
