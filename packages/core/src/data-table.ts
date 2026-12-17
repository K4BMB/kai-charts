import { withoutNegativeZero } from './format.js';
import { seriesColor } from './palette.js';
import { toneColor, type Tone } from './tone.js';

/** Kind of value a data-table column holds; decides formatting, alignment, sort and CSV. */
export type DataTableColumnType =
  'text' | 'number' | 'money' | 'percent' | 'date' | 'badge' | 'progress';
export type DataTableAlign = 'left' | 'right' | 'center';
/** One row: any object; cells are read through `column.key`. */
export type DataTableRow = Record<string, unknown>;
export type DataTableSortDirection = 'asc' | 'desc';

/** A column of `kc-data-table` / `DataTable`. */
export interface DataTableColumn {
  key: string;
  header: string;
  /** Default `text`. `percent` values are percentage points (`12.5` → `12,50%`). */
  type?: DataTableColumnType;
  /** Row field holding the ISO currency of a `money` cell (`'currency'`); wins over `currency`. */
  currencyKey?: string;
  /** Fixed ISO currency for the whole `money` column. */
  currency?: string;
  /** Fraction digits. Default: money 2, percent 2, number 0. */
  decimals?: number;
  /** Takes part in the totals row (`money` / `number` columns). */
  total?: boolean;
  /** Default: numeric types right, the rest left. */
  align?: DataTableAlign;
  /** CSS width of the column (`'8rem'`, `'20%'`). */
  width?: string;
  /**
   * Long text in several lines (default `false`: every cell stays in one line). With a `wrap`
   * column the rows align to the top; the CSV does not change.
   */
  wrap?: boolean;
  /** CSS min / max width of the column (`'12ch'`, `'320px'`), to share the width out. */
  minWidth?: string;
  maxWidth?: string;
  /**
   * `badge` columns: value → tone (`success`, `warning`, `danger`, `info`, `neutral`, themed
   * by the `--kc-*` tokens with a built-in fallback) or any CSS color. Unknown values are muted.
   */
  badgeColors?: Record<string, Tone | (string & {})>;
  /** Escape hatch: the cell text. Sorting, totals and CSV still use the raw value. */
  format?: (value: unknown, row: DataTableRow) => string;
  /**
   * `percent` / `number` columns: a thin bar under the number (decorative, `aria-hidden`). Scale
   * 0–100 for `percent`; 0 to `max` or the column maximum for `number`. CSV, mirror table and
   * sort keep using the number.
   */
  bar?: boolean | DataTableBar;
  /** Tone of the bar per row (the presenter decides the traffic light); wins over `bar`'s colors. */
  toneFor?: (value: number | null, row: DataTableRow) => Tone | undefined;
  /**
   * `progress` columns: a bar from 0 to `max` with the number at its right, an optional warning
   * tick (`marker`) and a tone per row (`colorBy`). Sorting, totals and CSV use the number.
   */
  progress?: DataTableProgress;
}

/** Options of a `progress` column (`DataTableColumn.progress`). */
export interface DataTableProgress {
  /** Top of the scale: a number, or the row field holding it (`'quota'`). Default 100. */
  max?: number | string;
  /** Row field with the warning position as a percent of `max` (`'warnAt'` → 80): a tick. */
  marker?: string;
  /** Row field with the tone of the row (`success` / `warning` / `danger` / `info` / `neutral`). */
  colorBy?: string;
  /** Fixed tone or CSS color of the fill when the row has none. */
  tone?: Tone;
  color?: string;
}

/** Options of the bar under the number (`DataTableColumn.bar`). */
export interface DataTableBar {
  /** Top of the scale. Default: 100 for `percent`, the largest value of the column for `number`. */
  max?: number;
  tone?: Tone;
  /** Any CSS color; wins over the tones. */
  color?: string;
}

export interface DataTableSort {
  key: string;
  direction: DataTableSortDirection;
}

