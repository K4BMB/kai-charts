import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import {
  buildDataTableModel,
  dataTableCsv,
  dataTableExportEvent,
  filterDataTableRows,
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
  type DataTableTextSegment,
  type TableHeaderCase,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { useKaiChartsConfig, useThemedStyle, withTokens } from './config';
import {
  fromInteractiveTemplate,
  type RenderCell,
  type RenderEmpty,
  type RenderHeader,
} from './templates';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Payload of `onSortChange`: the column and its new direction (`null` = back to input order). */
export interface DataTableSortChangeEvent {
  key: string;
  direction: 'asc' | 'desc' | null;
}

/** `onSelectionChange` payload (C18): the next selection, 0 or 1 row. */
export interface DataTableSelectionChange {
  key: string | null;
  row: DataTableRow | null;
  keys: string[];
  rows: DataTableRow[];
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
  /**
   * Key (`rowKey` field) of the selected row: `aria-selected`, `kc-data-table__row--selected` and
   * `--kc-table-selected-bg`. By key, so it survives sorting, paging and search. `null` = none.
   */
  selectedKey?: string | number | null;
  /** Functional alternative to `selectedKey` (wins when both are given). */
  isRowSelected?: (row: DataTableRow, index: number) => boolean;
  /** A click on the selected row drops the selection (C18). Esc always does. Default true. */
  toggleable?: boolean;
  /**
   * The next selection after a click (or Esc), for the app to write back into `selectedKey`:
   * `{ key, row }` (and `keys`/`rows` with 0 or 1 entries). Called after `onRowClick`.
   */
  onSelectionChange?: (change: DataTableSelectionChange) => void;
  /** Called after a header click with the new sort. */
  onSortChange?: (event: DataTableSortChangeEvent) => void;
  /** Called by the pager with the new page, 1-based. */
  onPageChange?: (page: number) => void;
  /** Shows a search box over the table (every word, any order, ignoring case and accents). */
  searchable?: boolean;
  /** Row fields searched (default: the `text` and `badge` columns). */
  searchKeys?: readonly string[];
  /** Text of the search (controlled with `onSearchChange`, e.g. to keep it in the URL). */
  search?: string;
  /** Marks the matches with `<mark data-kc-part="match">`. */
  highlightMatches?: boolean;
  /** Each change of the search text. */
  onSearchChange?: (search: string) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-data-table`). */
  /** Headers in small caps (default) or as written. */
  headerCase?: TableHeaderCase;
  /** Font size of the headers, px (`--kc-table-header-size`; 0.85em). */
  headerSize?: number;
  /** Font size of the body cells, px (`--kc-table-cell-size`; inherit). */
  cellSize?: number;
  /** Alternate row background (`--kc-table-zebra-bg`). */
  zebra?: boolean;
  /** Numbers in bold (`--kc-table-value-weight`, 700). */
  boldValues?: boolean;
  /** Own content per column key: `{ office: (value, row, column, index) => … }`. */
  renderCell?: Readonly<Record<string, RenderCell<DataTableRow, DataTableColumn>>>;
  /** Own header per column key: `{ total: (text, column, index) => … }`. */
  renderHeader?: Readonly<Record<string, RenderHeader<DataTableColumn>>>;
  /** Content after the search and the export button, inside the toolbar. */
  toolbar?: ReactNode;
  /** Replaces the empty row text (the row and `data-kc-part="empty"` stay). */
  renderEmpty?: RenderEmpty;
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
/** Text of a cell split around the search matches. */
function Segments({ segments }: { segments: readonly DataTableTextSegment[] }) {
  return (
    <>
      {segments.map((segment, i) =>
        segment.match ? (
          <mark key={i} className="kc-data-table__match" data-kc-part="match">
            {segment.text}
          </mark>
        ) : (
          <span key={i}>{segment.text}</span>
        ),
      )}
    </>
  );
}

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
  selectedKey = null,
  isRowSelected,
  toggleable = true,
  onSelectionChange,
  onSortChange,
  onPageChange,
  searchable = false,
  searchKeys,
  search = '',
  highlightMatches = false,
  onSearchChange,
  headerCase = 'upper',
  headerSize,
  cellSize,
  zebra = false,
  boldValues = false,
  renderCell,
  renderHeader,
  toolbar,
  renderEmpty,
  className,
  style: styleProp,
}: DataTableProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const exportLabel = exportLabelProp ?? config.texts.exportLabel;
  const totalLabel = totalLabelProp ?? config.texts.totalLabel;
  const resolvedLocale = locale ?? config.locale;
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const [page, setPage] = useState(0);
  // The search in force: the `search` prop until the user types (a new prop value wins again).
  const [searchText, setSearchText] = useState(search);
  const [searchProp, setSearchProp] = useState(search);
  if (search !== searchProp) {
    setSearchProp(search);
    setSearchText(search);
  }
  const searchRef = useRef<HTMLInputElement>(null);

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
        search: searchText,
        searchKeys,
        highlightMatches,
        totalFilteredLabel: config.texts.totalFiltered,
        totalAllLabel: config.texts.totalAll,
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
      config.texts.totalFiltered,
      config.texts.totalAll,
      currencyLabels,
      searchText,
      searchKeys,
      highlightMatches,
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
  const setSearch = (text: string) => {
    if (text === searchText) return;
    setSearchText(text);
    setPage(0);
    onSearchChange?.(text);
  };
  /** Esc in the box or the «Limpiar» button: empty search, focus back in the box. */
  const clearSearch = () => {
    setSearch('');
    searchRef.current?.focus();
  };
  const exportCsv = () => {
    if (exportMode === 'event') {
      onExportRequest?.(
        dataTableExportEvent(columns, rows, sort, resolvedLocale, searchText, searchKeys),
      );
      return;
    }
    if (!exportFileName) return;
    // What the user sees: the rows the search left, in the current order.
    const visibleRows = filterDataTableRows(rows, columns, searchText, searchKeys);
    downloadCsv(
      dataTableCsv(columns, visibleRows, sort, resolvedLocale, {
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

  const clickable = onRowClick !== undefined || onSelectionChange !== undefined;
  const columnOf = (key: string) => columns.find((c) => c.key === key);
  const isSelected = (row: DataTableRowView) =>
    isRowSelected
      ? isRowSelected(row.row, row.index)
      : selectedKey !== null && selectedKey !== undefined && String(selectedKey) === row.key;
  const NONE: DataTableSelectionChange = { key: null, row: null, keys: [], rows: [] };
  const hasSelection = () => model.rows.some(isSelected);
  const onTableKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !hasSelection()) return;
    event.preventDefault();
    onSelectionChange?.(NONE);
  };
  const activate = (row: DataTableRowView, event?: SyntheticEvent<HTMLTableRowElement>) => {
    // A button or link inside a render prop keeps its own click; the row does not emit.
    if (event && fromInteractiveTemplate(event)) return;
    event?.preventDefault();
    onRowClick?.(row.row, row.index);
    onSelectionChange?.(
      toggleable && isSelected(row)
        ? NONE
        : { key: row.key, row: row.row, keys: [row.key], rows: [row.row] },
    );
  };
  const onRowKeyDown = (row: DataTableRowView, event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(row, event);
  };

  const rootClasses = ['kc-chart', 'kc-data-table'];
  if (stickyHeader) rootClasses.push('kc-data-table--sticky');
  if (stickyCount > 0) rootClasses.push('kc-data-table--sticky-columns');
  if (dense) rootClasses.push('kc-data-table--dense');
  if (model.wrap) rootClasses.push('kc-data-table--wrap');
  if (headerCase === 'normal') rootClasses.push('kc-data-table--header-normal');
  if (zebra) rootClasses.push('kc-data-table--zebra');
  if (boldValues) rootClasses.push('kc-data-table--bold-values');
  if (className) rootClasses.push(className);
  const rootClass = rootClasses.join(' ');
  const rootStyle = withTokens(style, [
    ['--kc-table-header-size', headerSize, 'px'],
    ['--kc-table-cell-size', cellSize, 'px'],
  ]);

  if (loading) {
    const visible = pageSize ? Math.min(rows.length, pageSize) : rows.length;
    return (
      <div className={rootClass} style={rootStyle}>
        <ChartState kind="loading" height={visible * ROW_HEIGHT || 240} text={config.loadingText} />
      </div>
    );
  }

  // With a search the pager stays to count what was found, even on a single page.
  const showPager =
    !!pageSize && (model.page.count > 1 || (!!model.search && model.search.matched > 0));
  const texts = config.texts;
  return (
    <div className={rootClass} style={rootStyle} onKeyDown={onTableKeyDown}>
      {(exportVisible || searchable || toolbar !== undefined) && (
        <div
          className={
            searchable
              ? 'kc-data-table__toolbar kc-data-table__toolbar--search'
              : 'kc-data-table__toolbar'
          }
          data-kc-part="toolbar"
        >
          {searchable && (
            <>
              <input
                ref={searchRef}
                type="search"
                className="kc-data-table__search"
                data-kc-part="search"
                value={searchText}
                placeholder={texts.searchPlaceholder}
                aria-label={texts.searchLabel}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    clearSearch();
                  }
                }}
              />
              <span className="kc-data-table__status" aria-live="polite">
                {model.search ? texts.searchResults(model.search.matched) : ''}
              </span>
            </>
          )}
          {exportVisible && (
            <button
              type="button"
              className="kc-data-table__export"
              data-kc-part="export-button"
              disabled={model.page.total === 0}
              onClick={exportCsv}
            >
              {exportLabel}
            </button>
          )}
          {toolbar}
        </div>
      )}
      <div
        ref={scrollRef}
        className="kc-data-table__scroll"
        data-kc-part="scroll"
        style={stickyCount ? { scrollPaddingInlineStart: sticky.width } : undefined}
      >
        <table
          className="kc-data-table__table"
          aria-label={caption === '' && label !== '' ? label : undefined}
        >
          {caption !== '' && <caption data-kc-part="caption">{caption}</caption>}
          <thead>
            <tr data-kc-part="header-row">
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
                  data-kc-part={i < stickyCount ? 'header-cell sticky-cell' : 'header-cell'}
                  data-kc-column={header.key}
                >
                  {sortable ? (
                    <button
                      type="button"
                      className="kc-data-table__sort"
                      data-kc-part="sort-button"
                      onClick={() => toggleSort(header)}
                    >
                      {renderHeader?.[header.key]
                        ? renderHeader[header.key](header.header, columnOf(header.key), i)
                        : header.header}
                      {header.sorted && (
                        <span className="kc-data-table__sort-glyph" aria-hidden="true">
                          {SORT_GLYPH[header.sorted]}
                        </span>
                      )}
                    </button>
                  ) : renderHeader?.[header.key] ? (
                    renderHeader[header.key](header.header, columnOf(header.key), i)
                  ) : (
                    header.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.rows.length === 0 ? (
              model.search ? (
                <tr
                  className="kc-data-table__empty kc-data-table__no-results"
                  data-kc-part="no-results"
                >
                  <td colSpan={model.headers.length || 1}>
                    {texts.noResults(model.search.text)}{' '}
                    <button
                      type="button"
                      className="kc-data-table__clear"
                      data-kc-part="clear-search"
                      onClick={clearSearch}
                    >
                      {texts.clearSearch}
                    </button>
                  </td>
                </tr>
              ) : (
                <tr className="kc-data-table__empty" data-kc-part="empty">
                  <td colSpan={model.headers.length || 1}>
                    {renderEmpty
                      ? renderEmpty(emptyText ?? config.emptyText)
                      : (emptyText ?? config.emptyText)}
                  </td>
                </tr>
              )
            ) : (
              model.rows.map((row) => {
                const selected = isSelected(row);
                const rowClass = ['kc-data-table__row'];
                if (clickable) rowClass.push('kc-data-table__row--clickable');
                if (selected) rowClass.push('kc-data-table__row--selected');
                return (
                  <tr
                    key={row.key}
                    className={rowClass.join(' ')}
                    tabIndex={clickable ? 0 : undefined}
                    data-kc-part="row"
                    data-key={row.key}
                    aria-selected={selected ? true : undefined}
                    aria-description={selected ? config.texts.selectedRow : undefined}
                    onClick={clickable ? (event) => activate(row, event) : undefined}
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
                        data-kc-part={i < stickyCount ? 'cell sticky-cell' : 'cell'}
                        data-kc-column={cell.key}
                      >
                        {renderCell?.[cell.key] ? (
                          renderCell[cell.key](
                            row.row[cell.key],
                            row.row,
                            columnOf(cell.key),
                            row.index,
                          )
                        ) : cell.progress ? (
                          <span
                            className="kc-data-table__progress"
                            data-kc-part="progress"
                            role="img"
                            aria-label={cell.progress.ariaLabel}
                          >
                            <span
                              className="kc-data-table__progress-track"
                              style={
                                { '--kc-progress-color': cell.progress.color } as CSSProperties
                              }
                            >
                              <span
                                className="kc-data-table__progress-fill"
                                style={{ width: `${cell.progress.ratio * 100}%` }}
                              />
                              {cell.progress.marker !== null && (
                                <i
                                  className="kc-data-table__progress-marker"
                                  style={{ left: `${cell.progress.marker * 100}%` }}
                                />
                              )}
                            </span>
                            <span className="kc-data-table__progress-text">{cell.text}</span>
                          </span>
                        ) : cell.badgeColor ? (
                          <span
                            className="kc-data-table__badge"
                            data-kc-part="badge"
                            style={{ '--kc-badge-color': cell.badgeColor } as CSSProperties}
                          >
                            {cell.segments ? <Segments segments={cell.segments} /> : cell.text}
                          </span>
                        ) : cell.segments ? (
                          <Segments segments={cell.segments} />
                        ) : (
                          cell.text
                        )}
                        {cell.bar && (
                          <span
                            className={
                              cell.bar.hidden
                                ? 'kc-data-table__cell-bar kc-data-table__cell-bar--hidden'
                                : 'kc-data-table__cell-bar'
                            }
                            data-kc-part="cell-bar"
                            aria-hidden="true"
                            style={{ '--kc-cell-bar-color': cell.bar.color } as CSSProperties}
                          >
                            {cell.bar.ratio > 0 && !cell.bar.hidden && (
                              <span
                                className="kc-data-table__cell-bar-fill"
                                style={{ width: `${cell.bar.ratio * 100}%` }}
                              />
                            )}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
          {model.totals && model.rows.length > 0 && (
            <tfoot>
              <tr className="kc-data-table__totals" data-kc-part="totals">
                {model.totals.map((cell, i) => (
                  <td
                    key={cell.key}
                    className={stickyClass(cellClass(cell, false), i)}
                    style={stickyStyle(undefined, i)}
                    title={cell.title}
                    data-kc-part={i < stickyCount ? 'total-cell sticky-cell' : 'total-cell'}
                    data-kc-column={cell.key}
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
        <nav
          className="kc-data-table__pager"
          data-kc-part="pager"
          aria-label={config.texts.paginationLabel}
        >
          <button
            type="button"
            className="kc-data-table__page-btn"
            data-kc-part="page-button"
            aria-label={config.texts.previousPage}
            disabled={model.page.index === 0}
            onClick={() => goTo(-1)}
          >
            ‹
          </button>
          <span className="kc-data-table__page-info" data-kc-part="page-info">
            {model.search
              ? texts.pageRangeFiltered(
                  model.page.from,
                  model.page.to,
                  model.search.matched,
                  model.search.total,
                )
              : texts.pageRange(model.page.from, model.page.to, model.page.total)}
          </span>
          <button
            type="button"
            className="kc-data-table__page-btn"
            data-kc-part="page-button"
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
