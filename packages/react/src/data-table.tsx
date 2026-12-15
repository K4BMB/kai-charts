import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  buildDataTableModel,
  dataTableCsv,
  dataTableExportEvent,
  resolveStickyColumns,
  stickyColumnOffsets,
  type DataTableCsvDecimal,
  type DataTableCsvDelimiter,
  type DataTableCsvPreset,
  type DataTableExportEvent,
  nextDataTableSort,
  type DataTableCellView,
  type DataTableColumn,
  type DataTableHeaderView,
  type DataTableRow,
  type DataTableRowView,
  type DataTableSort,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig } from './config';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Payload of `onSortChange`: the column and its new direction (`null` = back to input order). */
export interface DataTableSortChangeEvent {
  key: string;
  direction: 'asc' | 'desc' | null;
}

export interface DataTableProps {
  /** Typed columns: `{ key, header, type?, currency?, currencyKey?, decimals?, total?, … }`. */
  columns?: readonly DataTableColumn[];
  /** One object per row; cells are read through `column.key`. */
  rows?: readonly DataTableRow[];
  /**
   * `'auto'` sums the `total: true` money/number columns over ALL rows (every page); a record
   * gives the values; `null` hides the totals row.
   */
  totals?: 'auto' | Readonly<Record<string, number>> | null;
  /** Header click cycles asc → desc → input order (internal state, reported by `onSortChange`). */
  sortable?: boolean;
  /** Rows per page; `null` = no paging. The page goes back to the first one on every sort. */
  pageSize?: number | null;
  /** Header and totals stick while the grid scrolls inside its box. */
  stickyHeader?: boolean;
  /** How many columns, from the left (order of `columns`), stay fixed when scrolling sideways. */
  stickyColumns?: number;
  /** Tighter cell padding. */
  dense?: boolean;
  /** Text of the body row when there are no rows (defaults to the provider config). */
  emptyText?: string;
  /** Shows the export button; `.csv` is appended when missing. */
  exportFileName?: string | null;
  /** Text of the export button. */
  exportLabel?: string;
  /** `excel-es` = `;` and `,`, the CSV Excel opens split into columns in Spanish locales. */
  exportPreset?: DataTableCsvPreset;
  /** Field separator (default: the preset's). */
  exportDelimiter?: DataTableCsvDelimiter;
  /** Decimal mark (default: the preset's). */
  exportDecimal?: DataTableCsvDecimal;
  /** `event`: the button calls `onExportRequest` and the app builds its own file. */
  exportMode?: 'download' | 'event';
  /** With `exportMode="event"`: columns and every row in the visible order, for the app's file. */
  onExportRequest?: (event: DataTableExportEvent) => void;
  /** First cell of the totals row when that column is not totalled. */
  totalLabel?: string;
  /** Text printed instead of the `Intl` symbol of a currency, e.g. `{ VES: 'Bs' }`. */
  currencyLabels?: Readonly<Record<string, string>>;
  /** Row field used as React key and `data-key` (falls back to the row index). */
  rowKey?: string;
  /** Visible `<caption>` of the table. */
  caption?: string;
  /** Accessible name of the table when there is no caption. */
  label?: string;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Replace the table by a skeleton with `aria-busy`. */
  loading?: boolean;
  /**
   * Called on click, Enter or Space over a row with the ORIGINAL row and its index in `rows`
   * (not the rendered position). Rows are focusable and get `--clickable` only when provided.
   */
  onRowClick?: (row: DataTableRow, index: number) => void;
  /** Called after a header click with the new sort. */
  onSortChange?: (event: DataTableSortChangeEvent) => void;
  /** Called by the pager with the new page, 1-based. */
  onPageChange?: (page: number) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-data-table`). */
  className?: string;
  style?: CSSProperties;
}

const ROW_HEIGHT = 36;
const SORT_GLYPH = { asc: '▴', desc: '▾' } as const;
const NO_COLUMNS: readonly DataTableColumn[] = [];
const NO_ROWS: readonly DataTableRow[] = [];

function cellClass(cell: DataTableCellView, withEmpty: boolean): string {
  const classes = ['kc-data-table__cell', `kc-align--${cell.align}`];
  if (cell.negative) classes.push('kc-data-table__cell--negative');
  if (withEmpty && cell.empty) classes.push('kc-data-table__cell--empty');
  if (cell.wrap) classes.push('kc-data-table__cell--wrap');
  return classes.join(' ');
}

/** Downloads `csv` as a UTF-8 file with BOM (Excel reads the accents) through a temporary link. */
function downloadCsv(csv: string, fileName: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = /\.csv$/i.test(fileName) ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Accounting grid: typed columns (`number`, `money` per row currency, `percent`, `date`,
 * `badge`), totals row, sort by any column (asc → desc → input order), paging and CSV export.
 * Every value is formatted by `buildDataTableModel` of `kai-charts-core`; missing values read
 * `—`, never `0`. Sort and page are internal state; `onSortChange` / `onPageChange` report
 * them. Same DOM as the Angular `kc-data-table`.
 *
 * ```tsx
 * <DataTable columns={columns} rows={trips} pageSize={10} exportFileName="viajes"
 *   onRowClick={(row) => open(row)} />
 * ```
 */
export function DataTable({
  columns = NO_COLUMNS,
  rows = NO_ROWS,
  totals = 'auto',
  sortable = true,
  pageSize = 25,
  stickyHeader = true,
  stickyColumns = 0,
  exportPreset = 'rfc4180',
  exportDelimiter,
  exportDecimal,
  exportMode = 'download',
  onExportRequest,
  dense = false,
  emptyText,
  exportFileName = null,
  exportLabel: exportLabelProp,
  totalLabel: totalLabelProp,
  currencyLabels,
  rowKey = 'id',
  caption = '',
  label = '',
  locale,
  loading = false,
  onRowClick,
  onSortChange,
  onPageChange,
  className,
  style,
}: DataTableProps) {
  const config = useKaiChartsConfig();
  const exportLabel = exportLabelProp ?? config.texts.exportLabel;
  const totalLabel = totalLabelProp ?? config.texts.totalLabel;
  const resolvedLocale = locale ?? config.locale;
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const [page, setPage] = useState(0);

  const model = useMemo(
    () =>
      buildDataTableModel(columns, rows, {
        locale: resolvedLocale,
        sort,
        page,
        pageSize,
        totals,
        rowKey,
        totalLabel,
        mixedCurrencyText: config.texts.mixedCurrencyText,
        currencyLabels,
      }),
    [
      columns,
      rows,
      resolvedLocale,
      sort,
      page,
      pageSize,
      totals,
      rowKey,
      totalLabel,
      config.texts.mixedCurrencyText,
      currencyLabels,
    ],
  );

  // Fewer rows keep the page when it still exists; otherwise go back to the last one (the
  // model already clamps what is drawn, this keeps the state in step for the pager).
  const pageCount = model.page.count;
  useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1);
  }, [page, pageCount]);

  const toggleSort = (header: DataTableHeaderView) => {
    const next = nextDataTableSort(sort, header.key);
    setSort(next);
    setPage(0);
    onSortChange?.({ key: header.key, direction: next?.direction ?? null });
  };
  const goTo = (delta: -1 | 1) => {
    const { index, count } = model.page;
    const target = Math.min(Math.max(0, index + delta), count - 1);
    if (target === index) return;
    setPage(target);
    onPageChange?.(target + 1);
  };
  const exportCsv = () => {
    if (exportMode === 'event') {
      onExportRequest?.(dataTableExportEvent(columns, rows, sort, resolvedLocale));
      return;
    }
    if (!exportFileName) return;
    downloadCsv(
      dataTableCsv(columns, rows, sort, resolvedLocale, {
        preset: exportPreset,
        delimiter: exportDelimiter,
        decimal: exportDecimal,
      }),
      exportFileName,
    );
  };
  const exportVisible = !!exportFileName || exportMode === 'event';

  const stickyCount = resolveStickyColumns(stickyColumns, columns.length);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Left offsets of the fixed columns and the width they cover, measured after each render. */
  const [sticky, setSticky] = useState<{ lefts: number[]; width: number }>({
    lefts: [],
    width: 0,
  });
  useIsomorphicLayoutEffect(() => {
    if (stickyCount === 0 || !scrollRef.current) return;
    const cells = scrollRef.current.querySelectorAll<HTMLElement>('thead th');
    const widths = Array.from(cells)
      .slice(0, stickyCount)
      .map((cell) => cell.getBoundingClientRect().width);
    const next = stickyColumnOffsets(widths);
    setSticky((current) =>
      current.width === next.width && current.lefts.join() === next.lefts.join() ? current : next,
    );
  });
  const stickyClass = (base: string, i: number) =>
    i < stickyCount
      ? `${base} kc-data-table__cell--sticky${i === stickyCount - 1 ? ' kc-data-table__cell--sticky-last' : ''}`
      : base;
  const stickyStyle = (base: CSSProperties | undefined, i: number): CSSProperties | undefined =>
    i < stickyCount ? { ...base, left: sticky.lefts[i] ?? 0 } : base;
  /** A fixed wrap column with `maxWidth` takes it as its width, so the text wraps inside it. */
  const stickyHeaderStyle = (
    header: DataTableHeaderView,
    base: CSSProperties | undefined,
    i: number,
  ) => {
    const style = stickyStyle(base, i);
    return i < stickyCount && header.wrap && header.maxWidth && !header.minWidth
      ? { ...style, minWidth: header.maxWidth }
      : style;
  };

  const clickable = onRowClick !== undefined;
  const activate = (row: DataTableRowView, event?: KeyboardEvent<HTMLTableRowElement>) => {
    event?.preventDefault();
    onRowClick?.(row.row, row.index);
  };
  const onRowKeyDown = (row: DataTableRowView, event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(row, event);
  };

  const rootClasses = ['kc-chart', 'kc-data-table'];
  if (stickyHeader) rootClasses.push('kc-data-table--sticky');
  if (stickyCount > 0) rootClasses.push('kc-data-table--sticky-columns');
  if (dense) rootClasses.push('kc-data-table--dense');
  if (model.wrap) rootClasses.push('kc-data-table--wrap');
  if (className) rootClasses.push(className);
  const rootClass = rootClasses.join(' ');

  if (loading) {
    const visible = pageSize ? Math.min(rows.length, pageSize) : rows.length;
    return (
      <div className={rootClass} style={style}>
        <ChartState kind="loading" height={visible * ROW_HEIGHT || 240} text={config.loadingText} />
      </div>
    );
  }

  const showPager = !!pageSize && model.page.count > 1;
  return (
    <div className={rootClass} style={style}>
      {exportVisible && (
        <div className="kc-data-table__toolbar">
          <button
            type="button"
            className="kc-data-table__export"
            disabled={model.page.total === 0}
            onClick={exportCsv}
          >
            {exportLabel}
          </button>
        </div>
      )}
      <div
        ref={scrollRef}
        className="kc-data-table__scroll"
        style={stickyCount ? { scrollPaddingInlineStart: sticky.width } : undefined}
      >
        <table
          className="kc-data-table__table"
          aria-label={caption === '' && label !== '' ? label : undefined}
        >
          {caption !== '' && <caption>{caption}</caption>}
          <thead>
            <tr>
              {model.headers.map((header, i) => (
                <th
                  key={header.key}
                  scope="col"
                  className={stickyClass(
                    header.wrap
                      ? `kc-align--${header.align} kc-data-table__cell--wrap`
                      : `kc-align--${header.align}`,
                    i,
                  )}
                  style={stickyHeaderStyle(
                    header,
                    header.width || header.minWidth || header.maxWidth
                      ? {
                          ...(header.width ? { width: header.width } : {}),
                          ...(header.minWidth ? { minWidth: header.minWidth } : {}),
                          ...(header.maxWidth ? { maxWidth: header.maxWidth } : {}),
                        }
                      : undefined,
                    i,
                  )}
                  aria-sort={sortable ? header.ariaSort : undefined}
                  data-kc-part={i < stickyCount ? 'sticky-cell' : undefined}
                >
                  {sortable ? (
                    <button
                      type="button"
                      className="kc-data-table__sort"
                      onClick={() => toggleSort(header)}
                    >
                      {header.header}
                      {header.sorted && (
                        <span className="kc-data-table__sort-glyph" aria-hidden="true">
                          {SORT_GLYPH[header.sorted]}
                        </span>
                      )}
                    </button>
                  ) : (
                    header.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.rows.length === 0 ? (
              <tr className="kc-data-table__empty">
                <td colSpan={model.headers.length || 1}>{emptyText ?? config.emptyText}</td>
              </tr>
            ) : (
              model.rows.map((row) => (
                <tr
                  key={row.key}
                  className={
                    clickable
                      ? 'kc-data-table__row kc-data-table__row--clickable'
                      : 'kc-data-table__row'
                  }
                  tabIndex={clickable ? 0 : undefined}
                  data-key={row.key}
                  onClick={clickable ? () => activate(row) : undefined}
                  onKeyDown={clickable ? (event) => onRowKeyDown(row, event) : undefined}
                >
                  {row.cells.map((cell, i) => (
                    <td
                      key={cell.key}
                      className={stickyClass(cellClass(cell, true), i)}
                      style={stickyStyle(
                        model.headers[i]?.maxWidth
                          ? { maxWidth: model.headers[i].maxWidth }
                          : undefined,
                        i,
                      )}
                      data-kc-part={i < stickyCount ? 'sticky-cell' : undefined}
                    >
                      {cell.badgeColor ? (
                        <span
                          className="kc-data-table__badge"
                          style={{ '--kc-badge-color': cell.badgeColor } as CSSProperties}
                        >
                          {cell.text}
                        </span>
                      ) : (
                        cell.text
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {model.totals && model.rows.length > 0 && (
            <tfoot>
              <tr className="kc-data-table__totals">
                {model.totals.map((cell, i) => (
                  <td
                    key={cell.key}
                    className={stickyClass(cellClass(cell, false), i)}
                    style={stickyStyle(undefined, i)}
                    title={cell.title}
                    data-kc-part={i < stickyCount ? 'sticky-cell' : undefined}
                  >
                    {cell.text}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {showPager && (
        <nav className="kc-data-table__pager" aria-label={config.texts.paginationLabel}>
          <button
            type="button"
            className="kc-data-table__page-btn"
            aria-label={config.texts.previousPage}
            disabled={model.page.index === 0}
            onClick={() => goTo(-1)}
          >
            ‹
          </button>
          <span className="kc-data-table__page-info">
            {config.texts.pageRange(model.page.from, model.page.to, model.page.total)}
          </span>
          <button
            type="button"
            className="kc-data-table__page-btn"
            aria-label={config.texts.nextPage}
            disabled={model.page.index === model.page.count - 1}
            onClick={() => goTo(1)}
          >
            ›
          </button>
        </nav>
      )}
    </div>
  );
}