export interface DataTableOptions {
  locale: string;
  /** Current sort (`null` = rows in input order). */
  sort?: DataTableSort | null;
  /** Zero-based page; clamped to the available pages. */
  page?: number;
  /** Rows per page; `null` or `0` = no paging. Default 25. */
  pageSize?: number | null;
  /** `'auto'` sums the `total: true` columns; a record gives the values; `null` hides the row. */
  totals?: 'auto' | Readonly<Record<string, number>> | null;
  /** Row field used as key. Default `id` (falls back to the row index). */
  rowKey?: string;
  /** First cell of the totals row when that column is not totalled. Default `Total`. */
  totalLabel?: string;
  /** Tooltip of a money total that mixes currencies. Default `Monedas mixtas`. */
  mixedCurrencyText?: string;
  /** Text printed instead of the `Intl` symbol of a currency, e.g. `{ VES: 'Bs' }` (default `Bs.S`). */
  currencyLabels?: Readonly<Record<string, string>>;
  /**
   * Text of the search box: a row stays when every typed word starts one of its words, in any
   * order, ignoring case and accents («san jose» finds «San José», «central hosp» finds «Hospital
   * Central», «1» finds «01»). Empty = every row.
   */
  search?: string;
  /** Row fields searched. Default: the `text` and `badge` columns. */
  searchKeys?: readonly string[];
  /** Splits the text of the searched cells into matched / unmatched `segments`. */
  highlightMatches?: boolean;
  /** Label of the totals row while a search filters `'auto'` totals. Default `Total de lo encontrado`. */
  totalFilteredLabel?: string;
  /** Label of the totals row while a search runs over record totals. Default `Total de todas las filas`. */
  totalAllLabel?: string;
}

export interface DataTableHeaderView {
  key: string;
  header: string;
  align: DataTableAlign;
  width?: string;
  /** The column wraps its text (`kc-data-table__cell--wrap` on its `th` and `td`). */
  wrap: boolean;
  minWidth?: string;
  maxWidth?: string;
  sorted: DataTableSortDirection | null;
  ariaSort: 'ascending' | 'descending' | 'none';
}

export interface DataTableCellView {
  key: string;
  /** Formatted text (`—` for a missing value). */
  text: string;
  align: DataTableAlign;
  /** The column wraps its text. */
  wrap: boolean;
  /** Numeric cell below zero (drawn with `--kc-negative`). */
  negative: boolean;
  /** `null` / `undefined` / empty / non-finite value (drawn muted). */
  empty: boolean;
  /** `badge` columns: CSS color of the badge (`undefined` for other types). */
  badgeColor?: string;
  /** Native tooltip (mixed currencies in the totals row). */
  title?: string;
  /** Bar under the number (`column.bar`). */
  bar?: DataTableCellBar;
  /** `progress` columns: the bar with the number at its right. */
  progress?: DataTableCellProgress;
  /** The text split around the search matches (`highlightMatches`, only cells with a match). */
  segments?: DataTableTextSegment[];
}

/** Bar under the number of a cell. */
export interface DataTableCellBar {
  /** Filled share of the scale, clipped to 0…1 (0 = only the track). */
  ratio: number;
  /** CSS color of the fill. */
  color: string;
  /** No value or below zero: nothing is drawn, the cell keeps the height of the others. */
  hidden: boolean;
}

/** `progress` cell: fill ratio 0–1, the warning tick (0–1 or `null`), color and the number. */
export interface DataTableCellProgress {
  ratio: number;
  marker: number | null;
  color: string;
  /** `80 de 100` for the aria label; the visible number is `cell.text`. */
  ariaLabel: string;
  max: number;
}

/** Piece of a cell text: matched by the search or not. */
export interface DataTableTextSegment {
  text: string;
  match: boolean;
}

/** The search in force. */
export interface DataTableSearchView {
  /** Text as typed. */
  text: string;
  /** Rows that hold every word. */
  matched: number;
  /** Rows before the search. */
  total: number;
}

export interface DataTableRowView {
  key: string;
  /** Index of the row in the input `rows`. */
  index: number;
  row: DataTableRow;
  cells: DataTableCellView[];
}

export interface DataTablePageView {
  /** Zero-based current page. */
  index: number;
  count: number;
  /** 1-based position of the first and last visible row (0 when empty). */
  from: number;
  to: number;
  total: number;
}

export interface DataTableModel {
  headers: DataTableHeaderView[];
  /** Visible rows (current page). */
  rows: DataTableRowView[];
  /** Totals row, or `null`. */
  totals: DataTableCellView[] | null;
  /** Some column wraps (`kc-data-table--wrap`: rows aligned to the top). */
  wrap: boolean;
  page: DataTablePageView;
  sort: DataTableSort | null;
  /** The search in force (`null` with an empty search). */
  search: DataTableSearchView | null;
}

