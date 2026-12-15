import { useMemo, type CSSProperties, type KeyboardEvent } from 'react';
import {
  type BarFill,
  type BarGradient,
  buildProgressRows,
  createValueFormatter,
  type ProgressItem,
  type ValueFormat,
  type ListValueColor,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig, useThemedStyle, withTokens } from './config';
import type { RenderEmpty } from './templates';

export interface ProgressListProps {
  /** Rows: `{ label, value, max?, tone?, color?, caption?, valueText? }`. */
  items?: readonly ProgressItem[];
  /** List maximum (defaults to the largest value, or each row's own `max`). */
  max?: number;
  /** Print the formatted value at the right of each label. */
  showValues?: boolean;
  /** `gradient`: each bar from light (its start) to its full color (its end). */
  barFill?: BarFill;
  /** Opacities of the gradient start and end (default `0.35` → `1`). */
  gradient?: Pick<BarGradient, 'from' | 'to'>;
  /** `row` (default): the value in the color of its row; `text`: the text color. */
  valueColor?: ListValueColor;
  /** Height of the bar track, px (`--kc-list-track-height`; 6). */
  trackHeight?: number;
  /** Corner radius of the bar track, px (`--kc-list-track-radius`; fully round). */
  trackRadius?: number;
  /** Font size of the label, px (`--kc-list-label-size`). */
  labelSize?: number;
  /** Font size of the value, px (`--kc-list-value-size`). */
  valueSize?: number;
  /** Font size of the second line (`sublabel` / `caption`), px (`--kc-list-sublabel-size`). */
  sublabelSize?: number;
  /** Lines between rows (default `true`). */
  dividers?: boolean;
  /** Vertical space between two rows, px (`--kc-list-row-gap`; 16). */
  rowGapPx?: number;
  /** Name of the row goals (`target`) in aria labels and the mark's title. Default `Meta`. */
  targetLabel?: string;
  /** Name of the projection at the close (`projected`). Default `Proyectado`. */
  projectedLabel?: string;
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  valueFormat?: ValueFormat;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Accessible name of the list. */
  label?: string;
  /** Replace the rows by a skeleton with `aria-busy`. */
  loading?: boolean;
  /** Empty-state text (defaults to the provider config). */
  emptyText?: string;
  /** Called on click, Enter or Space over a row; rows are focusable only when provided. */
  onItemClick?: (item: ProgressItem, index: number) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-progress`). */
  /** Replaces the empty placeholder text (the box and role stay). */
  renderEmpty?: RenderEmpty;
  className?: string;
  style?: CSSProperties;
}

const ROW_HEIGHT = 56;

/**
 * Progress list: one bar per row with a traffic-light tone decided by the presenter. All
 * widths, colors and texts come from `buildProgressRows` in `kai-charts-core`; same DOM as the
 * Angular `kc-progress-list`.
 *
 * ```tsx
 * <ProgressList items={density} label="Densidad de atención" onItemClick={open} />
 * ```
 */
export function ProgressList({
  items = [],
  max,
  showValues = true,
  targetLabel: targetLabelProp,
  barFill: barFillProp,
  gradient,
  valueColor = 'row',
  trackHeight,
  trackRadius,
  labelSize,
  valueSize,
  sublabelSize,
  dividers = true,
  rowGapPx,
  projectedLabel: projectedLabelProp,
  valueFormat,
  locale,
  label = '',
  loading = false,
  emptyText,
  onItemClick,
  renderEmpty,
  className,
  style: styleProp,
}: ProgressListProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  // Theme defaults (`provideKaiCharts({ theme })`); the prop wins.
  const barFill = barFillProp ?? config.theme.barFill ?? 'solid';
  const targetLabel = targetLabelProp ?? config.texts.targetLabel;
  const projectedLabel = projectedLabelProp ?? config.texts.projectedLabel;
  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const rows = useMemo(
    () => buildProgressRows(items, formatter, max, { targetLabel, projectedLabel }),
    [items, formatter, max, targetLabel, projectedLabel],
  );

  const clickable = onItemClick !== undefined;
  const activate = (index: number, event?: KeyboardEvent<HTMLLIElement>) => {
    event?.preventDefault();
    const item = items[index];
    if (item !== undefined) onItemClick?.(item, index);
  };
  const onRowKeyDown = (index: number, event: KeyboardEvent<HTMLLIElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(index, event);
  };

  const rootClasses = ['kc-chart', 'kc-progress'];
  if (barFill === 'gradient') rootClasses.push('kc-progress--gradient');
  if (valueColor === 'text') rootClasses.push('kc-progress--value-text');
  if (!dividers) rootClasses.push('kc-progress--no-dividers');
  if (className) rootClasses.push(className);
  const rootClass = rootClasses.join(' ');
  const rootStyle = withTokens(gradientStyle(style, gradient), [
    ['--kc-list-track-height', trackHeight, 'px'],
    ['--kc-list-track-radius', trackRadius, 'px'],
    ['--kc-list-label-size', labelSize, 'px'],
    ['--kc-list-value-size', valueSize, 'px'],
    ['--kc-list-sublabel-size', sublabelSize, 'px'],
    ['--kc-list-row-gap', rowGapPx, 'px'],
  ]);
  const showList = !loading && rows.length > 0;
  let content;
  if (loading) {
    content = (
      <ChartState
        kind="loading"
        height={items.length * ROW_HEIGHT || 160}
        text={config.loadingText}
      />
    );
  } else if (!showList) {
    content = (
      <ChartState
        kind="empty"
        renderEmpty={renderEmpty}
        height={120}
        text={emptyText ?? config.emptyText}
      />
    );
  } else {
    content = rows.map((row, index) => (
      <li
        key={index}
        data-kc-part="item"
        className={
          clickable
            ? `kc-progress__item kc-tone--${row.tone} kc-progress__item--clickable`
            : `kc-progress__item kc-tone--${row.tone}`
        }
        style={{ '--kc-row-color': row.color } as CSSProperties}
        tabIndex={clickable ? 0 : undefined}
        aria-label={row.ariaLabel}
        onClick={clickable ? () => activate(index) : undefined}
        onKeyDown={clickable ? (event) => onRowKeyDown(index, event) : undefined}
      >
        <div className="kc-progress__head">
          <span className="kc-progress__dot" aria-hidden="true" />
          <span data-kc-part="label" className="kc-progress__label">
            {row.label}
          </span>
          {showValues && (
            <span data-kc-part="value" className="kc-progress__value">
              {row.valueText}
            </span>
          )}
        </div>
        <div
          data-kc-part="track"
          className={
            row.targetPercent === undefined
              ? 'kc-progress__track'
              : 'kc-progress__track kc-progress__track--target'
          }
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={row.max}
          aria-valuenow={row.value}
          aria-label={row.ariaLabel}
        >
          <div
            data-kc-part="bar"
            className="kc-progress__bar"
            style={{ width: `${row.percent}%` }}
          />
          {row.projectedPercent !== undefined && (
            <div
              data-kc-part="projected"
              className="kc-progress__projected"
              style={{ left: `${row.percent}%`, width: `${row.projectedWidth}%` }}
              title={row.projectedText}
            />
          )}
          {row.targetPercent !== undefined && (
            <span
              data-kc-part="target"
              className="kc-progress__target"
              style={{ left: `${row.targetPercent}%` }}
              title={row.targetText}
            />
          )}
        </div>
        {row.caption && (
          <div data-kc-part="caption" className="kc-progress__caption">
            {row.caption}
          </div>
        )}
      </li>
    ));
  }

  return (
    <ul
      className={rootClass}
      style={rootStyle}
      role={showList ? 'list' : undefined}
      aria-label={label || undefined}
    >
      {content}
    </ul>
  );
}

/** The root style plus the gradient opacities as custom properties (only those given). */
function gradientStyle(
  style: CSSProperties | undefined,
  gradient: Pick<BarGradient, 'from' | 'to'> | undefined,
): CSSProperties | undefined {
  if (gradient?.from == null && gradient?.to == null) return style;
  return {
    ...style,
    ...(gradient.from != null ? { '--kc-gradient-from-opacity': gradient.from } : {}),
    ...(gradient.to != null ? { '--kc-gradient-to-opacity': gradient.to } : {}),
  } as CSSProperties;
}
