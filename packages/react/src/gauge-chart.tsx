import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import {
  computeGaugeLayout,
  createValueFormatter,
  gaugeBandOf,
  gaugePercentFormatter,
  type GaugeBand,
  type GaugeSweep,
  type GaugeTarget,
  type ValueFormat,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig, useThemedStyle, withTokens } from './config';
import { useContainerWidth } from './use-container-width';
import type { RenderCenter } from './templates';

export interface GaugeChartProps {
  /** The value; `null` draws only the track with «Sin datos». */
  value?: number | null;
  /** Ends of the arc (default `0` and `100`). */
  min?: number;
  max?: number;
  /** `180` (half circle, default) or `240`. */
  sweep?: GaugeSweep;
  /** Traffic light: `{ from, to, label?, tone?, color? }`; the center writes the label of the value's band. */
  bands?: readonly GaugeBand[];
  /** Goal: a mark across the arc and a `Meta 80 %` line. */
  target?: GaugeTarget | null;
  /** `Intl.NumberFormat` options or `(value) => string` (default: the value as a percent of 0–100). */
  valueFormat?: ValueFormat;
  /** Text already formatted for the center (wins over `valueFormat`). */
  valueText?: string;
  /** Line under the gauge. */
  caption?: string;
  /** Stroke of the arc, px (default 10 % of the side; `--kc-gauge-thickness` changes the stroke). */
  thickness?: number;
  /** Largest side, px: it takes the container width up to this (default 280). */
  maxSizePx?: number;
  /** Color of the value arc (default: the color of its band). */
  color?: string;
  /** Color of the track (`--kc-gauge-track`). */
  trackColor?: string;
  /** Accessible name of the meter. */
  label?: string;
  /** Shows a mirror table with the value, its band and the goal. */
  showTable?: boolean;
  /**
   * Print-safe (R5): the value, its band label, the caption and the goal are also drawn as
   * `<text>` inside the `<svg>` (`.kc-gauge__value--svg`, `.kc-gauge__caption--svg`,
   * `.kc-gauge__target--svg`, with a halo) so a serialized or rasterised SVG is self-describing;
   * the HTML copies stay in the layout but hidden (`aria-hidden`, `.kc-print-hidden`).
   */
  printable?: boolean;
  loading?: boolean;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Click or Enter/Space on the gauge: the value and its band. */
  onGaugeClick?: (value: number | null, band: GaugeBand | null) => void;
  /** The center content: `(text, bandLabel, value) => …`. */
  renderCenter?: RenderCenter;
  className?: string;
  style?: CSSProperties;
}

/**
 * Gauge (meter): an arc from `min` to `max` filled up to the value, the number in the center
 * and, when given, traffic-light bands with their label and a goal mark. `role="meter"`. Same DOM
 * as the Angular `kc-gauge-chart`; geometry from `computeGaugeLayout` in `kai-charts-core`.
 *
 * ```tsx
 * <GaugeChart value={72.5} bands={bands} target={{ value: 80 }} caption="del mes" />
 * ```
 */