const NUMERIC_TYPES = new Set<DataTableColumnType>(['number', 'money', 'percent', 'progress']);
const EMPTY = '—';

/** Badge color: a tone name through `toneColor`, any other string as-is, muted when unset. */
function badgeColor(color: string | undefined): string {
  if (!color) return 'var(--kc-muted, color-mix(in srgb, currentColor 70%, transparent))';
  return TONES.has(color) ? toneColor(color as Tone) : color;
}

/** Next sort after a header click: a new column starts `asc`, then `desc`, then unsorted. */
export function nextDataTableSort(
  current: DataTableSort | null | undefined,
  key: string,
): DataTableSort | null {
  if (!current || current.key !== key) return { key, direction: 'asc' };
  return current.direction === 'asc' ? { key, direction: 'desc' } : null;
}

/** Sorts, pages, formats and totals the rows of a data table. */
export function buildDataTableModel(
  columns: readonly DataTableColumn[],
  rows: readonly DataTableRow[],
  options: DataTableOptions,
): DataTableModel {
  const { locale } = options;
  const sort =
    options.sort && columns.some((c) => c.key === options.sort!.key) ? options.sort : null;
  const terms = searchTerms(options.search);
  const keys = searchKeysOf(columns, options.searchKeys);
  const found = terms.length ? matchingIndexes(rows, columns, keys, terms) : null;
  const sorted = sortEntries(
    columns,
    found ? found.map((index) => ({ row: rows[index], index })) : entriesOf(rows),
    sort,
    locale,
  );
  const filteredRows = found ? found.map((index) => rows[index]) : rows;
  const barMax = barScales(columns, rows);
  const highlight = !!options.highlightMatches && terms.length > 0;
  const size = options.pageSize && options.pageSize > 0 ? Math.floor(options.pageSize) : 0;
  const count = size ? Math.max(1, Math.ceil(sorted.length / size)) : 1;
  const index = Math.min(Math.max(0, Math.floor(options.page ?? 0)), count - 1);
  const visible = size ? sorted.slice(index * size, index * size + size) : sorted;
  const rowKey = options.rowKey ?? 'id';

  const headers: DataTableHeaderView[] = columns.map((column) => {
    const direction = sort?.key === column.key ? sort.direction : null;
    return {
      key: column.key,
      header: column.header,
      align: alignOf(column),
      width: column.width,
      wrap: !!column.wrap,
      ...(column.minWidth ? { minWidth: column.minWidth } : {}),
      ...(column.maxWidth ? { maxWidth: column.maxWidth } : {}),
      sorted: direction,
      ariaSort: direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none',
    };
  });

  const viewRows: DataTableRowView[] = visible.map(({ row, index: original }) => {
    const id = row[rowKey];
    return {
      key: id === null || id === undefined || id === '' ? String(original) : String(id),
      index: original,
      row,
      cells: columns.map((column) => {
        const cell = formatDataTableCell(
          column,
          row[column.key],
          row,
          locale,
          options.currencyLabels,
        );
        if (column.bar) cell.bar = cellBar(column, row[column.key], row, barMax.get(column.key));
        if (column.type === 'progress') cell.progress = cellProgress(column, row[column.key], row);
        if (highlight && keys.includes(column.key)) {
          const segments = highlightTerms(cell.text, terms);
          if (segments.some((s) => s.match)) cell.segments = segments;
        }
        return cell;
      }),
    };
  });

  return {
    headers,
    rows: viewRows,
    totals: buildTotals(columns, filteredRows, {
      ...options,
      totalLabel: found
        ? options.totals !== null && typeof options.totals === 'object'
          ? (options.totalAllLabel ?? 'Total de todas las filas')
          : (options.totalFilteredLabel ?? 'Total de lo encontrado')
        : options.totalLabel,
    }),
    wrap: columns.some((c) => c.wrap),
    page: {
      index,
      count,
      from: visible.length ? (size ? index * size : 0) + 1 : 0,
      to: (size ? index * size : 0) + visible.length,
      total: sorted.length,
    },
    sort,
    search: found
      ? { text: options.search ?? '', matched: found.length, total: rows.length }
      : null,
  };
}

