import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type TouchEvent,
} from 'react';
import {
  computeScatterLayout,
  createValueFormatter,
  isLegendVisible,
  markerPath,
  nearestScatterPoint,
  scatterTooltip,
  seriesColor,
  toggleHidden,
  type LegendItem,
  type LegendPosition,
  type ReferenceLine,
  type ScatterHit,
  type ScatterPoint,
  type ScatterPointShape,
  type ScatterScale,
  type ScatterSeries,
  type ScatterShape,
  type ScatterXType,
  type TooltipState,
  type TooltipTheme,
  type ValueFormat,
  type TooltipRowsFn,
  type LegendFormatFn,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { ChartTable } from './chart-table';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { Legend } from './legend';
import { Tooltip } from './tooltip';
import { useContainerWidth } from './use-container-width';
import { useFontSizes } from './use-font-sizes';
import type { RenderEmpty, RenderTooltip, RenderLegendItem } from './templates';

/** Payload of `onPointClick`: the series, the original point and its index in the series. */
export interface ScatterPointEvent {
  series: ScatterSeries;
  point: ScatterPoint;
  index: number;
}

/** Radius of the markers in the shape legend row (§5). */
const SHAPE_LEGEND_R = 5;

export interface ScatterChartProps {
  /** One cloud per series: `{ name, color?, shape?, points: { x, y, size?, id?, label? }[] }`. */
  series: readonly ScatterSeries[];
  height?: number;
  /** `number` (default) or `date` (ISO strings on x). */
  xType?: ScatterXType;
  xScale?: ScatterScale;
  yScale?: ScatterScale;
  xTicks?: readonly number[];
  yTicks?: readonly number[];
  xDomain?: readonly [number, number];
  yDomain?: readonly [number, number];
  /**
   * Linear domains (R9): `true` forces zero into both axes; `false` fits the data range with
   * nice ticks (one tick step of padding at each end); omitted = the nice range of the data.
   * `xDomain` / `yDomain` still win; log axes ignore it.
   */
  includeZero?: boolean;
  xFormat?: ValueFormat;
  yFormat?: ValueFormat;
  /** Format of `size` in the tooltip (default: `yFormat`). */
  sizeFormat?: ValueFormat;
  /** Minimum and maximum radius in px (default `[3, 12]`). */
  sizeRangePx?: readonly [number, number];
  /** A dashed horizontal line with `Mediana <serie> = <valor>` per series. */
  showMedian?: boolean;
  referenceLines?: readonly ReferenceLine[];
  showLegend?: boolean | 'auto';
  legendPosition?: LegendPosition;
  /** Smallest and largest marker with their values, under the chart. */
  showSizeLegend?: boolean;
  /**
   * Shape per `point.shapeKey` (§5): colour = series, shape = key (`{ regular: 'circle',
   * retirado: 'triangle' }`). Points without a key keep the series shape. Adds a shape legend row.
   */
  shapeBy?: Record<string, ScatterShape> | null;
  /** Mirror table: one row per point (excluded points included). */
  showTable?: boolean;
  label?: string;
  loading?: boolean;
  emptyText?: string;
  locale?: string;
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  tooltipTheme?: TooltipTheme;
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  tooltipRows?: TooltipRowsFn;
  /** Consumer text of each legend item (`(item, index) => string`). */
  legendFormat?: LegendFormatFn;
  xHeader?: string;
  valueHeader?: string;
  sizeHeader?: string;
  /** Click, Enter/Space (keyboard) or a second tap on a point. */
  onPointClick?: (event: ScatterPointEvent) => void;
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
 * Scatter chart: one cloud per series with a shape per series, numeric or date x, linear or
 * logarithmic axes, area-proportional sizes, medians and reference lines. Same DOM as the Angular
 * `kc-scatter-chart`; geometry from `computeScatterLayout` of `kai-charts-core`.
 */
export function ScatterChart({
  series,
  height = 300,
  xType = 'number',
  xScale = 'linear',
  yScale = 'linear',
  xTicks,
  yTicks,
  xDomain,
  yDomain,
  includeZero,
  xFormat,
  yFormat,
  sizeFormat,
  sizeRangePx,
  showMedian = false,
  referenceLines,
  showLegend = true,
  legendPosition = 'bottom',
  showSizeLegend = false,
  shapeBy = null,
  showTable = false,
  label = '',
  loading = false,
  emptyText,
  locale,
  tooltipTheme: tooltipThemeProp,
  tooltipRows,
  legendFormat,
  xHeader,
  valueHeader,
  sizeHeader,
  onPointClick,
  renderEmpty,
  renderTooltip,
  renderLegendItem,
  className,
  style: styleProp,
}: ScatterChartProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  const fonts = useFontSizes(rootRef);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [hiddenSeries, setHiddenSeries] = useState<ReadonlySet<string>>(() => new Set());
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const lastTap = useRef<string | null>(null);

  const resolvedLocale = locale ?? config.locale;
  const xFormatter = useMemo(
    () => createValueFormatter(resolvedLocale, xFormat),
    [resolvedLocale, xFormat],
  );
  const yFormatter = useMemo(
    () => createValueFormatter(resolvedLocale, yFormat),
    [resolvedLocale, yFormat],
  );
  const sizeFormatter = useMemo(
    () => (sizeFormat ? createValueFormatter(resolvedLocale, sizeFormat) : undefined),
    [resolvedLocale, sizeFormat],
  );
  const texts = useMemo(
    () => ({
      xHeader: xHeader ?? config.texts.xHeader,
      valueHeader: valueHeader ?? config.texts.valueHeader,
      sizeHeader: sizeHeader ?? config.texts.sizeHeader,
      more: config.texts.moreNearby,
    }),
    [xHeader, valueHeader, sizeHeader, config.texts],
  );

  const layout = useMemo(
    () =>
      computeScatterLayout({
        width,
        height,
        series,
        hiddenNames: hiddenSeries,
        xType,
        xScale,
        yScale,
        xTicks,
        yTicks,
        xDomain,
        yDomain,
        includeZero,
        xFormat: xFormatter,
        yFormat: yFormatter,
        sizeFormat: sizeFormatter,
        sizeRangePx,
        showMedian,
        referenceLines,
        shapeBy,
        fontSize: fonts.tick,
        medianLabel: config.texts.medianLabel,
        excludedNote: config.texts.excludedLogNote,
      }),
    [
      width,
      height,
      series,
      hiddenSeries,
      xType,
      xScale,
      yScale,
      xTicks,
      yTicks,
      xDomain,
      yDomain,
      includeZero,
      xFormatter,
      yFormatter,
      sizeFormatter,
      sizeRangePx,
      showMedian,
      referenceLines,
      shapeBy,
      fonts.tick,
      config.texts,
    ],
  );

  const legendItems = useMemo<LegendItem[]>(
    () =>
      series.map((s, i) => ({
        name: s.name,
        color: seriesColor(i, s.color),
        hidden: hiddenSeries.has(s.name),
        shape: layout.series[i]?.shape === 'circle' ? undefined : 'diamond',
      })),
    [series, hiddenSeries, layout.series],
  );
  const legendShown = legendPosition !== 'none' && isLegendVisible(showLegend, series.length);

  const table = useMemo(() => {
    const categories: string[] = [];
    const ys: number[] = [];
    const sizes: (number | null)[] = [];
    series.forEach((s) =>
      s.points.forEach((p) => {
        categories.push(
          `${s.name} · ${p.label ?? (xType === 'date' ? String(p.x) : xFormatter(Number(p.x)))}`,
        );
        ys.push(p.y);
        sizes.push(p.size ?? null);
      }),
    );
    const hasSizes = sizes.some((v) => v !== null);
    return {
      categories,
      series: [
        { name: texts.valueHeader, data: ys },
        ...(hasSizes ? [{ name: texts.sizeHeader, data: sizes }] : []),
      ],
    };
  }, [series, xType, xFormatter, texts]);

  const emit = useCallback(
    (shape: ScatterPointShape) => {
      const s = series[shape.seriesIndex];
      if (s) onPointClick?.({ series: s, point: shape.point, index: shape.pointIndex });
    },
    [series, onPointClick],
  );
  const hitAt = (event: {
    clientX: number;
    clientY: number;
    target?: EventTarget | null;
  }): ScatterHit | null => {
    const target = event.target as Element | null | undefined;
    const svg = target?.closest ? target.closest('svg') : null;
    const rect = svg?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    const k = width / rect.width;
    return nearestScatterPoint(
      layout,
      (event.clientX - rect.left) * k,
      (event.clientY - rect.top) * k,
    );
  };
  const onMove = (event: MouseEvent<SVGSVGElement>) => {
    const hit = hitAt(event);
    setTooltip(hit ? scatterTooltip(layout, hit, texts) : null);
  };
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const hit = hitAt(event);
    if (hit) emit(hit.point);
  };
  const onTouch = (event: TouchEvent<SVGSVGElement>) => {
    const touch = event.changedTouches[0];
    if (!touch) return;
    const hit = hitAt({ clientX: touch.clientX, clientY: touch.clientY, target: event.target });
    if (!hit) {
      lastTap.current = null;
      setTooltip(null);
      return;
    }
    event.preventDefault();
    setTooltip(scatterTooltip(layout, hit, texts));
    setActiveKey(hit.point.key);
    if (lastTap.current === hit.point.key) {
      emit(hit.point);
      lastTap.current = null;
    } else {
      lastTap.current = hit.point.key;
    }
  };
  const moveTo = (point: ScatterPointShape | null) => {
    setActiveKey(point?.key ?? null);
    setTooltip(point ? scatterTooltip(layout, { point, others: 0 }, texts) : null);
  };
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    const points = layout.points;
    if (points.length === 0) return;
    const current = points.find((p) => p.key === activeKey) ?? points[0];
    const same = points
      .filter((p) => p.seriesIndex === current.seriesIndex)
      .sort((a, b) => a.xValue - b.xValue || a.pointIndex - b.pointIndex);
    const i = same.indexOf(current);
    switch (event.key) {
      case 'ArrowRight':
        moveTo(same[Math.min(i + 1, same.length - 1)]);
        break;
      case 'ArrowLeft':
        moveTo(same[Math.max(i - 1, 0)]);
        break;
      case 'ArrowDown':
      case 'ArrowUp': {
        const order = layout.series.filter((s) => s.count > 0).map((s) => s.index);
        const j = order.indexOf(current.seriesIndex);
        const next = order[event.key === 'ArrowDown' ? j + 1 : j - 1];
        if (next === undefined) return;
        const candidates = points.filter((p) => p.seriesIndex === next);
        moveTo(
          candidates.reduce((best, p) =>
            Math.abs(p.xValue - current.xValue) < Math.abs(best.xValue - current.xValue) ? p : best,
          ),
        );
        break;
      }
      case 'Enter':
      case ' ':
        emit(current);
        break;
      case 'Escape':
        setTooltip(null);
        event.currentTarget.blur();
        return;
      default:
        return;
    }
    event.preventDefault();
  };
  const toggleSeries = (index: number) => {
    const name = series[index]?.name;
    if (name !== undefined) setHiddenSeries((h) => toggleHidden(h, name));
  };

  const rootClass = className ? `kc-chart kc-scatter ${className}` : 'kc-chart kc-scatter';
  const isEmpty = series.every((s) => s.points.length === 0);
  const legend = legendShown ? (
    <Legend
      format={legendFormat}
      render={renderLegendItem}
      items={legendItems}
      onToggle={toggleSeries}
    />
  ) : null;

  let content;
  if (loading) content = <ChartState kind="loading" height={height} text={config.loadingText} />;
  else if (isEmpty)
    content = (
      <ChartState
        kind="empty"
        renderEmpty={renderEmpty}
        height={height}
        text={emptyText ?? config.emptyText}
      />
    );
  else {
    const l = layout;
    content = (
      <>
        {legendPosition === 'top' && legend}
        <div data-kc-part="plot" className="kc-plot">
          <svg
            className="kc-svg kc-scatter__svg"
            viewBox={`0 0 ${width} ${height}`}
            role="group"
            aria-label={label || undefined}
            onMouseMove={onMove}
            onMouseLeave={() => setTooltip(null)}
            onClick={onClick}
            onTouchEnd={onTouch}
          >
            {l.gridLines.map((g) => (
              <line
                key={g.key}
                data-kc-part="grid-line"
                className="kc-scatter__grid"
                x1={g.x1}
                y1={g.y1}
                x2={g.x2}
                y2={g.y2}
              />
            ))}
            <line
              data-kc-part="axis-line"
              className="kc-scatter__axis"
              x1={l.axisLine.x1}
              y1={l.axisLine.y1}
              x2={l.axisLine.x2}
              y2={l.axisLine.y2}
            />
            <g data-kc-part="axis-x" aria-hidden="true">
              {l.xTicks.map((t) => (
                <text
                  key={t.key}
                  className="kc-scatter__tick"
                  x={t.x}
                  y={t.y}
                  textAnchor={t.anchor}
                >
                  {t.label}
                </text>
              ))}
            </g>
            <g data-kc-part="axis-y" aria-hidden="true">
              {l.yTicks.map((t) => (
                <text
                  key={t.key}
                  className="kc-scatter__tick"
                  x={t.x}
                  y={t.y + 4}
                  textAnchor={t.anchor}
                >
                  {t.label}
                </text>
              ))}
            </g>
            <g
              className="kc-scatter__points"
              role="group"
              tabIndex={0}
              aria-label={label || undefined}
              aria-activedescendant={activeKey ? `kc-scatter-${activeKey}` : undefined}
              onFocus={() => {
                if (activeKey === null) moveTo(l.points[0] ?? null);
              }}
              onBlur={() => setTooltip(null)}
              onKeyDown={onKeyDown}
            >
              {l.points.map((p) => {
                const cls =
                  p.key === activeKey
                    ? 'kc-scatter__point kc-scatter__point--clickable kc-scatter__point--active'
                    : 'kc-scatter__point kc-scatter__point--clickable';
                return p.d ? (
                  <path
                    key={p.key}
                    data-kc-part="point"
                    className={cls}
                    id={`kc-scatter-${p.key}`}
                    d={p.d}
                    style={{ fill: p.color }}
                    data-series={p.seriesIndex}
                    role="img"
                    aria-label={p.ariaLabel}
                  />
                ) : (
                  <circle
                    key={p.key}
                    data-kc-part="point"
                    className={cls}
                    id={`kc-scatter-${p.key}`}
                    cx={p.x}
                    cy={p.y}
                    r={p.r}
                    style={{ fill: p.color }}
                    data-series={p.seriesIndex}
                    role="img"
                    aria-label={p.ariaLabel}
                  />
                );
              })}
            </g>
            {l.medians.map((m) => [
              <line
                key={m.key}
                data-kc-part="median"
                className="kc-scatter__median"
                x1={m.x1}
                y1={m.y}
                x2={m.x2}
                y2={m.y}
                style={{ stroke: m.color }}
              />,
              <text
                key={`${m.key}-t`}
                data-kc-part="median-label"
                className="kc-scatter__median-label"
                x={m.textX}
                y={m.textY}
                style={{ fill: m.color }}
              >
                {m.text}
              </text>,
            ])}
            {l.referenceLines.map((r) => [
              <line
                key={r.key}
                data-kc-part="reference-line"
                className="kc-reference"
                x1={r.x1}
                y1={r.y1}
                x2={r.x2}
                y2={r.y2}
                style={{ stroke: r.color }}
              />,
              <text
                key={`${r.key}-t`}
                data-kc-part="reference-label"
                className="kc-reference__label"
                x={r.textX}
                y={r.textY}
                textAnchor={r.anchor}
                style={{ fill: r.color }}
              >
                {r.text}
              </text>,
            ])}
          </svg>
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {l.excludedNote && (
          <p data-kc-part="note" className="kc-scatter__note">
            {l.excludedNote}
          </p>
        )}
        {showSizeLegend && l.sizeLegend && (
          <div data-kc-part="size-legend" className="kc-scatter__sizes" aria-hidden="true">
            <svg width={l.sizeLegend.minR * 2 + 2} height={l.sizeLegend.minR * 2 + 2}>
              <circle cx={l.sizeLegend.minR + 1} cy={l.sizeLegend.minR + 1} r={l.sizeLegend.minR} />
            </svg>
            <span>{yFormatter(l.sizeLegend.min)}</span>
            <svg width={l.sizeLegend.maxR * 2 + 2} height={l.sizeLegend.maxR * 2 + 2}>
              <circle cx={l.sizeLegend.maxR + 1} cy={l.sizeLegend.maxR + 1} r={l.sizeLegend.maxR} />
            </svg>
            <span>{yFormatter(l.sizeLegend.max)}</span>
          </div>
        )}
        {l.shapeLegend && l.shapeLegend.length > 0 && (
          <div data-kc-part="shape-legend" className="kc-scatter__sizes kc-scatter__shapes">
            {l.shapeLegend.map((s) => {
              const d = markerPath(s.shape, SHAPE_LEGEND_R + 1, SHAPE_LEGEND_R + 1, SHAPE_LEGEND_R);
              const size = SHAPE_LEGEND_R * 2 + 2;
              return (
                <span key={s.key} className="kc-scatter__shape" data-shape={s.shape}>
                  <svg width={size} height={size} aria-hidden="true">
                    {d ? (
                      <path d={d} />
                    ) : (
                      <circle cx={SHAPE_LEGEND_R + 1} cy={SHAPE_LEGEND_R + 1} r={SHAPE_LEGEND_R} />
                    )}
                  </svg>
                  <span>{s.key}</span>
                </span>
              );
            })}
          </div>
        )}
        {legendPosition === 'bottom' && legend}
        {showTable && (
          <ChartTable
            categories={table.categories}
            series={table.series}
            format={yFormatter}
            formats={[yFormatter, sizeFormatter ?? yFormatter]}
            caption={label}
            categoryHeader={texts.xHeader}
          />
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClass} style={style}>
      {content}
    </div>
  );
}