export function GaugeChart({
  value,
  min = 0,
  max = 100,
  sweep = 180,
  bands = [],
  target,
  valueFormat,
  valueText,
  caption = '',
  thickness,
  maxSizePx = 280,
  color,
  trackColor,
  label = '',
  showTable = false,
  printable = false,
  loading = false,
  locale,
  onGaugeClick,
  renderCenter,
  className,
  style: styleProp,
}: GaugeChartProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const { texts } = config;
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () =>
      valueFormat
        ? createValueFormatter(resolvedLocale, valueFormat)
        : gaugePercentFormatter(resolvedLocale),
    [resolvedLocale, valueFormat],
  );
  const layout = useMemo(
    () =>
      computeGaugeLayout({
        width,
        maxSizePx,
        value,
        min,
        max,
        sweep,
        bands,
        target,
        thickness,
        color,
        format: formatter,
        valueText,
        noDataText: texts.emptyText,
        targetLabel: texts.targetLabel,
        aboveMaxText: texts.aboveMax,
        belowMinText: texts.belowMin,
      }),
    [
      width,
      maxSizePx,
      value,
      min,
      max,
      sweep,
      bands,
      target,
      thickness,
      color,
      formatter,
      valueText,
      texts,
    ],
  );

  const activate = (event?: { preventDefault(): void }) => {
    event?.preventDefault();
    const has = typeof value === 'number' && Number.isFinite(value);
    const band = has ? gaugeBandOf(bands, Math.min(max, Math.max(min, value))) : undefined;
    onGaugeClick?.(has ? value : null, band ?? null);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(event);
  };

  const rootClasses = ['kc-chart', 'kc-gauge'];
  if (!loading && !layout.hasValue) rootClasses.push('kc-gauge--no-data');
  if (className) rootClasses.push(className);
  const rootStyle = withTokens(style, [['--kc-gauge-track', trackColor]]);
  const strokeWidth = `var(--kc-gauge-thickness, ${layout.thickness}px)`;

  let content;
  if (loading) {
    content = (
      <ChartState
        kind="loading"
        height={Math.round(Math.min(width, maxSizePx) * 0.62)}
        text={config.loadingText}
      />
    );
  } else {
    const t = layout.target;
    // `printable` (R5): the texts of the center and under the figure, drawn inside the SVG (same
    // geometry as the Angular renderer). The number sits on the baseline of the HTML one; band
    // label, caption and goal follow in small lines, and the viewBox grows when they run past
    // the drawing so nothing is clipped.
    const textBase = layout.height * (1 - layout.centerBottom / 100);
    const small = Math.max(10, Math.round(layout.size * 0.045));
    const svgValueSize = layout.hasValue ? layout.valueFontSize : small + 2;
    const svgLines: { key: string; className: string; text: string; y: number }[] = [];
    if (printable) {
      let y = textBase + small * 0.9;
      if (layout.bandLabel) {
        svgLines.push({
          key: 'band',
          className: 'kc-gauge__caption--svg',
          text: layout.bandLabel,
          y,
        });
        y += small * 1.3;
      }
      if (caption) {
        svgLines.push({ key: 'caption', className: 'kc-gauge__caption--svg', text: caption, y });
        y += small * 1.3;
      }
      if (t) svgLines.push({ key: 'target', className: 'kc-gauge__target--svg', text: t.text, y });
    }
    const lastLine = svgLines[svgLines.length - 1];
    const svgHeight =
      printable && lastLine
        ? Math.max(layout.height, Math.ceil(lastLine.y + small))
        : layout.height;
    const viewBox = printable ? `0 0 ${layout.size} ${svgHeight}` : layout.viewBox;
    const hiddenCopy = printable
      ? { 'aria-hidden': true as const, hiddenClass: ' kc-print-hidden' }
      : { 'aria-hidden': undefined, hiddenClass: '' };
    content = (
      <>
        <div
          data-kc-part="plot"
          className="kc-gauge__figure"
          style={{ maxWidth: layout.size }}
          role="meter"
          aria-label={label || undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={layout.ariaValueNow ?? undefined}
          aria-valuetext={layout.ariaValueText}
          tabIndex={0}
          onClick={() => activate()}
          onKeyDown={onKeyDown}
        >
          <svg className="kc-svg kc-gauge__svg" viewBox={viewBox} aria-hidden="true">
            <path
              data-kc-part="track"
              className="kc-gauge__track"
              d={layout.trackPath}
              style={{ strokeWidth }}
            />
            {layout.bands.map((band) => (
              <path
                key={band.key}
                data-kc-part="band"
                className={band.active ? 'kc-gauge__band kc-gauge__band--active' : 'kc-gauge__band'}
                d={band.path}
                strokeWidth={layout.bandWidth}
                style={{ stroke: band.color }}
              />
            ))}
            {layout.valuePath && (
              <path
                data-kc-part="value-arc"
                className="kc-gauge__value"
                d={layout.valuePath}
                style={{ strokeWidth, stroke: layout.valueColor }}
              />
            )}
            {t && (
              <line
                data-kc-part="target"
                className="kc-gauge__target"
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
              />
            )}
            {printable && (
              <text
                className="kc-gauge__value--svg"
                x={layout.cx}
                y={textBase - svgValueSize * 0.5}
                fontSize={svgValueSize}
              >
                {layout.valueText}
              </text>
            )}
            {svgLines.map((line) => (
              <text
                key={line.key}
                className={line.className}
                x={layout.cx}
                y={line.y}
                fontSize={small}
              >
                {line.text}
              </text>
            ))}
          </svg>
          <div
            className={`kc-gauge__center${hiddenCopy.hiddenClass}`}
            style={{ bottom: `${layout.centerBottom}%` }}
            aria-hidden={hiddenCopy['aria-hidden']}
          >
            {renderCenter ? (
              renderCenter(layout.valueText, layout.bandLabel ?? '', value ?? null)
            ) : (
              <>
                <span
                  data-kc-part="center-value"
                  className="kc-gauge__number"
                  style={
                    layout.hasValue
                      ? { fontSize: `var(--kc-gauge-value-size, ${layout.valueFontSize}px)` }
                      : undefined
                  }
                >
                  {layout.valueText}
                </span>
                {layout.bandLabel && (
                  <div data-kc-part="band-label" className="kc-gauge__band-label">
                    {layout.bandLabel}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        {caption && (
          <div
            data-kc-part="caption"
            className={`kc-gauge__caption${hiddenCopy.hiddenClass}`}
            aria-hidden={hiddenCopy['aria-hidden']}
          >
            {caption}
          </div>
        )}
        {t && (
          <div
            data-kc-part="target-label"
            className={`kc-gauge__target-label${hiddenCopy.hiddenClass}`}
            aria-hidden={hiddenCopy['aria-hidden']}
          >
            <i className="kc-gauge__target-key" aria-hidden="true" />
            <span>{t.text}</span>
          </div>
        )}
        {showTable && (
          <div className="kc-table-wrap" data-kc-part="mirror-table">
            <table className="kc-table">
              {label && <caption>{label}</caption>}
              <tbody>
                <tr>
                  <th scope="row">{texts.valueHeader}</th>
                  <td>{layout.valueText}</td>
                </tr>
                {layout.bandLabel && (
                  <tr>
                    <th scope="row">{texts.bandLabel}</th>
                    <td>{layout.bandLabel}</td>
                  </tr>
                )}
                {t && (
                  <tr>
                    <th scope="row">{texts.targetLabel}</th>
                    <td>{t.text}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClasses.join(' ')} style={rootStyle}>
      {content}
    </div>
  );
}