/** One cell: text, alignment and flags for a raw value of `column`. */
export function formatDataTableCell(
  column: DataTableColumn,
  value: unknown,
  row: DataTableRow,
  locale: string,
  currencyLabels?: Readonly<Record<string, string>>,
): DataTableCellView {
  const type = column.type ?? 'text';
  const align = alignOf(column);
  const numeric = NUMERIC_TYPES.has(type) ? numberOf(value) : null;
  const empty = NUMERIC_TYPES.has(type) ? numeric === null : isBlank(value);
  const cell: DataTableCellView = {
    key: column.key,
    text: EMPTY,
    align,
    wrap: !!column.wrap,
    negative: numeric !== null && numeric < 0,
    empty,
  };
  if (type === 'badge' && !empty) {
    cell.badgeColor = badgeColor(column.badgeColors?.[String(value)]);
  }
  if (empty && !column.format) return cell;
  if (column.format) {
    cell.text = column.format(value, row);
    return cell;
  }
  switch (type) {
    case 'number':
    case 'progress':
      cell.text = withoutNegativeZero(
        numberFormat(locale, column.decimals ?? 0).format(numeric!),
        numeric!,
      );
      break;
    case 'money':
      cell.text = withoutNegativeZero(
        formatMoney(
          locale,
          numeric!,
          currencyOf(column, row),
          column.decimals ?? 2,
          currencyLabels,
        ),
        numeric!,
      );
      break;
    case 'percent':
      cell.text = withoutNegativeZero(
        percentFormat(locale, column.decimals ?? 2).format(numeric! / 100),
        numeric!,
      );
      break;
    case 'date': {
      const date = dateOf(value);
      cell.text = date
        ? new Intl.DateTimeFormat(locale, {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          }).format(date)
        : String(value);
      break;
    }
    default:
      cell.text = String(value);
  }
  return cell;
}

/** Rows in display order (all pages), with their input index. Missing values always sink. */
export function sortDataTableRows(
  columns: readonly DataTableColumn[],
  rows: readonly DataTableRow[],
  sort: DataTableSort | null | undefined,
  locale: string,
): { row: DataTableRow; index: number }[] {
  return sortEntries(columns, entriesOf(rows), sort, locale);
}

function entriesOf(rows: readonly DataTableRow[]): { row: DataTableRow; index: number }[] {
  return rows.map((row, index) => ({ row, index }));
}

/** Sorts rows that keep their index in the input `rows` (also after a search). */
function sortEntries(
  columns: readonly DataTableColumn[],
  list: { row: DataTableRow; index: number }[],
  sort: DataTableSort | null | undefined,
  locale: string,
): { row: DataTableRow; index: number }[] {
  const column = sort ? columns.find((c) => c.key === sort.key) : undefined;
  if (!sort || !column) return list;
  const type = column.type ?? 'text';
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const keyOf = (row: DataTableRow): number | string | null => {
    const value = row[column.key];
    if (NUMERIC_TYPES.has(type)) return numberOf(value);
    if (type === 'date') return dateOf(value)?.getTime() ?? null;
    return isBlank(value) ? null : String(value);
  };
  const sign = sort.direction === 'asc' ? 1 : -1;
  return list
    .map((entry) => ({ ...entry, sortKey: keyOf(entry.row) }))
    .sort((a, b) => {
      if (a.sortKey === null || b.sortKey === null) {
        return a.sortKey === null ? (b.sortKey === null ? 0 : 1) : -1;
      }
      const order =
        typeof a.sortKey === 'number' && typeof b.sortKey === 'number'
          ? a.sortKey - b.sortKey
          : collator.compare(String(a.sortKey), String(b.sortKey));
      return order * sign;
    })
    .map(({ row, index }) => ({ row, index }));
}

/**
 * CSV of the table as displayed (columns in order, rows in the current sort, every page):
 * raw values — numbers with a dot decimal and no grouping, dates `YYYY-MM-DD`, `null` empty —
 * so spreadsheets parse them. RFC 4180 quoting, `\r\n` line ends, no BOM (the renderer adds it).
 */
/** CSV flavours: RFC 4180 (comma, dot) or the one Excel opens in Spanish locales (`;`, `,`). */
export type DataTableCsvPreset = 'rfc4180' | 'excel-es';
export type DataTableCsvDelimiter = ',' | ';' | '\t';
export type DataTableCsvDecimal = '.' | ',';

