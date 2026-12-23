import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import {
  type LegendAlign,
  type LegendMarker,
  type LegendPosition,
  bandTooltipRow,
  categoryTooltip,
  computeLineLayout,
  createValueFormatter,
  isEmptyData,
  isLegendVisible,
  partialCategories,
  partialLegendItem,
  forecastLegendItem,
  hasForecast,
  partialTooltipRow,
  resolvePartialFrom,
  resolveSeries,
  toLegendItems,
  toggleHidden,
  type ChartPointEvent,
  type ChartSeries,
  type CurveType,
  type LabelRotation,
  type EndLabelMode,
  type LinePoint,
  type ReferenceBand,
  type ReferenceLine,
  type TooltipState,
  type ValueFormat,
  type TooltipTheme,
  forecastRowName,
  ANNOTATION_ROOM,
  edgeTooltipPlacement,
  layoutAnnotations,
  type AnnotationFlag,
  type ChartAnnotation,
  type TooltipRowsFn,
  type LegendFormatFn,
  annotationNotes,
  forecastCellSuffix,
  nearestCategoryIndex,
  sharedCategoryTooltip,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { ChartTable } from './chart-table';
import { CategoryTick } from './category-tick';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { Legend } from './legend';
import { ReferenceLines } from './reference-lines';
import { AnnotationList, Annotations, annotationTooltip } from './annotations';
import { Tooltip } from './tooltip';
import { useContainerWidth } from './use-container-width';
import {
  ScrollChrome,
  plotScrollClass,
  usePrinting,
  useScrollAxis,
  type VisibleRange,
} from './scroll-axis';
import { fontStyle, useFontSizes } from './use-font-sizes';
import type { RenderEmpty, RenderTooltip, RenderLegendItem } from './templates';

export interface LineChartProps {
  /** Category labels along the x axis. */
  categories: readonly string[];
  /** One or more series, one value per category; `null` values break the line (gap). */
  series: readonly ChartSeries[];
  /** `smooth` = monotone cubic (never overshoots the data); `linear` = straight segments. */
  curve?: CurveType;
  /** Soft fill between each line and the baseline. */
  area?: boolean;
  /** Force the value axis to include zero; `false` zooms into the data range. */
  includeZero?: boolean;
  /** Chart height in px. Width always follows the container. */
  height?: number;
  /** Legend above or under the plot, or none (`none` = `showLegend={false}`). */
  legendPosition?: LegendPosition;
  /** How the legend items line up. Default `center`. */
  legendAlign?: LegendAlign;
  /** Shape of the series swatches. Default `square`. */
  legendMarker?: LegendMarker;
  /** Font size of the axis labels in this chart, px (sets `--kc-tick-font-size`). */
  tickFontSize?: number;
  /** Font size of the value labels in this chart, px (sets `--kc-value-font-size`). */
  valueFontSize?: number;
  /** `'auto'` shows the legend only with 2+ series. Clicking an item toggles the series. */
  showLegend?: boolean | 'auto';
  showGrid?: boolean;
  /** `false` hides the value ticks and their margin (the mockup look). */
  showValueAxis?: boolean;
  showCategoryAxis?: boolean;
  /** Print the last value of each series next to its last point. */
  showEndValues?: boolean;
  /** What the end labels say: `value` (default), `name` or `both` (`Name · 963`). */
  endLabel?: EndLabelMode;
  /**
   * First partial category (e.g. today, still open): the stretch that reaches it is dashed, its
   * points hollow, the legend adds «Parcial» and the tooltip and table say so. `null` = none.
   */
  partialFrom?: number | null;
  /** Text of the partial categories (legend, tooltip, table). Default `Parcial`. */
  partialLabel?: string;
  /** `false` hides the «En curso» legend entry of `partialFrom` (paired charts, R6). */
  partialLegend?: boolean;
  /**
   * Category labels that do not fit (R2): `'auto'` (default) rotates them; `0` never rotates
   * (two straight lines when possible, otherwise thinned out); `35` / `45` that angle.
   */
  labelRotation?: LabelRotation;
  /**
   * Side of the reference labels (R7): `end` (default, right edge) or `start`. A line's own
   * `labelAnchor` wins; with `showEndValues` a label at `end` that overlaps an end label moves
   * to `start` by itself.
   */
  referenceLabelAnchor?: 'start' | 'end';
  /** Radius of the points in px; points stay focusable even when tiny. */
  pointRadius?: number;
  /** Render the data as an accessible, printable table below the chart. */
  showTable?: boolean;
  /** Replace the chart by a skeleton with `aria-busy`. */
  loading?: boolean;
  /** Accessible name of the chart; also used as the table caption. */
  label?: string;
  /** Header of the category column in the table (defaults to the provider config). */
  categoryHeader?: string;
  /** Empty-state text (defaults to the provider config). */
  emptyText?: string;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  valueFormat?: ValueFormat;
  /** Format of the value-axis ticks only (default `valueFormat`), e.g. compact amounts. */
  axisFormat?: ValueFormat;
  /** Goals or limits drawn across the plot (dashed, labelled); the value axis includes them. */
  referenceLines?: readonly ReferenceLine[];
  /** Series that acts as «expected» and its tolerance: a translucent band around it. */
  reference?: ReferenceBand | null;
  /** Fill and enlarge the points of other series that fall outside the band. */
  highlightOutside?: boolean;
  /** N consecutive points outside the band are joined by an alert segment. */
  consecutiveAlert?: number | null;
  /** Category indexes where some series is outside the band, whenever they change. */
  onOutsideChange?: (indexes: number[]) => void;
  /** Called on click, Enter or Space over a point. */
  onPointClick?: (event: ChartPointEvent) => void;
  /**
   * Scrollable category axis (C20): when the categories do not fit with `minBandPx` each, the
   * drawing grows and scrolls sideways while the value axis stays fixed.
   */
  scrollable?: boolean;
  /** Minimum band per category, px (default 40: `DD/MM` upright). */
  minBandPx?: number;
  /** Where the scroller starts (default `end`). Re-applied when the data changes. */
  scrollStart?: 'start' | 'end';
  /** Shows ‹ › buttons over the edges that move one viewport. */
  scrollButtons?: boolean;
  /** First and last category in view, whenever they change. */
  onVisibleRangeChange?: (range: VisibleRange) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-line-chart`). */
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  tooltipTheme?: TooltipTheme;
  /** One tooltip for the whole category: moving over the plot opens it with every series (C14.9). */
  tooltipShared?: boolean;
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  tooltipRows?: TooltipRowsFn;
  /** Consumer text of each legend item (`(item, index) => string`). */
  legendFormat?: LegendFormatFn;
  /** Notes on categories (by label or index): a thin line and a numbered flag above the plot (C3). */
  annotations?: readonly ChartAnnotation[];
  /** List the notes under the chart (`① 9 dic · …`), for print. */
  showAnnotationList?: boolean;
  /** Called on click, Enter or Space over a flag with its first note and the category index. */
  onAnnotationClick?: (event: { item: ChartAnnotation; index: number }) => void;
  /** Replaces the empty placeholder text (the box and role stay). */
  renderEmpty?: RenderEmpty;
  /** The body of the tooltip (box, position and `aria-hidden` stay). */
  renderTooltip?: RenderTooltip;
  /** The content of each legend button (swatch and toggle stay). */
  renderLegendItem?: RenderLegendItem;
  className?: string;
  style?: CSSProperties;
}

/** `kc-point` plus `--outside` (highlighted) and `--partial` (hollow). */
function pointClass(point: LinePoint, highlightOutside: boolean): string {
  let className = 'kc-point';
  if (highlightOutside && point.outside) className += ' kc-point--outside';
  if (point.partial) className += ' kc-point--partial';
  if (point.forecast) className += ' kc-point--forecast';
  return className;
}

/**
 * Line chart: one or more series over shared categories, straight or monotone-smooth, with an
 * optional area, end values and the same legend/tooltip/table as the bar chart. All geometry
 * comes from `computeLineLayout` in `kai-charts-core`; same DOM as the Angular `kc-line-chart`.
 *
 * ```tsx
 * <LineChart categories={months} series={series} area showEndValues label="Jornadas" />
 * ```
 */
const NO_REFERENCES: readonly ReferenceLine[] = [];

const NO_ANNOTATIONS: readonly ChartAnnotation[] = [];

export function LineChart({
  categories,
  series,
  curve = 'smooth',
  area = false,
  includeZero = true,
  height = 280,
  showLegend = 'auto',
  legendPosition: legendPositionProp,
  legendAlign: legendAlignProp,
  legendMarker: legendMarkerProp,
  tickFontSize,
  valueFontSize,
  showGrid: showGridProp,
  showValueAxis: showValueAxisProp,
  showCategoryAxis = true,
  showEndValues = false,
  endLabel = 'value',
  partialFrom = null,
  partialLabel: partialLabelProp,
  pointRadius = 3,
  showTable = false,
  loading = false,
  label = '',
  categoryHeader,
  emptyText,
  locale,
  valueFormat,
  axisFormat,
  referenceLines = NO_REFERENCES,
  reference = null,
  highlightOutside = false,
  consecutiveAlert = null,
  onOutsideChange,
  onPointClick,
  scrollable = false,
  minBandPx = 40,
  scrollStart = 'end',
  scrollButtons = false,
  onVisibleRangeChange,
  partialLegend = true,
  labelRotation,
  referenceLabelAnchor,
  tooltipTheme: tooltipThemeProp,
  tooltipShared = false,
  tooltipRows,
  legendFormat,
  annotations = NO_ANNOTATIONS,
  showAnnotationList = false,
  onAnnotationClick,
  renderEmpty,
  renderTooltip,
  renderLegendItem,
  className,
  style: styleProp,
}: LineChartProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  // Theme defaults (`provideKaiCharts({ theme })`); the prop wins.
  const legendPosition = legendPositionProp ?? config.theme.legendPosition ?? 'bottom';
  const legendAlign = legendAlignProp ?? config.theme.legendAlign ?? 'center';
  const legendMarker = legendMarkerProp ?? config.theme.legendMarker ?? 'square';
  const showGrid = showGridProp ?? config.theme.showGrid ?? true;
  const showValueAxis = showValueAxisProp ?? config.theme.showValueAxis ?? true;
  const partialLabel = partialLabelProp ?? config.texts.partialLabel;
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  /** Sizes as drawn (theme tokens included), measured after each render. */
  const fonts = useFontSizes(rootRef);
  const tickFont = tickFontSize ?? fonts.tick;
  const valueFont = Math.max(valueFontSize ?? fonts.value, tickFont);
  /** Unique id of the hatch of the partial band (R6; `useId` has colons: drop them for `url()`). */
  const patternId = `kc-partial-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const [hiddenSeries, setHiddenSeries] = useState<ReadonlySet<string>>(() => new Set());
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const axisFormatter = useMemo(
    () => (axisFormat === undefined ? undefined : createValueFormatter(resolvedLocale, axisFormat)),
    [resolvedLocale, axisFormat],
  );
  const visibleSeries = useMemo(() => resolveSeries(series, hiddenSeries), [series, hiddenSeries]);
  const hasPartial = resolvePartialFrom(partialFrom, categories.length) !== null;
  const legendItems = useMemo(
    () => [
      ...toLegendItems(series, hiddenSeries),
      ...(hasPartial && partialLegend ? [partialLegendItem(partialLabel, 'dashed-hollow')] : []),
      ...(hasForecast(series, categories.length)
        ? [forecastLegendItem(config.texts.projectionLabel)]
        : []),
    ],
    [
      series,
      hiddenSeries,
      hasPartial,
      partialLegend,
      partialLabel,
      categories.length,
      config.texts,
    ],
  );
  /** Mirror table categories: partial ones carry their label. */
  const tableCategories = useMemo(
    () => partialCategories(categories, partialFrom, partialLabel),
    [categories, partialFrom, partialLabel],
  );
  const printing = usePrinting();
  const layout = useMemo(
    () =>
      computeLineLayout({
        width,
        height,
        categories,
        series: visibleSeries,
        format: formatter,
        axisFormat: axisFormatter,
        curve,
        area,
        includeZero,
        showValueAxis,
        showCategoryAxis,
        showEndValues,
        endLabel,
        pointRadius,
        referenceLines,
        reference,
        consecutiveAlert,
        partialFrom,
        partialLabel,
        annotationRoom: annotations.length ? ANNOTATION_ROOM : 0,
        minBandPx: scrollable && !printing ? minBandPx : undefined,
        forecastLabel: config.texts.projectedLabel,
        fontSize: tickFont,
        valueFontSize: valueFont,
        valueLineHeight: fonts.valueLine,
        labelRotation,
        referenceLabelAnchor,
      }),
    [
      width,
      height,
      categories,
      visibleSeries,
      formatter,
      axisFormatter,
      curve,
      area,
      includeZero,
      showValueAxis,
      showCategoryAxis,
      showEndValues,
      endLabel,
      pointRadius,
      referenceLines,
      reference,
      consecutiveAlert,
      partialFrom,
      partialLabel,
      annotations.length,
      tickFont,
      valueFont,
      fonts.valueLine,
      scrollable,
      minBandPx,
      printing,
      labelRotation,
      referenceLabelAnchor,
    ],
  );
  const scroll = layout.scroll;
  const scrollAxis = useScrollAxis({
    scroll,
    centers: layout.categoryCenters,
    dataKey: categories,
    start: scrollStart,
    onRange: onVisibleRangeChange,
    itemPart: 'point',
  });
  const bandWidth = layout.categoryCenters.length
    ? layout.plot.w / layout.categoryCenters.length
    : 0;
  /** Tooltip coordinates for the plot box when the drawing is scrolled (C20). */
  const shiftTooltip = (state: TooltipState | null, anchorX?: number): TooltipState | null => {
    if (!state || !scroll) return state;
    const x = (anchorX ?? state.x) - scrollAxis.scrollLeft;
    const placement = edgeTooltipPlacement(
      x - scroll.axisWidth,
      scroll.viewportWidth - scroll.axisWidth,
    );
    return { ...state, x, placement };
  };

  /** Puts the SVG inside the scroller when the layout scrolls; otherwise the DOM is the usual one. */
  const wrapScroll = (svg: ReactNode) =>
    scroll ? (
      <div
        ref={scrollAxis.scrollerRef}
        data-kc-part="scroll"
        className={scrollAxis.dragging ? 'kc-scroll kc-scroll--dragging' : 'kc-scroll'}
        onScroll={scrollAxis.onScroll}
        onPointerDown={scrollAxis.onPointerDown}
        onPointerMove={scrollAxis.onPointerMove}
        onPointerUp={scrollAxis.onPointerUp}
        onPointerCancel={scrollAxis.onPointerUp}
      >
        {svg}
      </div>
    ) : (
      svg
    );
  /** Mirror table: the series and one column per reference line. */
  const tableSeries = useMemo<ChartSeries[]>(
    () => [
      ...series,
      ...referenceLines.map((r) => ({ name: r.label, data: categories.map(() => r.value) })),
    ],
    [series, referenceLines, categories],
  );
  // `onOutsideChange` fires when the set of categories outside the band changes.
  const outsideKey = reference ? layout.outsideIndexes.join(',') : '';
  const outsideRef = useRef<string | null>(null);
  const onOutsideRef = useRef(onOutsideChange);
  onOutsideRef.current = onOutsideChange;
  useEffect(() => {
    if (outsideRef.current === outsideKey) return;
    outsideRef.current = outsideKey;
    onOutsideRef.current?.(outsideKey ? outsideKey.split(',').map(Number) : []);
  }, [outsideKey]);

  const hideTooltip = useCallback(() => setTooltip(null), []);
  const annotationFlags = useMemo(
    () =>
      annotations.length
        ? layoutAnnotations(annotations, categories, {
            centers: layout.categoryCenters,
            plot: layout.plot,
          }).flags
        : [],
    [annotations, categories, layout],
  );
  const showAnnotation = (flag: AnnotationFlag) => setTooltip(annotationTooltip(flag));
  const activateAnnotation = (flag: AnnotationFlag) =>
    onAnnotationClick?.({ item: flag.items[0], index: flag.firstIndex });
  /** `tooltipShared`: the category under the pointer, every series, anchored at its top point. */
  const onPlotMove = (event: ReactMouseEvent<SVGSVGElement>) => {
    if (!tooltipShared) return;
    const l = layout;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const px = ((event.clientX - rect.left) * l.width) / rect.width;
    const i = nearestCategoryIndex(l.categoryCenters, px);
    if (i === null) return;
    const ys = l.series.flatMap((s) =>
      s.points.filter((p) => p.categoryIndex === i).map((p) => p.y),
    );
    const y = ys.length ? Math.min(...ys) : l.plot.y;
    setTooltip(
      shiftTooltip(
        sharedCategoryTooltip(
          visibleSeries,
          i,
          categories[i] ?? '',
          l.categoryCenters[i],
          y,
          formatter,
          l.width,
        ),
      ),
    );
  };
  const showTooltip = (point: LinePoint) => {
    const tip = categoryTooltip(
      visibleSeries,
      point.categoryIndex,
      point.seriesIndex,
      point.category,
      point.x,
      point.y,
      formatter,
      layout.width,
    );
    const band = bandTooltipRow(
      layout.band?.ranges[point.categoryIndex],
      formatter,
      config.texts.bandLabel,
    );
    const extra = [
      ...(band ? [band] : []),
      ...(point.partial
        ? [partialTooltipRow(layout.partialLabel, config.texts.partialRowName)]
        : []),
    ];
    // A projected point says so in its own row: `Proyectado = 2.690` (several series: `Nombre · Proyectado`).
    const rows = point.forecast
      ? tip.rows.map((row) =>
          row.active
            ? {
                ...row,
                name: forecastRowName(row.name, config.texts.projectedLabel, series.length),
              }
            : row,
        )
      : tip.rows;
    setTooltip(
      shiftTooltip(
        extra.length || point.forecast ? { ...tip, rows: [...rows, ...extra] } : tip,
        point.x,
      ),
    );
  };
  const toggleSeries = (index: number) => {
    const name = series[index]?.name;
    if (name !== undefined) setHiddenSeries((hidden) => toggleHidden(hidden, name));
  };
  const activate = (point: LinePoint, event?: KeyboardEvent<SVGCircleElement>) => {
    event?.preventDefault();
    if (scrollAxis.justDragged.current) return;
    onPointClick?.({
      seriesIndex: point.seriesIndex,
      categoryIndex: point.categoryIndex,
      series: point.series,
      category: point.category,
      value: point.value,
    });
  };
  const onPointKeyDown = (point: LinePoint, event: KeyboardEvent<SVGCircleElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(point, event);
  };

  const rootClass = className ? `kc-chart kc-line-chart ${className}` : 'kc-chart kc-line-chart';
  const legendShown =
    legendPosition !== 'none' &&
    isLegendVisible(
      showLegend,
      series.length + (hasPartial ? 1 : 0) + (hasForecast(series, categories.length) ? 1 : 0),
    );
  let content;
  if (loading) {
    content = <ChartState kind="loading" height={height} text={config.loadingText} />;
  } else if (isEmptyData(categories, series)) {
    content = (
      <ChartState
        kind="empty"
        renderEmpty={renderEmpty}
        height={height}
        text={emptyText ?? config.emptyText}
      />
    );
  } else {
    content = (
      <>
        {legendShown && legendPosition === 'top' && (
          <Legend
            format={legendFormat}
            render={renderLegendItem}
            items={legendItems}
            onToggle={toggleSeries}
            position="top"
            align={legendAlign}
            marker={legendMarker}
          />
        )}
        <div
          data-kc-part="plot"
          className={plotScrollClass(scroll, scrollAxis.moreStart, scrollAxis.moreEnd)}
          style={
            scroll
              ? ({ '--kc-scroll-axis-width': `${scroll.axisWidth}px` } as CSSProperties)
              : undefined
          }
          onKeyDown={scroll ? (e) => scrollAxis.onPlotKeyDown(e, bandWidth) : undefined}
        >
          {wrapScroll(
            <svg
              className="kc-svg"
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              height={layout.height}
              width={scroll ? layout.width : '100%'}
              style={scroll ? { width: layout.width } : undefined}
              role="group"
              aria-label={label || undefined}
              onMouseMove={onPlotMove}
              onMouseLeave={hideTooltip}
            >
              {layout.partialPattern && layout.partialBand && (
                <defs>
                  <pattern
                    id={patternId}
                    patternUnits="userSpaceOnUse"
                    width={layout.partialPattern.size}
                    height={layout.partialPattern.size}
                    patternTransform={`rotate(${layout.partialPattern.angle})`}
                  >
                    <rect
                      className="kc-partial-band__stripe"
                      fill="currentColor"
                      fillOpacity={0.08}
                      width={layout.partialPattern.stripe}
                      height={layout.partialPattern.size}
                    />
                  </pattern>
                </defs>
              )}
              {layout.partialBand && (
                <rect
                  className="kc-partial-band"
                  x={layout.partialBand.x}
                  y={layout.partialBand.y}
                  width={layout.partialBand.w}
                  height={layout.partialBand.h}
                  fill={`url(#${patternId})`}
                />
              )}
              {showGrid &&
                layout.gridLines.map((g) => (
                  <line
                    key={g.key}
                    data-kc-part="grid-line"
                    className="kc-grid"
                    x1={g.x1}
                    y1={g.y1}
                    x2={g.x2}
                    y2={g.y2}
                  />
                ))}
              {layout.valueTicks.map((t) => (
                <text
                  key={t.key}
                  data-kc-part="axis-label"
                  className="kc-tick"
                  x={t.x}
                  y={t.y}
                  textAnchor={t.anchor}
                >
                  {t.label}
                </text>
              ))}
              {layout.categoryTicks.map((t) => (
                <CategoryTick key={t.key} tick={t} />
              ))}
              <line
                data-kc-part="axis-line"
                className="kc-axis"
                x1={layout.axisLine.x1}
                y1={layout.axisLine.y1}
                x2={layout.axisLine.x2}
                y2={layout.axisLine.y2}
              />
              {layout.band?.d && (
                <path
                  data-kc-part="band"
                  className="kc-line__band"
                  d={layout.band.d}
                  style={{ fill: layout.band.color }}
                />
              )}
              {area &&
                layout.series.map(
                  (s) =>
                    (s.areaD || s.forecastAreaD) && [
                      s.areaD && (
                        <path
                          key={s.key}
                          data-kc-part="area"
                          className="kc-area"
                          d={s.areaD}
                          style={{ fill: s.color }}
                          data-series={s.seriesIndex}
                        />
                      ),
                      s.forecastAreaD && (
                        <path
                          key={`${s.key}-forecast`}
                          data-kc-part="area"
                          className="kc-area kc-area--forecast"
                          d={s.forecastAreaD}
                          style={{ fill: s.color }}
                          data-series={s.seriesIndex}
                        />
                      ),
                    ],
                )}
              {layout.series.map((s) => [
                <path
                  key={s.key}
                  data-kc-part="line"
                  className={
                    s.dash === 'dashed'
                      ? 'kc-line kc-line--dashed'
                      : s.dash === 'dotted'
                        ? 'kc-line kc-line--dotted'
                        : 'kc-line'
                  }
                  d={s.d}
                  style={{ stroke: s.color }}
                  data-series={s.seriesIndex}
                />,
                s.forecastD && (
                  <path
                    key={`${s.key}-forecast`}
                    data-kc-part="line"
                    className="kc-line kc-line--forecast"
                    d={s.forecastD}
                    style={{ stroke: s.color }}
                    data-series={s.seriesIndex}
                  />
                ),
                s.partialD && (
                  <path
                    key={`${s.key}-partial`}
                    data-kc-part="line"
                    className="kc-line kc-line--partial"
                    d={s.partialD}
                    style={{ stroke: s.color }}
                    data-series={s.seriesIndex}
                  />
                ),
              ])}
              {layout.alerts.map((a) => (
                <path key={a.key} className="kc-line__alert" d={a.d} data-series={a.seriesIndex} />
              ))}
              {layout.series.flatMap((s) =>
                s.points.map((point) => (
                  <circle
                    key={point.key}
                    data-kc-part="point"
                    className={pointClass(point, highlightOutside)}
                    cx={point.x}
                    cy={point.y}
                    r={highlightOutside && point.outside ? pointRadius + 1.5 : pointRadius}
                    style={
                      point.partial || point.forecast
                        ? { stroke: point.color }
                        : { fill: point.color }
                    }
                    data-series={point.seriesIndex}
                    data-category={point.categoryIndex}
                    role="img"
                    tabIndex={0}
                    aria-label={point.ariaLabel}
                    onMouseEnter={() => showTooltip(point)}
                    onFocus={() => showTooltip(point)}
                    onBlur={hideTooltip}
                    onClick={() => activate(point)}
                    onKeyDown={(event) => onPointKeyDown(point, event)}
                  />
                )),
              )}
              {layout.endGuides.map((g) => (
                <line
                  key={g.key}
                  data-kc-part="end-guide"
                  className="kc-line__end-guide"
                  x1={g.x1}
                  y1={g.y1}
                  x2={g.x2}
                  y2={g.y2}
                />
              ))}
              {layout.endLabels.map((v) => (
                <text
                  key={v.key}
                  data-kc-part="value-label"
                  className="kc-value"
                  x={v.x}
                  y={v.y}
                  textAnchor={v.anchor}
                >
                  {v.text}
                </text>
              ))}
              <ReferenceLines lines={layout.referenceLines} />
              <Annotations
                flags={annotationFlags}
                clickable={onAnnotationClick !== undefined}
                onEnter={showAnnotation}
                onLeave={hideTooltip}
                onFlagClick={activateAnnotation}
              />
            </svg>,
          )}
          {scroll && (
            <ScrollChrome
              scroll={scroll}
              height={layout.height}
              valueTicks={layout.valueTicks}
              buttons={scrollButtons}
              texts={config.texts}
              page={scrollAxis.page}
            />
          )}
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {showAnnotationList && <AnnotationList flags={annotationFlags} />}
        {legendShown && legendPosition === 'bottom' && (
          <Legend
            format={legendFormat}
            render={renderLegendItem}
            items={legendItems}
            onToggle={toggleSeries}
            align={legendAlign}
            marker={legendMarker}
          />
        )}
        {showTable && (
          <ChartTable
            categories={tableCategories}
            series={tableSeries}
            format={formatter}
            caption={label}
            categoryHeader={categoryHeader ?? config.categoryHeader}
            notes={annotationNotes(annotations, categories)}
            notesHeader={config.texts.noteHeader}
            cellSuffix={forecastCellSuffix(series, categories.length, config.texts.projectedLabel)}
          />
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClass} style={fontStyle(style, tickFontSize, valueFontSize)}>
      {content}
    </div>
  );
}
