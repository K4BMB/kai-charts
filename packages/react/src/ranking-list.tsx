import { useMemo, type CSSProperties, type KeyboardEvent } from 'react';
import {
  type BarFill,
  type BarGradient,
  buildRankingRows,
  createValueFormatter,
  type RankingItem,
  type RankingRowView,
  type RankingSort,
  type ValueFormat,
  type ListValueColor,
  type RankStyle,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig, useThemedStyle, withTokens } from './config';
import type { RenderEmpty } from './templates';

export interface RankingListProps {
  /** Entries: `{ id?, label, sublabel?, value, color? }`. */
  items?: readonly RankingItem[];
  /** Keep only the first N rows after sorting (Top N). */
  limit?: number;
  /** `desc` by default; `none` keeps the order of `items`. */
  sort?: RankingSort;
  /** Proportional bar under each row (relative to the first one). */
  showBars?: boolean;
  /** Rank badge at the left of each row. */
  showRank?: boolean;
  /** `gradient`: each bar from light (its start) to its full color (its end). */
  barFill?: BarFill;
  /** Opacities of the gradient start and end (default `0.35` → `1`). */
  gradient?: Pick<BarGradient, 'from' | 'to'>;
  /** `circle` (default): the rank in a circle, the first one filled; `plain`: the number alone; `none`: no rank. */
  rankStyle?: RankStyle;
  /** Side of the rank circle, px (`--kc-rank-size`; 24). */
  rankSize?: number;
  /** Fill of the first rank (`--kc-rank-first-bg`; the row color). */
  rankFirstColor?: string;
  /** Number and border of the other ranks (`--kc-rank-color`; the row color). */
  rankColor?: string;
  /** Background of the other ranks (`--kc-rank-bg`; the row color at 10 %). */
  rankSurface?: string;
  /** `row`: the value in the color of its row; `text` (default): the text color. */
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
  /** Name of the item goals (`target`) in aria labels and the mark's title. Default `Meta`. */
  targetLabel?: string;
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
  /**
   * Called on click, Enter or Space over a row with the ORIGINAL item (matched by `id`, or by
   * `label` when there is no id) and its index in `items` (not the rendered position: the list
   * may be sorted and limited). Rows are focusable only when provided.
   */
  onItemClick?: (item: RankingItem, index: number) => void;
  /** Item used as a filter (C18): the others fade (`kc-dim`). `onSelectedIndexChange` gets the next value on click/Esc. */
  selectedIndex?: number | null;
  onSelectedIndexChange?: (index: number | null) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-ranking`). */
  /** Replaces the empty placeholder text (the box and role stay). */
  renderEmpty?: RenderEmpty;
  className?: string;
  style?: CSSProperties;
}

const ROW_HEIGHT = 52;

/**
 * Ranking list (Top N): rank badge, label, optional sublabel, formatted value and a bar
 * proportional to the first row. Sorting, limiting and widths come from `buildRankingRows` in
 * `kai-charts-core`; same DOM as the Angular `kc-ranking-list`.
 *
 * ```tsx
 * <RankingList items={citizensByState} limit={5} label="Ciudadanos atendidos por estado" />
 * ```
 */
export function RankingList({
  items = [],
  limit,
  sort = 'desc',
  showBars = true,
  showRank = true,
  targetLabel: targetLabelProp,
  barFill: barFillProp,
  gradient,
  rankStyle = 'circle',
  rankSize,
  rankFirstColor,
  rankColor,
  rankSurface,
  valueColor = 'text',
  trackHeight,
  trackRadius,
  labelSize,
  valueSize,
  sublabelSize,
  dividers = true,
  rowGapPx,
  valueFormat,
  locale,
  label = '',
  loading = false,
  emptyText,
  onItemClick,
  selectedIndex = null,
  onSelectedIndexChange,
  renderEmpty,
  className,
  style: styleProp,
}: RankingListProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  // Theme defaults (`provideKaiCharts({ theme })`); the prop wins.
  const barFill = barFillProp ?? config.theme.barFill ?? 'solid';
  const targetLabel = targetLabelProp ?? config.texts.targetLabel;
  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const rows = useMemo(
    () => buildRankingRows(items, formatter, { limit, sort, targetLabel }),
    [items, formatter, limit, sort, targetLabel],
  );

  const clickable = onItemClick !== undefined || onSelectedIndexChange !== undefined;
  const indexOf = (row: RankingRowView) =>
    items.findIndex((item) => (item.id ?? item.label) === row.id);
  const isDim = (row: RankingRowView) =>
    selectedIndex !== null && selectedIndex !== undefined && selectedIndex !== indexOf(row);
  const onRootKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
    if (event.key !== 'Escape' || selectedIndex === null || selectedIndex === undefined) return;
    event.preventDefault();
    onSelectedIndexChange?.(null);
  };
  const activate = (row: RankingRowView, event?: KeyboardEvent<HTMLLIElement>) => {
    event?.preventDefault();
    const index = items.findIndex((candidate) => (candidate.id ?? candidate.label) === row.id);
    if (index >= 0) {
      onItemClick?.(items[index], index);
      onSelectedIndexChange?.(selectedIndex === index ? null : index);
    }
  };
  const onRowKeyDown = (row: RankingRowView, event: KeyboardEvent<HTMLLIElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(row, event);
  };

  const rootClasses = ['kc-chart', 'kc-ranking'];
  if (barFill === 'gradient') rootClasses.push('kc-ranking--gradient');
  if (rankStyle === 'plain') rootClasses.push('kc-ranking--rank-plain');
  if (valueColor === 'row') rootClasses.push('kc-ranking--value-row');
  if (!dividers) rootClasses.push('kc-ranking--no-dividers');
  if (className) rootClasses.push(className);
  const rootClass = rootClasses.join(' ');
  const rootStyle = withTokens(gradientStyle(style, gradient), [
    ['--kc-list-track-height', trackHeight, 'px'],
    ['--kc-list-track-radius', trackRadius, 'px'],
    ['--kc-list-label-size', labelSize, 'px'],
    ['--kc-list-value-size', valueSize, 'px'],
    ['--kc-list-sublabel-size', sublabelSize, 'px'],
    ['--kc-list-row-gap', rowGapPx, 'px'],
    ['--kc-rank-size', rankSize, 'px'],
    ['--kc-rank-first-bg', rankFirstColor],
    ['--kc-rank-color', rankColor],
    ['--kc-rank-bg', rankSurface],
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
    content = rows.map((row) => {
      const classes = ['kc-ranking__item'];
      if (row.rank === 1) classes.push('kc-ranking__item--first');
      if (isDim(row)) classes.push('kc-dim');
      if (clickable) classes.push('kc-ranking__item--clickable');
      return (
        <li
          key={row.id}
          data-kc-part="item"
          className={classes.join(' ')}
          style={{ '--kc-row-color': row.color } as CSSProperties}
          tabIndex={clickable ? 0 : undefined}
          aria-label={row.ariaLabel}
          onClick={clickable ? () => activate(row) : undefined}
          onKeyDown={clickable ? (event) => onRowKeyDown(row, event) : undefined}
        >
          {showRank && rankStyle !== 'none' && (
            <span data-kc-part="rank" className="kc-ranking__rank" aria-hidden="true">
              {row.rank}
            </span>
          )}
          <div className="kc-ranking__body">
            <div className="kc-ranking__head">
              <span data-kc-part="label" className="kc-ranking__label">
                {row.label}
              </span>
              {row.sublabel && (
                <span data-kc-part="sublabel" className="kc-ranking__sublabel">
                  {row.sublabel}
                </span>
              )}
              <span data-kc-part="value" className="kc-ranking__value">
                {row.valueText}
              </span>
            </div>
            {showBars && (
              <div
                data-kc-part="track"
                className={
                  row.targetPercent === undefined
                    ? 'kc-ranking__track'
                    : 'kc-ranking__track kc-ranking__track--target'
                }
                aria-hidden="true"
              >
                <div
                  data-kc-part="bar"
                  className="kc-ranking__bar"
                  style={{ width: `${row.percent}%` }}
                />
                {row.targetPercent !== undefined && (
                  <span
                    data-kc-part="target"
                    className="kc-ranking__target"
                    style={{ left: `${row.targetPercent}%` }}
                    title={row.targetText}
                  />
                )}
              </div>
            )}
          </div>
        </li>
      );
    });
  }

  return (
    <ol
      className={rootClass}
      onKeyDown={onRootKeyDown}
      style={rootStyle}
      role={showList ? 'list' : undefined}
      aria-label={label || undefined}
    >
      {content}
    </ol>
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