export interface DataTableCsvOptions {
  /** `rfc4180` (default): `,` and `.`. `excel-es`: `;` and `,`, so Excel in es-VE/es-ES splits columns. */
  preset?: DataTableCsvPreset;
  /** Field separator; default from the preset. */
  delimiter?: DataTableCsvDelimiter;
  /** Decimal mark of numbers, money and percents; default from the preset. */
  decimal?: DataTableCsvDecimal;
}

const CSV_PRESETS: Record<
  DataTableCsvPreset,
  { delimiter: DataTableCsvDelimiter; decimal: DataTableCsvDecimal }
> = {
  rfc4180: { delimiter: ',', decimal: '.' },
  'excel-es': { delimiter: ';', decimal: ',' },
};

/**
 * CSV of every row (all pages) in the current order, without the totals row: numbers without
 * thousands separators, percents in points, dates `yyyy-mm-dd`, `\r\n` line ends. Texts with the
 * delimiter, quotes or line breaks go quoted with doubled quotes. The UTF-8 BOM is added by the
 * renderers when they download it. Without options the output is the 0.15 one, byte for byte.
 */
export function dataTableCsv(
  columns: readonly DataTableColumn[],
  rows: readonly DataTableRow[],
  sort: DataTableSort | null | undefined,
  locale: string,
  options: DataTableCsvOptions = {},
): string {
  const preset = CSV_PRESETS[options.preset ?? 'rfc4180'];
  const delimiter = options.delimiter ?? preset.delimiter;
  const decimal = options.decimal ?? preset.decimal;
  const field = (text: string) => csvField(text, delimiter);
  const lines = [columns.map((c) => field(c.header))];
  for (const { row } of sortDataTableRows(columns, rows, sort, locale)) {
    lines.push(
      columns.map((column) => {
        const value = row[column.key];
        const type = column.type ?? 'text';
        if (NUMERIC_TYPES.has(type)) {
          const n = numberOf(value);
          if (n === null) return '';
          const text = String(n);
          return decimal === '.' ? text : text.replace('.', decimal);
        }
        if (type === 'date') {
          const date = dateOf(value);
          return date ? isoDate(date) : isBlank(value) ? '' : field(String(value));
        }
        return isBlank(value) ? '' : field(String(value));
      }),
    );
  }
  return lines.map((cells) => cells.join(delimiter)).join('\r\n') + '\r\n';
}

/** What the export button hands to the app with `exportMode: 'event'`: what the user sees. */
export interface DataTableExportEvent {
  columns: readonly DataTableColumn[];
  /** Every row of every page, in the visible order. */
  rows: DataTableRow[];
  sort: DataTableSort | null;
  /** Text of the table search (empty until the table has one). */
  search: string;
}

/** The export event for the rows in the current order (same rows as `dataTableCsv`). */
export function dataTableExportEvent(
  columns: readonly DataTableColumn[],
  rows: readonly DataTableRow[],
  sort: DataTableSort | null | undefined,
  locale: string,
  search = '',
  searchKeys?: readonly string[],
): DataTableExportEvent {
  return {
    columns,
    rows: sortDataTableRows(
      columns,
      filterDataTableRows(rows, columns, search, searchKeys),
      sort,
      locale,
    ).map(({ row }) => row),
    sort: sort ?? null,
    search,
  };
}

/** Case- and accent-insensitive form of a text, as the table search compares it. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Rows where every word of `search` starts a word of the `keys` fields (default: the `text` and
 * `badge` columns), in any order, ignoring case and accents; numbers ignore leading zeros («1»
 * finds «01»). An empty search returns `rows` itself. The normalized words are cached per `rows`
 * array, so each keystroke only compares strings.
 */
export function filterDataTableRows(
  rows: readonly DataTableRow[],
  columns: readonly DataTableColumn[],
  search: string | null | undefined,
  keys?: readonly string[],
): readonly DataTableRow[] {
  const terms = searchTerms(search);
  if (!terms.length) return rows;
  return matchingIndexes(rows, columns, searchKeysOf(columns, keys), terms).map((i) => rows[i]);
}

