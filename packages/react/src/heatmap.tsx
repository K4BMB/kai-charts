import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import {
  applyHeatmapPreset,
  cohortToHeatmap,
  computeHeatmapLayout,
  createValueFormatter,
  edgeTooltipPlacement,
  moveHeatmapFocus,
  type ChartValue,
  type CohortMode,
  type CohortRow,
  type HeatmapCategory,
  type HeatmapCellView,
  type HeatmapColumnGroup,
  type HeatmapPreset,
  type HeatmapRowGroup,
  type HeatmapRowSort,
  type HeatmapRowView,
  type HeatmapScale,
  type HeatmapLayoutOptions,
  type TooltipRowsFn,
  type TooltipState,
  type TooltipTheme,
  type ValueFormat,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { ChartTable } from './chart-table';
import { useKaiChartsConfig, useThemedStyle } from './config';
import type { RenderEmpty, RenderTooltip } from './templates';
import { Tooltip } from './tooltip';

const EMPTY_LABELS: readonly string[] = [];
const EMPTY_DATA: readonly (readonly ChartValue[])[] = [];

/** Payload of `onCellClick`: input indices, the raw value and the category (categorical). */
export interface HeatmapCellEvent {
  row: number;
  col: number;
  value: number | null;
  rowLabel: string;
  colLabel: string;
  category: HeatmapCategory | null;
}

export interface HeatmapProps {
  rows?: readonly string[];
  columns?: readonly string[];
  /** `[row][col]`; `null` = no data. */
  data?: readonly (readonly ChartValue[])[];
  /**
   * Retention cohorts (v0.31, SCA §4): `rows`, `columns`, `data`, `counts`, `rowSubtitles` and
   * `structural` are derived through `cohortToHeatmap` and `preset="cohort"` is implied.
   */
  cohorts?: readonly CohortRow[];
  /** With `cohorts`: column labels (default «P0», «P1»…). */
  columnLabels?: readonly string[];
  /** With `cohorts`: how to read `values` — percentages (default) or counts (% of `size`). */
  mode?: CohortMode;
  /**
   * Named defaults applied where a prop is undefined. `cohort`: sequential scale anchored at
   * `[0, 100]`, percent with 0 decimals, `cellLabel`, no totals, surface → first palette color.
   */
  preset?: HeatmapPreset;
  /** Second, smaller line under each row label (`n = 128`), `[data-kc-part="row-subtitle"]`. */
  rowSubtitles?: readonly string[];
  /**
   * `[row][col]` flags of the cells empty by construction (cohort triangle): no fill, no text,
   * no tooltip, no click; the mirror table shows «—» (`.kc-heatmap__cell--structural`).
   */
  structural?: readonly (readonly boolean[])[];
  /** Default: `categorical` with `categories`, else `sequential`. */
  scale?: HeatmapScale;
  categories?: readonly HeatmapCategory[];
  colorScale?: { from: string; to: string } | { from: string; center: string; to: string };
  domain?: readonly [number, number];
  center?: number;
  valueFormat?: ValueFormat;
  /** Print the value inside the cell (sequential / diverging). */
  cellLabel?: boolean;
  rowTotals?: boolean;
  columnTotals?: boolean;
  rowGroups?: readonly HeatmapRowGroup[];
  /**
   * Column groups (R8), e.g. half-hour blocks under their hour: a header band over the column
   * labels (`.kc-heatmap__col-group`) and a divider at the first column of every group but the
   * first (`.kc-heatmap__col-divider`). Columns past the last group stay ungrouped.
   */
  columnGroups?: readonly HeatmapColumnGroup[];
  /** Tooltip text per cell. */
  details?: readonly (readonly (string | null)[])[];
  today?: number | null;
  partialFrom?: number | null;
  /** Sample size per cell; under `minCount` the cell is hatched and the tooltip says so. */
  counts?: readonly (readonly ChartValue[])[];
  minCount?: number;
  rowSort?: HeatmapRowSort;
  /** Numeric totals: `sum` (default) or `mean` (percentages). */
  totals?: 'sum' | 'mean';
  /** Long row labels wrap instead of being cut. */
  wrap?: boolean;
  /** Cell size in px (`--kc-heatmap-cell`). */
  cellSize?: number;
  showLegend?: boolean;
  showTable?: boolean;
  label?: string;
  loading?: boolean;
  emptyText?: string;
  locale?: string;
  tooltipTheme?: TooltipTheme;
  tooltipRows?: TooltipRowsFn;
  renderEmpty?: RenderEmpty;
  renderTooltip?: RenderTooltip;
  /** Header of the row-label column in the mirror table. */
  rowHeader?: string;
  /** Click, Enter or Space on a cell. */
  onCellClick?: (event: HeatmapCellEvent) => void;
  className?: string;
  style?: CSSProperties;
}

/**
 * Heatmap: a matrix of rows × columns. Categorical (traffic lights with a symbol per category),
 * sequential or diverging (a gradient with its legend). The label column sticks while the matrix
 * scrolls sideways; Tab enters the matrix and the arrows move the active cell (roving tabindex);
 * Enter or Space emit `onCellClick`. Same DOM as the Angular `kc-heatmap`.
 */
export function Heatmap({
  rows: rowsProp,
  columns: columnsProp,
  data: dataProp,
  cohorts,
  columnLabels,
  mode,
  preset: presetProp,
  rowSubtitles: rowSubtitlesProp,
  structural: structuralProp,
  scale,
  categories,
  colorScale,
  domain,
  center,
  valueFormat,
  cellLabel,
  rowTotals,
  columnTotals,
  rowGroups,
  columnGroups,
  details,
  today,
  partialFrom,
  counts: countsProp,
  minCount,
  rowSort = 'none',
  totals = 'sum',
  wrap = false,
  cellSize,
  showLegend = true,
  showTable = false,
  label = '',
  loading = false,
  emptyText,
  locale,
  tooltipTheme: tooltipThemeProp,
  tooltipRows,
  renderEmpty,
  renderTooltip,
  rowHeader = '',
  onCellClick,
  className,
  style: styleProp,
}: HeatmapProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  const rootRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [active, setActive] = useState({ row: 0, col: 0 });

  // `cohorts` derive every matrix input (SCA §4); the explicit props win when both are given.
  const derived = useMemo(
    () =>
      cohorts
        ? cohortToHeatmap(cohorts, {
            mode,
            columnLabels,
            texts: { cohortSize: config.texts.cohortSize, cohortPeriod: config.texts.cohortPeriod },
          })
        : null,
    [cohorts, mode, columnLabels, config.texts],
  );
  const rows = rowsProp ?? derived?.rows ?? EMPTY_LABELS;
  const columns = columnsProp ?? derived?.columns ?? EMPTY_LABELS;
  const data = dataProp ?? derived?.data ?? EMPTY_DATA;
  const counts = countsProp ?? derived?.counts;
  const rowSubtitles = rowSubtitlesProp ?? derived?.rowSubtitles;
  const structural = structuralProp ?? derived?.structural;
  const preset = presetProp ?? (cohorts ? 'cohort' : undefined);
  // Without a preset the historic defaults apply; a preset fills in only what is undefined.
  const cellLabelOpt = cellLabel ?? (preset ? undefined : false);
  const rowTotalsOpt = rowTotals ?? (preset ? undefined : false);
  const columnTotalsOpt = columnTotals ?? (preset ? undefined : false);

  const formatter = useMemo(
    () => createValueFormatter(locale ?? config.locale, valueFormat),
    [locale, config.locale, valueFormat],
  );
  // Options with the preset defaults filled in: the renderer reads totals and format from here.
  const options = useMemo(
    (): Required<Pick<HeatmapLayoutOptions, 'rowTotals' | 'columnTotals' | 'format'>> &
      HeatmapLayoutOptions =>
      applyHeatmapPreset({
        rows,
        columns,
        data,
        preset,
        rowSubtitles,
        structural,
        scale,
        categories,
        colorScale,
        domain,
        center,
        // A preset brings its own format unless the caller asked for one.
        format: preset && valueFormat === undefined ? undefined : formatter,
        cellLabel: cellLabelOpt,
        rowTotals: rowTotalsOpt,
        columnTotals: columnTotalsOpt,
        rowGroups,
        columnGroups,
        cellSize,
        details,
        today,
        partialFrom,
        counts,
        minCount,
        rowSort,
        totals,
        texts: {
          lowCount: config.texts.lowCount,
          noData: config.texts.noData,
          partialLabel: config.texts.partialLabel,
          countOf: config.texts.countOf,
        },
      }) as Required<Pick<HeatmapLayoutOptions, 'rowTotals' | 'columnTotals' | 'format'>> &
        HeatmapLayoutOptions,
    [
      rows,
      columns,
      data,
      preset,
      rowSubtitles,
      structural,
      valueFormat,
      scale,
      categories,
      colorScale,
      domain,
      center,
      formatter,
      cellLabelOpt,
      rowTotalsOpt,
      columnTotalsOpt,
      rowGroups,
      columnGroups,
      cellSize,
      details,
      today,
      partialFrom,
      counts,
      minCount,
      rowSort,
      totals,
      config.texts,
    ],
  );
  const layout = useMemo(() => computeHeatmapLayout(options), [options]);
  const rowTotalsOn = options.rowTotals === true;
  const columnTotalsOn = options.columnTotals === true;
  const cellFormat = options.format ?? formatter;

  const tableFormat = useMemo(() => {
    if (layout.scale !== 'categorical') return cellFormat;
    const byValue = new Map((categories ?? []).map((c) => [c.value, c.label]));
    return (v: number) => byValue.get(v) ?? cellFormat(v);
  }, [layout.scale, categories, cellFormat]);

  const lowCountLegend = useMemo(() => {
    const sample = config.texts.lowCount(0);
    const inside = /\(([^)]*)\)/.exec(sample)?.[1] ?? sample;
    return minCount === undefined ? inside : `${inside} (n < ${minCount})`;
  }, [config.texts, minCount]);

  const light = (cell: HeatmapCellView) => {
    if (cell.category || cell.value === null) return false;
    const t = (cell.value - layout.domain[0]) / (layout.domain[1] - layout.domain[0]);
    return layout.scale === 'diverging' ? Math.abs(t - 0.5) < 0.25 : t < 0.5;
  };
  const show = (cell: HeatmapCellView, target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    const plot = rootRef.current?.querySelector<HTMLElement>('.kc-plot');
    const rect = el?.getBoundingClientRect();
    const base = plot?.getBoundingClientRect();
    if (!rect || !base) return;
    const x = rect.left - base.left + rect.width / 2;
    const y = rect.top - base.top;
    setTooltip({
      x,
      y,
      placement: edgeTooltipPlacement(x, base.width),
      title: `${rows[cell.row]} · ${columns[cell.col]}`,
      rows: [
        {
          name: config.texts.valueHeader,
          value: cell.empty ? config.texts.noData : cell.valueText,
          color: cell.fill ?? undefined,
          active: true,
        },
        ...cell.tooltipRows.map((t) => ({ name: t.name || '', value: t.value })),
      ],
      index: cell.col,
    });
  };
  const activate = (cell: HeatmapCellView) =>
    onCellClick?.({
      row: cell.row,
      col: cell.col,
      value: cell.value,
      rowLabel: rows[cell.row],
      colLabel: columns[cell.col],
      category: cell.category,
    });
  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    r: number,
    c: number,
    cell: HeatmapCellView,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(cell);
      return;
    }
    if (event.key === 'Escape') {
      setTooltip(null);
      return;
    }
    const next = moveHeatmapFocus(layout.rows.length, layout.columns.length, r, c, event.key);
    if (next.row === r && next.col === c) {
      if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End')
        event.preventDefault();
      return;
    }
    event.preventDefault();
    setActive(next);
    rootRef.current
      ?.querySelector<HTMLButtonElement>(
        `.kc-heatmap__cell[data-r="${next.row}"][data-c="${next.col}"]`,
      )
      ?.focus();
  };

  const span = 1 + columns.length + (rowTotalsOn ? 1 : 0);
  const rootClasses = ['kc-chart', 'kc-heatmap'];
  if (wrap) rootClasses.push('kc-heatmap--wrap');
  if (className) rootClasses.push(className);
  const plotStyle = cellSize
    ? ({ '--kc-heatmap-cell': `${cellSize}px` } as CSSProperties)
    : undefined;

  const renderRow = (row: HeatmapRowView, r: number) => (
    <tr key={row.key}>
      <th data-kc-part="row-header" className="kc-heatmap__row-label" scope="row" title={row.label}>
        {row.label}
        {row.subtitle !== null && (
          <span data-kc-part="row-subtitle" className="kc-heatmap__row-subtitle">
            {row.subtitle}
          </span>
        )}
      </th>
      {row.cells.map((cell, c) => {
        const isActive = active.row === r && active.col === c;
        if (cell.structural) {
          // Empty by construction: no fill, no tooltip, no click; not in the roving tabindex.
          const structuralCls = ['kc-heatmap__cell', 'kc-heatmap__cell--structural'];
          if (layout.columns[c]?.groupStart) structuralCls.push('kc-heatmap__col-divider');
          return (
            <td key={cell.key}>
              <span
                data-kc-part="cell"
                className={structuralCls.join(' ')}
                data-r={r}
                data-c={c}
                data-row={cell.row}
                data-col={cell.col}
                aria-hidden="true"
              ></span>
            </td>
          );
        }
        const cls = ['kc-heatmap__cell', 'kc-heatmap__cell--clickable'];
        if (cell.empty) cls.push('kc-heatmap__cell--empty');
        if (cell.partial) cls.push('kc-heatmap__cell--partial');
        if (cell.lowCount) cls.push('kc-heatmap__cell--low');
        if (cell.today) cls.push('kc-heatmap__cell--today');
        if (light(cell)) cls.push('kc-heatmap__cell--light');
        if (isActive) cls.push('kc-heatmap__cell--active');
        if (layout.columns[c]?.groupStart) cls.push('kc-heatmap__col-divider');
        return (
          <td key={cell.key}>
            <button
              type="button"
              data-kc-part="cell"
              className={cls.join(' ')}
              style={cell.fill ? { background: cell.fill } : undefined}
              tabIndex={isActive ? 0 : -1}
              data-r={r}
              data-c={c}
              data-row={cell.row}
              data-col={cell.col}
              aria-label={cell.ariaLabel}
              onMouseEnter={(e) => show(cell, e.currentTarget)}
              onMouseLeave={() => setTooltip(null)}
              onFocus={(e) => {
                setActive({ row: r, col: c });
                show(cell, e.currentTarget);
              }}
              onBlur={() => setTooltip(null)}
              onClick={() => activate(cell)}
              onKeyDown={(e) => onKeyDown(e, r, c, cell)}
            >
              {cell.text}
            </button>
          </td>
        );
      })}
      {rowTotalsOn && (
        <td data-kc-part="row-total" className="kc-heatmap__total">
          {row.total}
        </td>
      )}
    </tr>
  );

  let content;
  if (loading) content = <ChartState kind="loading" height={240} text={config.loadingText} />;
  else if (rows.length === 0 || columns.length === 0)
    content = (
      <ChartState
        kind="empty"
        height={240}
        text={emptyText ?? config.emptyText}
        renderEmpty={renderEmpty}
      />
    );
  else {
    const l = layout;
    const lastGroup = l.columnGroups?.[l.columnGroups.length - 1];
    /** Columns after the last group: one blank header over them. */
    const ungrouped = lastGroup ? columns.length - lastGroup.to - 1 : 0;
    content = (
      <>
        <div data-kc-part="plot" className="kc-plot" style={plotStyle}>
          <div data-kc-part="scroll" className="kc-heatmap__scroll">
            <table className="kc-heatmap__table" role="grid" aria-label={label || undefined}>
              <thead>
                {l.columnGroups && (
                  <tr>
                    <th className="kc-heatmap__row-label" scope="col"></th>
                    {l.columnGroups.map((group) => (
                      <th
                        key={group.key}
                        data-kc-part="column-group"
                        className="kc-heatmap__col-group"
                        scope="colgroup"
                        colSpan={group.columns}
                        title={group.label}
                      >
                        {group.label}
                      </th>
                    ))}
                    {ungrouped > 0 && <th scope="col" colSpan={ungrouped}></th>}
                    {rowTotalsOn && <th scope="col"></th>}
                  </tr>
                )}
                <tr>
                  <th className="kc-heatmap__row-label" scope="col"></th>
                  {l.columns.map((col) => (
                    <th
                      key={col.key}
                      data-kc-part="column-header"
                      className={
                        col.today
                          ? 'kc-heatmap__col-label kc-heatmap__col-label--today'
                          : 'kc-heatmap__col-label'
                      }
                      scope="col"
                      aria-label={
                        col.today ? `${col.label} (${config.texts.todayLabel})` : undefined
                      }
                    >
                      {col.label}
                    </th>
                  ))}
                  {rowTotalsOn && <th scope="col"></th>}
                </tr>
              </thead>
              <tbody>
                {l.groups
                  ? l.groups.map((group) => [
                      group.label ? (
                        <tr
                          key={group.key}
                          className="kc-heatmap__group"
                          data-kc-part="group-header"
                        >
                          <th scope="rowgroup" colSpan={span}>
                            {group.label}
                          </th>
                        </tr>
                      ) : null,
                      ...group.rows.map((row) => renderRow(row, l.rows.indexOf(row))),
                    ])
                  : l.rows.map((row, r) => renderRow(row, r))}
              </tbody>
              {columnTotalsOn && (
                <tfoot>
                  <tr>
                    <th className="kc-heatmap__row-label" scope="row"></th>
                    {l.columns.map((col) => (
                      <td
                        key={col.key}
                        data-kc-part="column-total"
                        className="kc-heatmap__col-total"
                      >
                        {col.total}
                      </td>
                    ))}
                    {rowTotalsOn && <td></td>}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {showLegend && l.legend && (
          <ul data-kc-part="legend" className="kc-heatmap__legend" aria-hidden="true">
            {l.legend.map((item) => (
              <li key={item.key} data-kc-part="legend-item" className="kc-heatmap__legend-item">
                <span
                  data-kc-part="legend-marker"
                  className="kc-heatmap__legend-swatch"
                  style={{ background: item.color }}
                >
                  {item.symbol}
                </span>
                {item.label}
              </li>
            ))}
            {l.hasPartial && (
              <li data-kc-part="legend-item" className="kc-heatmap__legend-item">
                <span className="kc-heatmap__legend-swatch kc-heatmap__legend-swatch--partial"></span>
                {config.texts.partialLabel}
              </li>
            )}
          </ul>
        )}
        {showLegend && l.gradient && (
          <div data-kc-part="legend" className="kc-heatmap__gradient" aria-hidden="true">
            <span>{l.gradient.minText}</span>
            <span
              className="kc-heatmap__gradient-bar"
              style={{
                background: l.gradient.center
                  ? `linear-gradient(90deg, ${l.gradient.from}, ${l.gradient.center}, ${l.gradient.to})`
                  : `linear-gradient(90deg, ${l.gradient.from}, ${l.gradient.to})`,
              }}
            ></span>
            <span>{l.gradient.maxText}</span>
            {l.hasLowCount && (
              <span className="kc-heatmap__legend-item">
                <span className="kc-heatmap__legend-swatch kc-heatmap__legend-swatch--partial"></span>
                {lowCountLegend}
              </span>
            )}
          </div>
        )}
        {showTable && (
          <ChartTable
            categories={l.rows.map((r) => r.label)}
            series={l.columns.map((c) => ({
              name: c.label,
              data: l.rows.map((r) => r.cells[c.index].value),
            }))}
            format={tableFormat}
            caption={label}
            categoryHeader={rowHeader}
          />
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClasses.join(' ')} style={style}>
      {content}
    </div>
  );
}
