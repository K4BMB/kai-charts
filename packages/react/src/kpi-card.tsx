import { useMemo, type CSSProperties, type ReactNode } from 'react';
import {
  computeSparkline,
  createValueFormatter,
  describeTarget,
  describeTrend,
  inputTokens,
  type ChartValue,
  type ValueFormat,
} from 'kai-charts-core';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { Trend } from './trend';

export interface KpiCardProps {
  /** Short description of the indicator (`Jornadas ejecutadas`). */
  label: string;
  /** Numbers are formatted with `valueFormat`; strings are rendered as they come. */
  value: number | string;
  /** Secondary line next to the trend (`en el período`). */
  subtext?: string;
  /** Variation of the indicator; a ratio by default (`0.12` → `+12%`), see `trendFormat`. */
  trend?: number;
  /** `Intl.NumberFormat` options or a `(value) => string` for the trend (default `KC_TREND_FORMAT`). */
  trendFormat?: ValueFormat;
  /** Going down is the good news (costs, incidents, waiting time). */
  invertTrend?: boolean;
  /** `Intl.NumberFormat` options or a custom `(value) => string` for the value. */
  valueFormat?: ValueFormat;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Accent color of the icon circle (`--kc-kpi-accent`). */
  color?: string;
  /** Replace the texts by skeleton blocks and mark the card `aria-busy`. */
  loading?: boolean;
  /** Mini trend under the number: the last N values, `null` = gap (C6). */
  spark?: readonly ChartValue[];
  /** The last spark value is partial: hollow dot. */
  sparkPartialLast?: boolean;
  /** Goal: a thin bar of `value / target` and `90% de la meta` under the number. */
  target?: number;
  /** Words after the percentage (default: the dictionary's `ofTarget`, `de la meta`). */
  targetLabel?: string;
  /**
   * `card` draws the card frame (border, surface background, padding) around the KPI; `compact` is
   * one row with a 46 px circle, a 14 px label, a 24 px value and the note in one line.
   */
  variant?: 'plain' | 'card' | 'compact';
  /** Side of the icon circle, px (`--kc-kpi-icon-circle-size`; 48, compact 46). */
  iconCircleSize?: number;
  /** Size of the icon drawing, px (`--kc-kpi-icon-size`; 22). */
  iconSize?: number;
  /** Background of the icon circle (`--kc-kpi-accent-surface`; the accent at 12 %). */
  accentSurface?: string;
  /** Font size of the label, px (`--kc-kpi-label-size`; compact 14). */
  labelSize?: number;
  /** Font size of the value, px (`--kc-kpi-value-size`; 1.7rem, compact 24). */
  valueSize?: number;
  /** Font size of the trend and note line, px (`--kc-kpi-meta-size`; compact 12). */
  metaSize?: number;
  /** Label and note in one line with «…» (the full text goes to `title`); compact does it by default. */
  truncate?: boolean;
  /** Icon rendered inside the tinted circle (any node, typically an inline `<svg>`). */
  icon?: ReactNode;
  /** Extra classes for the root element (which always carries `kc-chart kc-kpi`). */
  className?: string;
  style?: CSSProperties;
}

const SKELETON_TEXT = '\u00a0';

/**
 * KPI card: label, formatted value, optional trend chip and subtext, optional icon. Same DOM
 * as the Angular `kc-kpi-card` so `kai-charts-core/styles/kpi-card.css` serves both.
 *
 * ```tsx
 * <KpiCard label="Jornadas ejecutadas" value={128} trend={0.12} subtext="vs período anterior" />
 * ```
 */