/**
 * `text` split around the words of `search` (same matching as `filterDataTableRows`), for
 * `<mark>`-ing them. Without a match it is a single unmatched segment.
 */
export function highlightDataTableText(text: string, search: string): DataTableTextSegment[] {
  return highlightTerms(text, searchTerms(search));
}

/** A word: letters and digits (after `normalizeSearchText`). */
const WORD_SOURCE = '[\\p{L}\\p{N}]+';

function wordsOf(text: string): string[] {
  return text.match(new RegExp(WORD_SOURCE, 'gu')) ?? [];
}

function searchTerms(search: string | null | undefined): string[] {
  return search ? wordsOf(normalizeSearchText(search)) : [];
}

const DIGITS = /^\d+$/;

/**
 * How many characters of `word` the search `term` covers: the term must be the start of the word;
 * numbers ignore leading zeros («1» covers «01»). 0 = no match.
 */
function matchedLength(word: string, term: string): number {
  if (word.startsWith(term)) return term.length;
  if (DIGITS.test(word) && DIGITS.test(term)) {
    const w = word.replace(/^0+(?=\d)/, '');
    const t = term.replace(/^0+(?=\d)/, '');
    if (w.startsWith(t)) return word.length - w.length + t.length;
  }
  return 0;
}

function searchKeysOf(
  columns: readonly DataTableColumn[],
  keys: readonly string[] | undefined,
): readonly string[] {
  if (keys?.length) return keys;
  return columns
    .filter((c) => (c.type ?? 'text') === 'text' || c.type === 'badge')
    .map((c) => c.key);
}

const HAYSTACKS = new WeakMap<
  readonly DataTableRow[],
  { columns: readonly DataTableColumn[]; keys: string; words: string[][] }
>();

/** Normalized words of the searched fields of each row, cached per `rows` array. */
function wordsByRow(
  rows: readonly DataTableRow[],
  columns: readonly DataTableColumn[],
  keys: readonly string[],
): string[][] {
  const signature = keys.join('\u0001');
  const cached = HAYSTACKS.get(rows);
  if (cached && cached.columns === columns && cached.keys === signature) return cached.words;
  const byKey = new Map(columns.map((c) => [c.key, c]));
  const words = rows.map((row) =>
    wordsOf(
      normalizeSearchText(
        keys
          .map((key) => {
            const value = row[key];
            const column = byKey.get(key);
            if (column?.format) return column.format(value, row);
            return value === null || value === undefined ? '' : String(value);
          })
          .join(' '),
      ),
    ),
  );
  HAYSTACKS.set(rows, { columns, keys: signature, words });
  return words;
}

function matchingIndexes(
  rows: readonly DataTableRow[],
  columns: readonly DataTableColumn[],
  keys: readonly string[],
  terms: readonly string[],
): number[] {
  const words = wordsByRow(rows, columns, keys);
  const found: number[] = [];
  for (let i = 0; i < words.length; i++) {
    const row = words[i];
    if (terms.every((term) => row.some((word) => matchedLength(word, term) > 0))) found.push(i);
  }
  return found;
}

function highlightTerms(text: string, terms: readonly string[]): DataTableTextSegment[] {
  if (!terms.length || !text) return [{ text, match: false }];
  // Normalized text with, for each of its characters, the index of the original one.
  let normalized = '';
  const origin: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const piece = normalizeSearchText(text[i]);
    for (let k = 0; k < piece.length; k++) {
      normalized += piece[k];
      origin.push(i);
    }
  }
  const marked = new Array<boolean>(text.length).fill(false);
  const word = new RegExp(WORD_SOURCE, 'gu');
  for (let m = word.exec(normalized); m; m = word.exec(normalized)) {
    let length = 0;
    for (const term of terms) length = Math.max(length, matchedLength(m[0], term));
    for (let j = m.index; j < m.index + length; j++) marked[origin[j]] = true;
  }
  const segments: DataTableTextSegment[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = segments[segments.length - 1];
    if (last && last.match === marked[i]) last.text += text[i];
    else segments.push({ text: text[i], match: marked[i] });
  }
  return segments;
}

