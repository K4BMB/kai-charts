import {
  Fragment,
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  computeRingLayout,
  createValueFormatter,
  describeTrend,
  round2,
  type RingItem,
  type RingLegendPosition,
  type RingLineCap,
  type RingShape,
  type TooltipState,
  type ValueFormat,
  type TooltipTheme,
  type TooltipRowsFn,
  type LegendFormatFn,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig, useThemedStyle, withTokens } from './config';
import { Tooltip } from './tooltip';
import { Trend } from './trend';
import { useContainerWidth } from './use-container-width';
import type { RenderCenter, RenderEmpty, RenderTooltip } from './templates';

export interface RingChartProps {
  /** Rings, outermost first: `{ name, value, max? (1), color? }`. */
  items?: readonly RingItem[];
  /** Side of the square viewBox in px; the rendered width never exceeds it. */
  size?: number;
  /** Stroke width of every ring (default: computed so the center keeps room for the text). */
  thickness?: number;
  /** Space between rings in px (default 4). */
  gap?: number;
  /** Small text above the center value. */
  centerLabel?: string;
  /** Center value; numbers are formatted with `valueFormat`, strings rendered as they come. */
  centerValue?: number | string;
  /** Variation shown as a trend chip under the center value (ratio, `0.038` → `+3,8%`). */
  centerTrend?: number;
  /** Going down is the good news for the center trend. */
  invertTrend?: boolean;
  /** Name + formatted value per ring, under the figure. */
  showLegend?: boolean;
  /** `bottom` (default), `right` (a column beside the rings) or `none`. */
  legendPosition?: RingLegendPosition;
  /** Where the rings start, degrees clockwise from the top (default `0`). */
  startAngle?: number;
  /** Where they end (default `startAngle + 360`); `-90` → `90` draws a half ring. */
  endAngle?: number;
  /** Track of every ring (default: the ring color at `trackOpacity`, or `--kc-ring-track`). */
  trackColor?: string;
  /** Opacity of the track when it takes the ring color (default `0.14`). */
  trackOpacity?: number;
  /** Ends of the arcs (`--kc-ring-line-cap`; default `round`). */
  lineCap?: RingLineCap;
  /** Font size of `centerLabel`, px (`--kc-ring-label-size`). */
  centerLabelSize?: number;
  /** Font size of `centerValue`, px (`--kc-ring-value-size`; 1.5rem). */
  centerValueSize?: number;
  /** Color of `centerValue` (`--kc-ring-value-color`). */
  centerValueColor?: string;
  /** Format of the ring values (default: percent with at most one decimal). */
  valueFormat?: ValueFormat;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Accessible name of the svg. */
  label?: string;
  /** Replace the rings by a skeleton with `aria-busy`. */
  loading?: boolean;
  /** Empty-state text (defaults to the provider config). */
  emptyText?: string;
  /** Called on click, Enter or Space over a ring with the item and its index in `items`. */
  onRingClick?: (item: RingItem, index: number) => void;
  /** Ring used as a filter (C18): the other arcs and legend items fade (`kc-dim`). */
  selectedIndex?: number | null;
  onSelectedIndexChange?: (index: number | null) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-ring`). */
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  tooltipTheme?: TooltipTheme;
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  tooltipRows?: TooltipRowsFn;
  /** Consumer text of each legend item (`(item, index) => string`). */
  legendFormat?: LegendFormatFn;
  /** Replaces the empty placeholder text (the box and role stay). */
  renderEmpty?: RenderEmpty;
  /** The body of the tooltip (box, position and `aria-hidden` stay). */
  renderTooltip?: RenderTooltip;
  /** The center content: `(text, label, value) => …`. */
  renderCenter?: RenderCenter;
  className?: string;
  style?: CSSProperties;
}

const NO_ITEMS: readonly RingItem[] = [];
const RING_FORMAT: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 1 };

/**
 * Concentric progress rings with an optional center label/value/trend and a legend with the
 * figures. Geometry comes from `computeRingLayout` in `kai-charts-core`; same DOM as the Angular
 * `kc-ring-chart`.
 *
 * ```tsx
 * <RingChart items={rings} centerLabel="Saldo" centerValue={0.917} centerTrend={0.038} />
 * ```
 */
export function RingChart({
  items = NO_ITEMS,
  size = 200,
  thickness,
  gap,
  centerLabel = '',
  centerValue,
  centerTrend,
  invertTrend = false,
  showLegend = true,
  legendPosition = 'bottom',
  startAngle,
  endAngle,
  trackColor,
  trackOpacity,
  lineCap,
  centerLabelSize,
  centerValueSize,
  centerValueColor,
  valueFormat = RING_FORMAT,
  locale,
  label = '',
  loading = false,
  emptyText,
  onRingClick,
  selectedIndex = null,
  onSelectedIndexChange,
  tooltipTheme: tooltipThemeProp,
  tooltipRows,
  legendFormat,
  renderEmpty,
  renderTooltip,
  renderCenter,
  className,
  style: styleProp,
}: RingChartProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  // The figure is `max-width: size`, so its rendered side is the container width capped at size.
  const renderedWidth = Math.min(width, size);

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const layout = useMemo(
    () =>
      computeRingLayout({
        size,
        items,
        format: formatter,
        thickness,
        gap,
        startAngle,
        endAngle,
        trackColor,
        trackOpacity,
        lineCap,
      }),
    [
      size,
      items,
      formatter,
      thickness,
      gap,
      startAngle,
      endAngle,
      trackColor,
      trackOpacity,
      lineCap,
    ],
  );
  const trendView = useMemo(
    () =>
      typeof centerTrend === 'number'
        ? describeTrend(centerTrend, resolvedLocale, undefined, invertTrend)
        : null,
    [centerTrend, resolvedLocale, invertTrend],
  );

  const hideTooltip = useCallback(() => setTooltip(null), []);
  const showTooltip = (ring: RingShape) => {
    const k = renderedWidth / size;
    setTooltip({
      x: round2(layout.cx * k),
      y: round2((layout.cy - ring.r - layout.viewBoxY) * k),
      placement: 'top',
      title: ring.name,
      rows: [{ name: ring.name, value: ring.valueText, color: ring.color, active: true }],
      index: ring.index,
    });
  };
  const activate = (ring: RingShape, event?: KeyboardEvent<SVGCircleElement>) => {
    event?.preventDefault();
    const item = items[ring.index];
    if (item) {
      onRingClick?.(item, ring.index);
      onSelectedIndexChange?.(selectedIndex === ring.index ? null : ring.index);
    }
  };
  const isDim = (index: number) =>
    selectedIndex !== null && selectedIndex !== undefined && selectedIndex !== index;
  const onRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || selectedIndex === null || selectedIndex === undefined) return;
    event.preventDefault();
    onSelectedIndexChange?.(null);
  };
  const onRingKeyDown = (ring: RingShape, event: KeyboardEvent<SVGCircleElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(ring, event);
  };

  const rootClasses = ['kc-chart', 'kc-ring'];
  if (layout.partial) rootClasses.push('kc-ring--partial');
  if (legendPosition === 'right') rootClasses.push('kc-ring--legend-right');
  if (className) rootClasses.push(className);
  const rootClass = rootClasses.join(' ');
  const rootStyle = withTokens(style, [
    ['--kc-ring-line-cap', lineCap],
    ['--kc-ring-label-size', centerLabelSize, 'px'],
    ['--kc-ring-value-size', centerValueSize, 'px'],
    ['--kc-ring-value-color', centerValueColor],
  ]);
  const centerValueText =
    typeof centerValue === 'number' ? formatter(centerValue) : (centerValue ?? '');
  const hasCenter =
    renderCenter !== undefined ||
    centerLabel !== '' ||
    centerValue !== undefined ||
    trendView !== null;

  let content;
  if (loading) {
    content = <ChartState kind="loading" height={size} text={config.loadingText} />;
  } else if (items.length === 0) {
    content = (
      <ChartState
        kind="empty"
        renderEmpty={renderEmpty}
        height={size}
        text={emptyText ?? config.emptyText}
      />
    );
  } else {
    content = (
      <>
        <div data-kc-part="plot" className="kc-ring__figure" style={{ maxWidth: size }}>
          <svg
            className="kc-svg kc-ring__svg"
            viewBox={layout.viewBox}
            role="group"
            aria-label={label || undefined}
            onMouseLeave={hideTooltip}
          >
            {layout.rings.map((ring) => (
              <Fragment key={ring.key}>
                <circle
                  data-kc-part="track"
                  className="kc-ring__track"
                  cx={layout.cx}
                  cy={layout.cy}
                  r={ring.r}
                  strokeWidth={layout.thickness}
                  style={{ stroke: ring.trackStroke }}
                  strokeDasharray={
                    layout.partial ? `${ring.trackLength} ${ring.circumference}` : undefined
                  }
                  transform={layout.partial ? layout.transform : undefined}
                />
                <circle
                  data-kc-part="arc"
                  className={
                    (ring.dash === 0 ? 'kc-ring__arc kc-ring__arc--empty' : 'kc-ring__arc') +
                    (isDim(ring.index) ? ' kc-dim' : '')
                  }
                  cx={layout.cx}
                  cy={layout.cy}
                  r={ring.r}
                  strokeWidth={layout.thickness}
                  style={{ stroke: ring.color }}
                  strokeDasharray={`${ring.dash} ${ring.circumference}`}
                  transform={layout.transform}
                  role="img"
                  tabIndex={0}
                  aria-label={ring.ariaLabel}
                  onMouseEnter={() => showTooltip(ring)}
                  onFocus={() => showTooltip(ring)}
                  onBlur={hideTooltip}
                  onClick={() => activate(ring)}
                  onKeyDown={(event) => onRingKeyDown(ring, event)}
                />
              </Fragment>
            ))}
          </svg>
          {hasCenter && (
            <div
              className="kc-ring__center"
              style={
                layout.centerBottom === null
                  ? undefined
                  : { top: 'auto', bottom: `${layout.centerBottom}%` }
              }
            >
              {renderCenter ? (
                renderCenter(
                  centerValueText ?? '',
                  centerLabel,
                  typeof centerValue === 'number' ? centerValue : null,
                )
              ) : (
                <>
                  {centerLabel !== '' && (
                    <div data-kc-part="center-label" className="kc-ring__center-label">
                      {centerLabel}
                    </div>
                  )}
                  {centerValue !== undefined && (
                    <div data-kc-part="center-value" className="kc-ring__center-value">
                      {centerValueText}
                    </div>
                  )}
                  {trendView && <Trend trend={trendView} />}
                </>
              )}
            </div>
          )}
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {showLegend && legendPosition !== 'none' && (
          <ul data-kc-part="legend" className="kc-ring__legend">
            {layout.rings.map((ring, index) => (
              <li
                key={ring.key}
                data-kc-part="legend-item"
                className={
                  isDim(ring.index) ? 'kc-ring__legend-item kc-dim' : 'kc-ring__legend-item'
                }
              >
                <i
                  data-kc-part="legend-marker"
                  className="kc-ring__legend-swatch"
                  style={{ background: ring.color }}
                />
                <span className="kc-ring__legend-name">
                  {legendFormat
                    ? legendFormat({ name: ring.name, color: ring.color, hidden: false }, index)
                    : ring.name}
                </span>
                {!legendFormat && <span className="kc-ring__legend-value">{ring.valueText}</span>}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClass} style={rootStyle} onKeyDown={onRootKeyDown}>
      {content}
    </div>
  );
}
