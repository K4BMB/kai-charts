import {
  useCallback,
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
  partialCategories,
  partialLegendItem,
  resolvePartialFrom,
  barTooltip,
  computeBarLayout,
  createValueFormatter,
  isEmptyData,
  isLegendVisible,
  resolveSeries,
  toLegendItems,
  toMarkerLegendItems,
  toggleHidden,
  type BarFill,
  type BarGradient,
  type BarMarker,
  type BarShape,
  type ChartPointEvent,
  type ChartSeries,
  type LabelRotation,
  type Orientation,
  type ReferenceLine,
  type TooltipState,
  type ValueFormat,
  type TooltipTheme,
  edgeTooltipPlacement,
  ANNOTATION_ROOM,
  layoutAnnotations,
  type AnnotationFlag,
  type ChartAnnotation,
  type TooltipRowsFn,
  type LegendFormatFn,
  annotationNotes,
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

export interface BarChartProps {
  /** Category labels (x axis when vertical, y axis when horizontal). */
  categories: readonly string[];
  /** One or more series, each with one value per category. */
  series: readonly ChartSeries[];
  orientation?: Orientation;
  /** Stack the series instead of placing them side by side. */
  stacked?: boolean;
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
  /** Print the value at the end of each bar (the total when stacked). */
  showValues?: boolean;
  showGrid?: boolean;
  /** Render the data as an accessible, printable table below the chart. */
  showTable?: boolean;
  /** Radius of the far-end corners of each bar (away from the baseline); base and stack seams stay square. Stacked: only the outermost segment is rounded. */
  barRadius?: number;
  /** Share of each category band occupied by bars, 0.1–1 (default 0.7). Thin bars: 0.25. */
  barWidth?: number;
  /** Empty share of each category band, 0–0.9; overrides `barWidth`. */
  categoryGapRatio?: number;
  /** Fixed thickness of each bar (each stack), px; overrides the ratios. Capped to the band. */
  barThicknessPx?: number;
  /** Lower bound of the thickness when it comes from the ratio, px. */
  barMinThicknessPx?: number;
  /** Upper bound of the thickness when it comes from the ratio, px. */
  barMaxThicknessPx?: number;
  /** Space between the bars of one group (grouped bars), px. */
  barGapPx?: number;
  /** `gradient`: every bar from light to its full color (per series: `ChartSeries.fill`). */
  fill?: BarFill;
  /** Direction and opacities of the gradient (`along`, `0.35` → `1`). */
  gradient?: BarGradient;
  /** `false` hides the value ticks and shrinks their margin (grid lines stay). */
  showValueAxis?: boolean;
  /** `false` hides the category labels and shrinks their margin. */
  showCategoryAxis?: boolean;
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
  /** Color each bar by the sign of its value (`--kc-positive` / `--kc-negative`). */
  colorBySign?: boolean;
  /** Goals or limits drawn across the plot (dashed, labelled); the value axis includes them. */
  referenceLines?: readonly ReferenceLine[];
  /** Per-category marks on the bar scale (e.g. p90 over a median bar); listed in the legend. */
  markers?: readonly BarMarker[];
  /**
   * First partial category (e.g. today, still open): from it to the end the bars are hatched,
   * the legend adds «Parcial» and the tooltip and table say so. `null` (default) = none.
   */
  partialFrom?: number | null;
  /** Text of the partial categories (legend, tooltip, table). Default `Parcial`. */
  partialLabel?: string;
  /** Called on click, Enter or Space over a bar. */
  onBarClick?: (event: ChartPointEvent) => void;
  /**
   * Scrollable category axis (C20): when the categories do not fit with `minBandPx` each, the
   * drawing grows and scrolls sideways while the value axis stays fixed. Vertical charts only.
   */
  scrollable?: boolean;
  /** Minimum band per category, px (default 40: `DD/MM` upright). */
  minBandPx?: number;
  /**
   * Category labels that do not fit (R2): `'auto'` (default) rotates them; `0` never rotates
   * (two straight lines when possible, otherwise thinned out); `35` / `45` that angle.
   */
  labelRotation?: LabelRotation;
  /**
   * Horizontal bars (R1): width of the label column, px (`'auto'` = the 0.26 rule, at most 35 %
   * of the width).
   */
  categoryLabelWidth?: number | 'auto';
  /** Horizontal bars (R1): `2` splits long labels at a word when the band allows it, `1` never. */
  categoryLabelLines?: 1 | 2;
  /** Where the scroller starts (default `end`). Re-applied when the data changes. */
  scrollStart?: 'start' | 'end';
  /** Shows ‹ › buttons over the edges that move one viewport. */
  scrollButtons?: boolean;
  /** First and last category in view, whenever they change. */
  onVisibleRangeChange?: (range: VisibleRange) => void;
  /**
   * Category used as a filter (C18): its bars stay normal, the others fade (`kc-dim`,
   * `--kc-dim-opacity`). `null` = no filter. The component never changes it: it calls
   * `onSelectedIndexChange` with the next value (click on the selected category → `null`; Esc → `null`).
   */
  selectedIndex?: number | null;
  onSelectedIndexChange?: (index: number | null) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-bar-chart`). */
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

/**
 * Bar chart: vertical or horizontal, grouped or stacked. Pure SVG, responsive to its
 * container width, themed through `--kc-*` CSS tokens. All geometry comes from
 * `kai-charts-core`; this component only wires state to JSX.
 *
 * ```tsx
 * <BarChart categories={categories} series={series} label="Trámites por tipo" />
 * ```
 */
const NO_REFERENCES: readonly ReferenceLine[] = [];
const NO_MARKERS: readonly BarMarker[] = [];

const NO_ANNOTATIONS: readonly ChartAnnotation[] = [];

export function BarChart({
  categories,
  series,
  orientation = 'vertical',
  stacked = false,
  height = 280,
  showLegend = 'auto',
  legendPosition: legendPositionProp,
  legendAlign: legendAlignProp,
  legendMarker: legendMarkerProp,
  tickFontSize,
  valueFontSize,
  showValues = false,
  showGrid: showGridProp,
  showTable = false,
  barRadius: barRadiusProp,
  barWidth = 0.7,
  categoryGapRatio,
  barThicknessPx,
  barMinThicknessPx,
  barMaxThicknessPx,
  barGapPx,
  fill: fillProp,
  gradient,
  showValueAxis: showValueAxisProp,
  showCategoryAxis = true,
  loading = false,
  label = '',
  categoryHeader,
  emptyText,
  locale,
  valueFormat,
  axisFormat,
  colorBySign = false,
  referenceLines = NO_REFERENCES,
  markers = NO_MARKERS,
  partialFrom = null,
  partialLabel: partialLabelProp,
  onBarClick,
  scrollable = false,
  minBandPx = 40,
  labelRotation,
  categoryLabelWidth,
  categoryLabelLines,
  scrollStart = 'end',
  scrollButtons = false,
  onVisibleRangeChange,
  selectedIndex = null,
  onSelectedIndexChange,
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
}: BarChartProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  // Theme defaults (`provideKaiCharts({ theme })`); the prop wins.
  const legendPosition = legendPositionProp ?? config.theme.legendPosition ?? 'bottom';
  const legendAlign = legendAlignProp ?? config.theme.legendAlign ?? 'center';
  const legendMarker = legendMarkerProp ?? config.theme.legendMarker ?? 'square';
  const showGrid = showGridProp ?? config.theme.showGrid ?? true;
  const barRadius = barRadiusProp ?? config.theme.barRadius ?? 2;
  const fill = fillProp ?? config.theme.fill ?? 'solid';
  const showValueAxis = showValueAxisProp ?? config.theme.showValueAxis ?? true;
  const partialLabel = partialLabelProp ?? config.texts.partialLabel;
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  /** Sizes as drawn (theme tokens included), measured after each render. */
  const fonts = useFontSizes(rootRef);
  const tickFont = tickFontSize ?? fonts.tick;
  const valueFont = Math.max(valueFontSize ?? fonts.value, tickFont);
  /** Unique id of the hatch pattern of this chart (`useId` has colons: drop them for `url()`). */
  const patternId = `kc-partial-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  /** Prefix of the ids of this chart's gradients (`kc-grad-<id>-<key>`). */
  const gradientPrefix = patternId.replace('kc-partial-', 'kc-grad-');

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
      ...toMarkerLegendItems(markers, hiddenSeries),
      ...(hasPartial ? [partialLegendItem(partialLabel, 'hatch')] : []),
    ],
    [series, markers, hiddenSeries, hasPartial, partialLabel],
  );
  /** Mirror table categories: partial ones carry their label. */
  const tableCategories = useMemo(
    () => partialCategories(categories, partialFrom, partialLabel),
    [categories, partialFrom, partialLabel],
  );
  const visibleMarkers = useMemo(
    () => markers.filter((marker) => !hiddenSeries.has(marker.name)),
    [markers, hiddenSeries],
  );
  /** Mirror table: the series, one column per marker and one per reference line. */
  const tableSeries = useMemo<ChartSeries[]>(
    () => [
      ...series,
      ...markers.map((m) => ({ name: m.name, data: [...m.data] })),
      ...referenceLines.map((r) => ({ name: r.label, data: categories.map(() => r.value) })),
    ],
    [series, markers, referenceLines, categories],
  );
  const horizontal = orientation === 'horizontal';
  const printing = usePrinting();
  const layout = useMemo(
    () =>
      computeBarLayout({
        width,
        height,
        horizontal,
        stacked,
        showValues,
        barRadius,
        barWidth,
        categoryGapRatio,
        barThicknessPx,
        barMinThicknessPx,
        barMaxThicknessPx,
        barGapPx,
        fill,
        gradient,
        showValueAxis,
        showCategoryAxis,
        categories,
        series: visibleSeries,
        format: formatter,
        axisFormat: axisFormatter,
        colorBySign,
        referenceLines,
        markers: visibleMarkers,
        partialFrom,
        partialLabel,
        annotationRoom: annotations.length ? ANNOTATION_ROOM : 0,
        fontSize: tickFont,
        valueFontSize: valueFont,
        minBandPx: scrollable && !horizontal && !printing ? minBandPx : undefined,
        labelRotation,
        categoryLabelWidth,
        categoryLabelLines,
      }),
    [
      width,
      height,
      horizontal,
      stacked,
      showValues,
      barRadius,
      barWidth,
      categoryGapRatio,
      barThicknessPx,
      barMinThicknessPx,
      barMaxThicknessPx,
      barGapPx,
      fill,
      gradient,
      showValueAxis,
      showCategoryAxis,
      categories,
      visibleSeries,
      formatter,
      axisFormatter,
      colorBySign,
      referenceLines,
      visibleMarkers,
      partialFrom,
      partialLabel,
      annotations.length,
      tickFont,
      valueFont,
      scrollable,
      minBandPx,
      printing,
      labelRotation,
      categoryLabelWidth,
      categoryLabelLines,
    ],
  );
  const scroll = layout.scroll;
  const scrollAxis = useScrollAxis({
    scroll,
    centers: layout.categoryCenters,
    dataKey: categories,
    start: scrollStart,
    onRange: onVisibleRangeChange,
    itemPart: 'bar',
  });
  const bandWidth = layout.categoryCenters.length
    ? layout.plot.w / layout.categoryCenters.length
    : 0;
  /** Tooltip coordinates for the plot box when the drawing is scrolled (C20). */
  const shiftTooltip = (state: TooltipState | null, bar?: BarShape): TooltipState | null => {
    if (!state || !scroll) return state;
    const left = scrollAxis.scrollLeft;
    if (bar && !layout.horizontal) {
      const center = bar.x + bar.w / 2 - left;
      const placement = edgeTooltipPlacement(
        center - scroll.axisWidth,
        scroll.viewportWidth - scroll.axisWidth,
      );
      const x =
        placement === 'top' ? center : placement === 'left' ? bar.x - left : bar.x + bar.w - left;
      return { ...state, x, placement };
    }
    return { ...state, x: state.x - left };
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

  const hideTooltip = useCallback(() => setTooltip(null), []);
  const annotationFlags = useMemo(
    () =>
      annotations.length
        ? layoutAnnotations(annotations, categories, {
            centers: layout.categoryCenters,
            plot: layout.plot,
            horizontal: layout.horizontal,
          }).flags
        : [],
    [annotations, categories, layout],
  );
  const showAnnotation = (flag: AnnotationFlag) => setTooltip(annotationTooltip(flag));
  const activateAnnotation = (flag: AnnotationFlag) =>
    onAnnotationClick?.({ item: flag.items[0], index: flag.firstIndex });
  /** `tooltipShared`: the category under the pointer, every series, anchored at its tallest bar. */
  const onPlotMove = (event: ReactMouseEvent<SVGSVGElement>) => {
    if (!tooltipShared) return;
    const l = layout;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const k = l.width / rect.width;
    const px = (event.clientX - rect.left) * k;
    const py = (event.clientY - rect.top) * k;
    const i = nearestCategoryIndex(l.categoryCenters, l.horizontal ? py : px);
    if (i === null) return;
    const bars = l.bars.filter((b) => b.categoryIndex === i);
    const x = l.horizontal
      ? Math.max(l.plot.x, ...bars.map((b) => b.x + b.w))
      : l.categoryCenters[i];
    const y = l.horizontal
      ? l.categoryCenters[i]
      : Math.min(l.plot.y + l.plot.h, ...bars.map((b) => b.y));
    setTooltip(
      shiftTooltip(
        sharedCategoryTooltip(visibleSeries, i, categories[i] ?? '', x, y, formatter, l.width),
      ),
    );
  };
  const showTooltip = (bar: BarShape) =>
    setTooltip(
      shiftTooltip(
        barTooltip(layout, visibleSeries, bar, formatter, config.texts.partialRowName),
        bar,
      ),
    );
  const toggleSeries = (index: number) => {
    const names = [...series.map((s) => s.name), ...markers.map((m) => m.name)];
    const name = names[index];
    if (name !== undefined) setHiddenSeries((hidden) => toggleHidden(hidden, name));
  };
  const activate = (bar: BarShape, event?: KeyboardEvent<SVGPathElement>) => {
    event?.preventDefault();
    // A click that ends a drag of the scroller is not a click on the bar (C20).
    if (scrollAxis.justDragged.current) return;
    onBarClick?.({
      seriesIndex: bar.seriesIndex,
      categoryIndex: bar.categoryIndex,
      series: bar.series,
      category: bar.category,
      value: bar.value,
    });
    onSelectedIndexChange?.(selectedIndex === bar.categoryIndex ? null : bar.categoryIndex);
  };
  const isDim = (categoryIndex: number) =>
    selectedIndex !== null && selectedIndex !== undefined && selectedIndex !== categoryIndex;
  const onRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || selectedIndex === null || selectedIndex === undefined) return;
    event.preventDefault();
    onSelectedIndexChange?.(null);
  };
  const onBarKeyDown = (bar: BarShape, event: KeyboardEvent<SVGPathElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(bar, event);
  };

  const rootClass = className ? `kc-chart kc-bar-chart ${className}` : 'kc-chart kc-bar-chart';
  const legendShown =
    legendPosition !== 'none' &&
    isLegendVisible(showLegend, series.length + markers.length + (hasPartial ? 1 : 0));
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
              {(layout.partialPattern || layout.gradients.length > 0) && (
                <defs>
                  {layout.partialPattern && (
                    <pattern
                      id={patternId}
                      patternUnits="userSpaceOnUse"
                      width={layout.partialPattern.size}
                      height={layout.partialPattern.size}
                      patternTransform={`rotate(${layout.partialPattern.angle})`}
                    >
                      <rect
                        className="kc-partial-pattern__stripe"
                        width={layout.partialPattern.stripe}
                        height={layout.partialPattern.size}
                      />
                    </pattern>
                  )}
                  {layout.gradients.map((g) => (
                    <linearGradient
                      key={g.key}
                      className="kc-bar-gradient"
                      id={`${gradientPrefix}-${g.key}`}
                      x1={g.x1}
                      y1={g.y1}
                      x2={g.x2}
                      y2={g.y2}
                    >
                      <stop offset="0" style={{ stopColor: g.color }} stopOpacity={g.from} />
                      <stop offset="1" style={{ stopColor: g.color }} stopOpacity={g.to} />
                    </linearGradient>
                  ))}
                </defs>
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
              {layout.bars.map((bar) => [
                <path
                  key={bar.key}
                  data-kc-part="bar"
                  className={
                    (bar.partial ? 'kc-bar kc-bar--partial' : 'kc-bar') +
                    (isDim(bar.categoryIndex) ? ' kc-dim' : '')
                  }
                  d={bar.d}
                  style={barStyle(bar, gradientPrefix)}
                  data-series={bar.seriesIndex}
                  data-category={bar.categoryIndex}
                  role="img"
                  tabIndex={0}
                  aria-label={bar.ariaLabel}
                  onMouseEnter={() => showTooltip(bar)}
                  onFocus={() => showTooltip(bar)}
                  onBlur={hideTooltip}
                  onClick={() => activate(bar)}
                  onKeyDown={(event) => onBarKeyDown(bar, event)}
                />,
                bar.partial && (
                  <path
                    key={`${bar.key}-hatch`}
                    className="kc-bar__hatch"
                    d={bar.d}
                    fill={`url(#${patternId})`}
                  />
                ),
              ])}
              {layout.markers.map((m) =>
                m.shape === 'diamond' ? (
                  <path
                    key={m.key}
                    data-kc-part="marker"
                    className="kc-marker kc-marker--diamond"
                    d={m.d}
                    style={{ fill: m.color }}
                    data-marker={m.markerIndex}
                    data-category={m.categoryIndex}
                  />
                ) : (
                  <line
                    key={m.key}
                    data-kc-part="marker"
                    className="kc-marker kc-marker--tick"
                    x1={m.x1}
                    y1={m.y1}
                    x2={m.x2}
                    y2={m.y2}
                    style={{ stroke: m.color }}
                    data-marker={m.markerIndex}
                    data-category={m.categoryIndex}
                  />
                ),
              )}
              {layout.valueLabels.map((v) => (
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
          />
        )}
      </>
    );
  }

  return (
    <div
      ref={rootRef}
      className={rootClass}
      style={fontStyle(style, tickFontSize, valueFontSize)}
      onKeyDown={onRootKeyDown}
    >
      {content}
    </div>
  );
}

/** Fill (its gradient or its color) and, for partial bars, the thin border. */
function barStyle(bar: BarShape, gradientPrefix: string): CSSProperties {
  const fill = bar.gradient ? `url(#${gradientPrefix}-${bar.gradient})` : bar.color;
  return bar.partial ? { fill, stroke: bar.color } : { fill };
}