/** Top of the bar scale of each `bar` column: `bar.max`, 100 for percents, else the column maximum. */
function barScales(
  columns: readonly DataTableColumn[],
  rows: readonly DataTableRow[],
): Map<string, number> {
  const scales = new Map<string, number>();
  for (const column of columns) {
    if (!column.bar) continue;
    const max = typeof column.bar === 'object' ? column.bar.max : undefined;
    if (max !== undefined) scales.set(column.key, max);
    else if (column.type === 'percent') scales.set(column.key, 100);
    else {
      let top = 0;
      for (const row of rows) top = Math.max(top, numberOf(row[column.key]) ?? 0);
      scales.set(column.key, top);
    }
  }
  return scales;
}

function cellBar(
  column: DataTableColumn,
  value: unknown,
  row: DataTableRow,
  max: number | undefined,
): DataTableCellBar {
  const n = numberOf(value);
  const options = typeof column.bar === 'object' ? column.bar : {};
  const rowTone = column.toneFor?.(n, row);
  const color = rowTone
    ? toneColor(rowTone)
    : (options.color ?? (options.tone ? toneColor(options.tone) : seriesColor(0)));
  if (n === null || n < 0) return { ratio: 0, color, hidden: true };
  const ratio = max && max > 0 ? Math.min(1, n / max) : 0;
  return { ratio: Math.round(ratio * 10000) / 10000, color, hidden: false };
}

const TONES = new Set<string>(['success', 'warning', 'danger', 'info', 'neutral']);

/** `progress` cell: ratio against `max` (a number or a row field), the warning tick and the tone. */
function cellProgress(
  column: DataTableColumn,
  value: unknown,
  row: DataTableRow,
): DataTableCellProgress {
  const o = column.progress ?? {};
  const n = numberOf(value);
  const rawMax = typeof o.max === 'string' ? numberOf(row[o.max]) : (o.max ?? 100);
  const max = rawMax !== null && rawMax > 0 ? rawMax : 100;
  const rowTone = o.colorBy ? String(row[o.colorBy] ?? '') : '';
  const color = TONES.has(rowTone)
    ? toneColor(rowTone as Tone)
    : (o.color ?? (o.tone ? toneColor(o.tone) : seriesColor(0)));
  const markerRaw = o.marker ? numberOf(row[o.marker]) : null;
  const marker = markerRaw === null ? null : Math.max(0, Math.min(1, markerRaw / 100));
  const ratio = n === null || n < 0 ? 0 : Math.min(1, n / max);
  return {
    ratio: Math.round(ratio * 10000) / 10000,
    marker,
    color,
    ariaLabel: `${n ?? 0} de ${max}`,
    max,
  };
}

/** How many columns stay fixed: `stickyColumns` clamped to `0…columnCount`. */
export function resolveStickyColumns(
  stickyColumns: number | null | undefined,
  columnCount: number,
): number {
  const n = Math.floor(Number(stickyColumns) || 0);
  return Math.max(0, Math.min(n, columnCount));
}

/**
 * Left offset of each fixed column from the measured widths of the first ones, and the width they
 * cover together (the scroll padding that keeps focused cells out from under them).
 */
export function stickyColumnOffsets(widths: readonly number[]): { lefts: number[]; width: number } {
  const lefts: number[] = [];
  let left = 0;
  for (const w of widths) {
    lefts.push(Math.round(left * 100) / 100);
    left += w;
  }
  return { lefts, width: Math.round(left * 100) / 100 };
}

