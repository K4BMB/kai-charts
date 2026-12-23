import { useId, useMemo, type CSSProperties, type ReactNode } from 'react';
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
  /**
   * Empty state (R10): the text printed where the value goes (`.kc-kpi__empty`); icon, label,
   * `reserveSlots` layout and `aria-label` stay, spark, target and trend are not drawn.
   * `loading` wins.
   */
  emptyText?: string;
  /**
   * Content under the spark/target row (R11), e.g. a `<Link>` to the module that explains the
   * figure; the card never navigates by itself. With `reserveSlots` the line is kept even
   * without a footer (`--kc-kpi-footer-height`) so tiles align.
   */
  footer?: ReactNode;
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
  /**
   * `side` (default): icon at the left of the texts. `stacked` (C19): icon and title together,
   * then value, mini trend, bar and notes, aligned with `align` (centered by default), nothing
   * truncated.
   */
  layout?: 'side' | 'stacked';
  /** Alignment of the stacked block; default `center` in `stacked`, `start` otherwise. */
  align?: 'start' | 'center';
  /** Shade the area under the mini trend (one shape per run, gradient of the accent). */
  sparkArea?: boolean;
  /** Size of the mini trend drawing, px (also `--kc-kpi-spark-width/-height`). */
  sparkWidth?: number;
  sparkHeight?: number;
  /** Number behind a text `value` («36 de 38» → 36) for the bar against `target`. */
  targetValue?: number;
  /** Between the target text and `subtext` in `stacked` (default ` · `). */
  metaSeparator?: string;
  /** Keep the place of the mini trend and of the bar even without them (even rows). */
  reserveSlots?: boolean;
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
  variant: variantProp,
  iconCircleSize,
  iconSize,
  accentSurface,
  labelSize,
  valueSize,
  metaSize,
  truncate,
  icon,
  layout = 'side',
  align,
  sparkArea = false,
  sparkWidth,
  sparkHeight,
  targetValue,
  metaSeparator,
  reserveSlots = false,
  emptyText,
  footer,
  className,
  style: styleProp,
}: KpiCardProps) {
  const variant = variantProp ?? 'plain';
  const stacked = layout === 'stacked';
  const isEmpty = !loading && emptyText !== undefined;
  const hasFooter = footer !== undefined && footer !== null;
  const resolvedAlign = align ?? (stacked ? 'center' : 'start');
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
      ['--kc-kpi-spark-width', sparkWidth, 'px'],
      ['--kc-kpi-spark-height', sparkHeight, 'px'],
    ]);
    return Object.keys(tokens).length ? ({ ...style, ...tokens } as CSSProperties) : style;
  }, [
    style,
    color,
    accentSurface,
    iconCircleSize,
    iconSize,
    labelSize,
    valueSize,
    metaSize,
    sparkWidth,
    sparkHeight,
  ]);
  const truncated = truncate ?? variant === 'compact';

  const classes = ['kc-chart', 'kc-kpi'];
  if (loading) classes.push('kc-kpi--loading');
  if (variant === 'card') classes.push('kc-kpi--card');
  // Explicit `plain` (R4) clears any frame the host gives `.kc-kpi`; the default keeps the DOM.
  if (variantProp === 'plain') classes.push('kc-kpi--plain');
  if (variant === 'compact') classes.push('kc-kpi--compact');
  if (truncated) classes.push('kc-kpi--truncate');
  if (stacked) classes.push('kc-kpi--stacked');
  if (stacked && resolvedAlign === 'start') classes.push('kc-kpi--align-start');
  if (className) classes.push(className);
  const valueText = typeof value === 'number' ? formatter(value) : value;
  const hasMeta = trendView !== null || subtext !== '';
  // Unique id of the spark area gradient, one per card (C19.1).
  const gradientId = `kc-grad-${useId().replace(/:/g, '')}`;
  const sparkline = useMemo(() => {
    if (isEmpty || !spark || spark.length === 0) return null;
    const result = computeSparkline(spark, {
      width: sparkWidth ?? (stacked ? 200 : 100),
      height: sparkHeight ?? (stacked ? 32 : 28),
      padding: stacked ? 4 : 3,
    });
    return result.empty ? null : result;
  }, [isEmpty, spark, sparkWidth, sparkHeight, stacked]);
  const texts = config.texts;
  const targetNumber = targetValue ?? value;
  const targetView =
    !isEmpty && target !== undefined && typeof targetNumber === 'number'
      ? describeTarget(
          targetNumber,
          target,
          resolvedLocale,
          targetLabel ?? texts.ofTarget,
          texts.overTarget,
        )
      : null;
  const metaLine = [targetView?.text, subtext]
    .filter((t): t is string => !!t)
    .join(metaSeparator ?? ' · ');
  const hasStackedMeta = trendView !== null || metaLine !== '';
  // `Trámites: 4.672; 90% de la meta; tendencia en alza` — the title alone without `spark`/`target`.
  let ariaLabel: string | undefined = label || undefined;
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
      {!stacked && (
        <div data-kc-part="label" className="kc-kpi__label">
          {SKELETON_TEXT}
        </div>
      )}
      <div data-kc-part="value" className="kc-kpi__value">
        {SKELETON_TEXT}
      </div>
      <div data-kc-part="meta" className="kc-kpi__meta">
        {SKELETON_TEXT}
      </div>
    </>
  ) : (
    <>
      {!stacked && (
        <div data-kc-part="label" className="kc-kpi__label" title={truncated ? label : undefined}>
          {label}
        </div>
      )}
      {isEmpty ? (
        <div data-kc-part="empty" className="kc-kpi__empty">
          {emptyText}
        </div>
      ) : (
        <div data-kc-part="value" className="kc-kpi__value">
          {valueText}
        </div>
      )}
      {sparkline && (
        <svg
          data-kc-part="spark"
          className="kc-kpi__spark"
          viewBox={`0 0 ${sparkline.width} ${sparkline.height}`}
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          {sparkArea && (
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop className="kc-kpi__spark-grad-start" offset="0" />
                <stop className="kc-kpi__spark-grad-end" offset="1" />
              </linearGradient>
            </defs>
          )}
          {sparkArea &&
            sparkline.areas.map((area, i) => (
              <path key={i} className="kc-kpi__spark-area" d={area} fill={`url(#${gradientId})`} />
            ))}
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
              r={stacked ? 3.5 : 2.5}
            />
          )}
        </svg>
      )}
      {!sparkline && reserveSlots && (
        <div data-kc-part="slot" className="kc-kpi__slot kc-kpi__slot--spark" aria-hidden="true" />
      )}
      {targetView && (
        <div
          data-kc-part="target"
          className={targetView.over ? 'kc-kpi__target kc-kpi__target--over' : 'kc-kpi__target'}
        >
          <div className="kc-kpi__target-track" aria-hidden="true">
            <div className="kc-kpi__target-bar" style={{ width: `${targetView.ratio * 100}%` }} />
          </div>
          {!stacked && <span className="kc-kpi__target-text">{targetView.text}</span>}
        </div>
      )}
      {!targetView && reserveSlots && (
        <div data-kc-part="slot" className="kc-kpi__slot kc-kpi__slot--target" aria-hidden="true" />
      )}
      {stacked && !isEmpty && hasStackedMeta && (
        <div data-kc-part="meta" className="kc-kpi__meta">
          {trendView && <Trend trend={trendView} />}
          {metaLine !== '' && (
            <span data-kc-part="caption" className="kc-kpi__subtext">
              {metaLine}
            </span>
          )}
        </div>
      )}
      {!stacked && !isEmpty && hasMeta && (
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
      {(hasFooter || reserveSlots) && (
        <div
          data-kc-part="footer"
          className={reserveSlots ? 'kc-kpi__footer kc-kpi__footer--reserved' : 'kc-kpi__footer'}
          aria-hidden={hasFooter ? undefined : 'true'}
        >
          {footer}
        </div>
      )}
    </>
  );

  return (
    <div
      className={classes.join(' ')}
      style={rootStyle}
      role={loading ? 'status' : 'group'}
      aria-busy={loading ? 'true' : undefined}
      aria-label={ariaLabel}
    >
      <div
        className={stacked ? 'kc-kpi__header' : 'kc-kpi__header kc-kpi__header--side'}
        data-kc-part={stacked ? 'header' : undefined}
      >
        {icon !== undefined && icon !== null && (
          <div data-kc-part="icon" className="kc-kpi__icon" aria-hidden="true">
            {icon}
          </div>
        )}
        {stacked && (
          <div data-kc-part="label" className="kc-kpi__label">
            {loading ? SKELETON_TEXT : label}
          </div>
        )}
      </div>
      <div className="kc-kpi__body">{body}</div>
    </div>
  );
}