export function KpiCard({
  label,
  value,
  subtext = '',
  trend,
  trendFormat,
  invertTrend = false,
  valueFormat,
  locale,
  color,
  loading = false,
  spark,
  sparkPartialLast = false,
  target,
  targetLabel,
  variant = 'plain',
  iconCircleSize,
  iconSize,
  accentSurface,
  labelSize,
  valueSize,
  metaSize,
  truncate,
  icon,
  className,
  style: styleProp,
}: KpiCardProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const trendView = useMemo(
    () =>
      typeof trend === 'number'
        ? describeTrend(trend, resolvedLocale, trendFormat, invertTrend)
        : null,
    [trend, resolvedLocale, trendFormat, invertTrend],
  );
  const rootStyle = useMemo<CSSProperties | undefined>(() => {
    const tokens = inputTokens([
      ['--kc-kpi-accent', color],
      ['--kc-kpi-accent-surface', accentSurface],
      ['--kc-kpi-icon-circle-size', iconCircleSize, 'px'],
      ['--kc-kpi-icon-size', iconSize, 'px'],
      ['--kc-kpi-label-size', labelSize, 'px'],
      ['--kc-kpi-value-size', valueSize, 'px'],
      ['--kc-kpi-meta-size', metaSize, 'px'],
    ]);
    return Object.keys(tokens).length ? ({ ...style, ...tokens } as CSSProperties) : style;
  }, [style, color, accentSurface, iconCircleSize, iconSize, labelSize, valueSize, metaSize]);
  const truncated = truncate ?? variant === 'compact';

  const classes = ['kc-chart', 'kc-kpi'];
  if (loading) classes.push('kc-kpi--loading');
  if (variant === 'card') classes.push('kc-kpi--card');
  if (variant === 'compact') classes.push('kc-kpi--compact');
  if (truncated) classes.push('kc-kpi--truncate');
  if (className) classes.push(className);
  const valueText = typeof value === 'number' ? formatter(value) : value;
  const hasMeta = trendView !== null || subtext !== '';
  const sparkline = useMemo(() => {
    if (!spark || spark.length === 0) return null;
    const layout = computeSparkline(spark);
    return layout.empty ? null : layout;
  }, [spark]);
  const texts = config.texts;
  const targetView =
    target !== undefined && typeof value === 'number'
      ? describeTarget(
          value,
          target,
          resolvedLocale,
          targetLabel ?? texts.ofTarget,
          texts.overTarget,
        )
      : null;
  // `Trámites: 4.672; 90% de la meta; tendencia en alza` — only with `spark` or `target`.
  let ariaLabel: string | undefined;
  if (spark !== undefined || target !== undefined) {
    const parts = [`${label}: ${valueText ?? ''}`];
    if (targetView) parts.push(targetView.text);
    if (trendView) {
      parts.push(
        trendView.direction === 'up'
          ? texts.trendUp
          : trendView.direction === 'down'
            ? texts.trendDown
            : texts.trendFlat,
      );
    }
    ariaLabel = parts.join('; ');
  }

  // Loading keeps the geometry: the three text blocks become skeletons (painted by the CSS).
  const body = loading ? (
    <>
      <div data-kc-part="label" className="kc-kpi__label">
        {SKELETON_TEXT}
      </div>
      <div data-kc-part="value" className="kc-kpi__value">
        {SKELETON_TEXT}
      </div>
      <div data-kc-part="meta" className="kc-kpi__meta">
        {SKELETON_TEXT}
      </div>
    </>
  ) : (
    <>
      <div data-kc-part="label" className="kc-kpi__label" title={truncated ? label : undefined}>
        {label}
      </div>
      <div data-kc-part="value" className="kc-kpi__value">
        {valueText}
      </div>
      {sparkline && (
        <svg
          data-kc-part="spark"
          className="kc-kpi__spark"
          viewBox={`0 0 ${sparkline.width} ${sparkline.height}`}
          aria-hidden="true"
        >
          <path className="kc-kpi__spark-line" d={sparkline.d} />
          {sparkline.last && (
            <circle
              className={
                sparkPartialLast
                  ? 'kc-kpi__spark-dot kc-kpi__spark-dot--partial'
                  : 'kc-kpi__spark-dot'
              }
              cx={sparkline.last.x}
              cy={sparkline.last.y}
              r="2.5"
            />
          )}
        </svg>
      )}
      {targetView && (
        <div
          data-kc-part="target"
          className={targetView.over ? 'kc-kpi__target kc-kpi__target--over' : 'kc-kpi__target'}
        >
          <div className="kc-kpi__target-track" aria-hidden="true">
            <div className="kc-kpi__target-bar" style={{ width: `${targetView.ratio * 100}%` }} />
          </div>
          <span className="kc-kpi__target-text">{targetView.text}</span>
        </div>
      )}
      {hasMeta && (
        <div data-kc-part="meta" className="kc-kpi__meta">
          {trendView && <Trend trend={trendView} />}
          {subtext !== '' && (
            <span
              data-kc-part="caption"
              className="kc-kpi__subtext"
              title={truncated ? subtext : undefined}
            >
              {subtext}
            </span>
          )}
        </div>
      )}
    </>
  );

  return (
    <div
      className={classes.join(' ')}
      style={rootStyle}
      role={loading ? 'status' : undefined}
      aria-busy={loading ? 'true' : undefined}
      aria-label={ariaLabel}
    >
      {icon !== undefined && icon !== null && (
        <div data-kc-part="icon" className="kc-kpi__icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="kc-kpi__body">{body}</div>
    </div>
  );
}