function buildTotals(
  columns: readonly DataTableColumn[],
  rows: readonly DataTableRow[],
  options: DataTableOptions,
): DataTableCellView[] | null {
  const totals = options.totals === undefined ? 'auto' : options.totals;
  if (totals === null || rows.length === 0) return null;
  const totalled = (column: DataTableColumn) =>
    totals === 'auto'
      ? column.total === true &&
        (column.type === 'money' || column.type === 'number' || column.type === 'progress')
      : Object.prototype.hasOwnProperty.call(totals, column.key);
  if (!columns.some(totalled)) return null;
  const { locale } = options;
  const cells = columns.map((column): DataTableCellView => {
    const align = alignOf(column);
    const blank: DataTableCellView = {
      key: column.key,
      text: '',
      align,
      wrap: !!column.wrap,
      negative: false,
      empty: true,
    };
    if (!totalled(column)) return blank;
    const values = rows
      .map((row) => ({ row, n: numberOf(row[column.key]) }))
      .filter((v) => v.n !== null);
    const sum =
      totals === 'auto'
        ? values.length
          ? values.reduce((acc, v) => acc + v.n!, 0)
          : null
        : numberOf(totals[column.key]);
    if (sum === null) return { ...blank, text: EMPTY };
    const cell: DataTableCellView = {
      key: column.key,
      text: '',
      align,
      wrap: !!column.wrap,
      negative: sum < 0,
      empty: false,
    };
    if (column.type === 'money') {
      const currencies = new Set(
        values.map((v) => currencyOf(column, v.row)).filter((c) => c !== undefined),
      );
      if (currencies.size > 1) {
        return {
          ...cell,
          text: EMPTY,
          empty: true,
          negative: false,
          title: options.mixedCurrencyText ?? 'Monedas mixtas',
        };
      }
      cell.text = formatMoney(
        locale,
        sum,
        column.currency ?? [...currencies][0],
        column.decimals ?? 2,
        options.currencyLabels,
      );
    } else if (column.type === 'percent') {
      cell.text = percentFormat(locale, column.decimals ?? 2).format(sum / 100);
    } else {
      cell.text = numberFormat(locale, column.decimals ?? 0).format(sum);
    }
    cell.text = withoutNegativeZero(cell.text, sum);
    return cell;
  });
  if (cells[0].text === '' && cells[0].empty) {
    cells[0] = { ...cells[0], text: options.totalLabel ?? 'Total', align: 'left', empty: false };
  }
  return cells;
}

function alignOf(column: DataTableColumn): DataTableAlign {
  return column.align ?? (NUMERIC_TYPES.has(column.type ?? 'text') ? 'right' : 'left');
}

function currencyOf(column: DataTableColumn, row: DataTableRow): string | undefined {
  const fromRow = column.currencyKey ? row[column.currencyKey] : undefined;
  if (typeof fromRow === 'string' && fromRow.trim()) return fromRow.trim().toUpperCase();
  return column.currency;
}

const NUMBER_FORMATS = new Map<string, Intl.NumberFormat>();

function cached(key: string, make: () => Intl.NumberFormat): Intl.NumberFormat {
  let format = NUMBER_FORMATS.get(key);
  if (!format) {
    format = make();
    NUMBER_FORMATS.set(key, format);
  }
  return format;
}

function numberFormat(locale: string, decimals: number): Intl.NumberFormat {
  return cached(
    `n|${locale}|${decimals}`,
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
  );
}

function percentFormat(locale: string, decimals: number): Intl.NumberFormat {
  return cached(
    `p|${locale}|${decimals}`,
    () =>
      new Intl.NumberFormat(locale, {
        style: 'percent',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
  );
}

/**
 * Currency format; `labels` replaces the `Intl` symbol (`{ VES: 'Bs' }`: `Bs 1.234,50`). An
 * unknown ISO code falls back to the number followed by its label or code.
 */
function formatMoney(
  locale: string,
  value: number,
  currency: string | undefined,
  decimals: number,
  labels?: Readonly<Record<string, string>>,
): string {
  if (!currency) return numberFormat(locale, decimals).format(value);
  const label = labels?.[currency];
  try {
    const format = cached(
      `c|${locale}|${currency}|${decimals}`,
      () =>
        new Intl.NumberFormat(locale, {
          style: 'currency',
          currency,
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }),
    );
    if (label === undefined) return format.format(value);
    return format
      .formatToParts(value)
      .map((part) => (part.type === 'currency' ? label : part.value))
      .join('');
  } catch {
    return `${numberFormat(locale, decimals).format(value)} ${label ?? currency}`;
  }
}

/** A finite number (`-0` read as `0`), or `null`. */
function numberOf(value: unknown): number | null {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;
  return Number.isFinite(n) ? (n === 0 ? 0 : n) : null;
}

function isBlank(value: unknown): boolean {
  return (
    value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
  );
}

/** `Date`, epoch ms or ISO string (`YYYY-MM-DD` read as a local date, not UTC midnight). */
function dateOf(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value);
  if (typeof value !== 'string' || !value.trim()) return null;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  const date = day ? new Date(+day[1], +day[2] - 1, +day[3]) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function csvField(text: string, delimiter: string = ','): string {
  const quote = /["\r\n]/.test(text) || text.includes(delimiter);
  return quote ? `"${text.replace(/"/g, '""')}"` : text;
}
