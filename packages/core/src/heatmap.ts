import { mixColors } from './venezuela-map.js';
import { resolvePartialFrom } from './partial.js';
import { seriesColor } from './palette.js';
import { toneColor, type Tone } from './tone.js';
import type { ChartValue, ValueFormatter } from './types.js';

/** Scale of the cells: a gradient, a two-sided gradient around `center`, or named categories. */
export type HeatmapScale = 'sequential' | 'diverging' | 'categorical';

/** A category of a categorical heatmap: `value` in `data` → label, color and a symbol. */
export interface HeatmapCategory {
  value: number;
  label: string;
  color?: string;
  tone?: Tone;
  /** Printed inside the cell so the category reads without color (`!`, `✓`, `–`). */
  symbol?: string;
}

/** A group header: `rows` consecutive rows under one label (`Jornada Norte`). */
export interface HeatmapRowGroup {
  label: string;
  rows: number;
}

/** A column group (R8): `columns` consecutive columns under one top label (`07:00`). */
export interface HeatmapColumnGroup {
  label: string;
  columns: number;
}

/** Default size of a cell and of the gap between cells, px (`--kc-heatmap-cell`, `--kc-heatmap-gap`). */
export const HEATMAP_CELL_PX = 28;
export const HEATMAP_GAP_PX = 2;

export type HeatmapRowSort = 'none' | 'total-desc' | 'label';

/**
 * Named defaults (v0.31). `cohort` = retention triangle: sequential scale anchored at
 * `[0, 100]`, percent format with 0 decimals, `cellLabel`, no totals, gradient from
 * `--kc-surface-2` to `--kc-color-1`. Each default applies only when the option is undefined.
 */
export type HeatmapPreset = 'cohort';

/** Percent with 0 decimals: `71 %`. */
const percentFormat: ValueFormatter = (v) => `${Math.round(v) === 0 ? 0 : Math.round(v)} %`;

const HEATMAP_PRESETS: Record<
  HeatmapPreset,
  Pick<
    HeatmapLayoutOptions,
    'scale' | 'domain' | 'format' | 'cellLabel' | 'rowTotals' | 'columnTotals' | 'colorScale'
  >
> = {
  cohort: {
    scale: 'sequential',
    domain: [0, 100],
    format: percentFormat,
    cellLabel: true,
    rowTotals: false,
    columnTotals: false,
    colorScale: { from: 'var(--kc-surface-2, #eef0f4)', to: seriesColor(0) },
  },
};

/** `options` with the preset defaults filled in where the caller set nothing. */
export function applyHeatmapPreset(o: HeatmapLayoutOptions): HeatmapLayoutOptions {
  if (!o.preset) return o;
  const defaults = HEATMAP_PRESETS[o.preset];
  const out = { ...o } as Record<string, unknown>;
  for (const [key, value] of Object.entries(defaults)) {
    if (out[key] === undefined) out[key] = value;
  }
  return out as unknown as HeatmapLayoutOptions;
}

export interface HeatmapLayoutOptions {
  rows: readonly string[];
  columns: readonly string[];
  /** `[row][col]`; `null` = no data. */
  data: readonly (readonly ChartValue[])[];
  /** Named defaults applied where an option is undefined (`cohort`, v0.31). */
  preset?: HeatmapPreset;
  /** Second, smaller line under each row label (`n = 128`), `[data-kc-part="row-subtitle"]`. */
  rowSubtitles?: readonly string[];
  /**
   * `[row][col]` flags of the cells empty by construction (cohort triangle): no fill, `text: ''`,
   * no tooltip, excluded from the domain and the totals (`.kc-heatmap__cell--structural`).
   */
  structural?: readonly (readonly boolean[])[];
  scale?: HeatmapScale;
  categories?: readonly HeatmapCategory[];
  /** Gradient ends of a sequential scale (default: surface → first palette color). */
  colorScale?: { from: string; to: string } | { from: string; center: string; to: string };
  /** Fixed value domain (default: min/max of the data; diverging: symmetric around `center`). */
  domain?: readonly [number, number];
  /** Diverging: the value of the middle color (default 0). */
  center?: number;
  /** Default `String(value)`; the `cohort` preset sets percent with 0 decimals. */
  format?: ValueFormatter;
  /** Value printed inside the cell (sequential/diverging). */
  cellLabel?: boolean;
  rowTotals?: boolean;
  columnTotals?: boolean;
  rowGroups?: readonly HeatmapRowGroup[];
  /**
   * Column groups (R8), mirroring `rowGroups`: a top header band over the column labels with
   * one label per `columns` consecutive columns; columns past the last group stay ungrouped.
   */
  columnGroups?: readonly HeatmapColumnGroup[];
  /** Cell size and gap in px for the geometry of `columnGroups` (default 28 and 2, the CSS tokens). */
  cellSize?: number;
  cellGap?: number;
  /** Tooltip text per cell (`Faltan 7 trámites`). */
  details?: readonly (readonly (string | null)[])[];
  /** Column index highlighted as today. */
  today?: number | null;
  /** First partial column (hatched). */
  partialFrom?: number | null;
  /** Sample size per cell; cells under `minCount` are hatched and say so. */
  counts?: readonly (readonly ChartValue[])[];
  minCount?: number;
  rowSort?: HeatmapRowSort;
  /** Numeric totals: the sum (default) or the mean of the cells with data (percentages). */
  totals?: 'sum' | 'mean';
  texts?: Partial<HeatmapTexts>;
}

export interface HeatmapTexts {
  /** `n = 2 (poca muestra)` */
  lowCount: (n: number) => string;
  /** `Sin dato` */
  noData: string;
  partialLabel: string;
  todayLabel: string;
  /** Row total of a categorical heatmap: `1 descuadre`, `2 descuadres` — per category. */
  countOf: (n: number, category: string) => string;
}

export const HEATMAP_TEXTS: HeatmapTexts = {
  lowCount: (n) => `n = ${n} (poca muestra)`,
  noData: 'Sin dato',
  partialLabel: 'Parcial',
  todayLabel: 'Hoy',
  countOf: (n, category) => `${n} ${category.toLowerCase()}`,
};

/** Default symbols of the categories, by order, so a traffic light reads in black and white. */
export const HEATMAP_SYMBOLS: readonly string[] = ['✓', '!', '–', '·', '◐', '×'];

export interface HeatmapCellView {
  key: string;
  /** Indices in the input (`data[row][col]`), not the displayed order. */
  row: number;
  col: number;
  value: number | null;
  /** Printed value (sequential with `cellLabel`), the symbol (categorical) or `''`. */
  text: string;
  /** Formatted value for the tooltip and the table (`25 %`, `Descuadre`, `—`). */
  valueText: string;
  fill: string | null;
  /** Dark text over a saturated fill. */
  category: HeatmapCategory | null;
  symbol: string;
  empty: boolean;
  /** Empty by construction (cohort triangle): no fill, no text, no tooltip, not in the domain. */
  structural: boolean;
  partial: boolean;
  today: boolean;
  lowCount: boolean;
  count: number | null;
  detail: string | null;
  /** `Estación 4 · 8 dic = Descuadre. Faltan 7 trámites` */
  ariaLabel: string;
  tooltipRows: { name: string; value: string }[];
}

export interface HeatmapRowView {
  key: string;
  /** Index in the input `rows`. */
  index: number;
  label: string;
  /** Second line under the label (`n = 128`), `null` without `rowSubtitles`. */
  subtitle: string | null;
  cells: HeatmapCellView[];
  /** Row total text (`1 descuadre · 7 cuadra` or the numeric sum), `''` without totals. */
  total: string;
  totalValue: number;
}

export interface HeatmapGroupView {
  key: string;
  label: string;
  /** Rows of the group in displayed order. */
  rows: HeatmapRowView[];
}

export interface HeatmapColumnView {
  key: string;
  index: number;
  label: string;
  today: boolean;
  partial: boolean;
  total: string;
  totalValue: number;
  /** Index in `columnGroups` (`null` when the column is in no group or there are no groups). */
  group: number | null;
  /** First column of a group other than the first: draws `.kc-heatmap__col-divider` at its left. */
  groupStart: boolean;
}

/** A column group as laid out (R8): `from`…`to` column indexes, `x`/`width` in px from the first column. */
export interface HeatmapColumnGroupView {
  key: string;
  label: string;
  /** First column index of the group (inclusive). */
  from: number;
  /** Last column index of the group (inclusive). */
  to: number;
  /** Number of columns (`colspan`). */
  columns: number;
  /** Left edge, px from the left edge of the first column. */
  x: number;
  /** Width in px: `columns × cellSize + (columns − 1) × cellGap`. */
  width: number;
}

export interface HeatmapLegendItem {
  key: string;
  label: string;
  color: string;
  symbol: string;
  value: number;
}

export interface HeatmapLayout {
  scale: HeatmapScale;
  columns: HeatmapColumnView[];
  /** Rows in displayed order (sorted by `rowSort`), also reachable through `groups`. */
  rows: HeatmapRowView[];
  /** `null` without `rowGroups`. */
  groups: HeatmapGroupView[] | null;
  /** `null` without `columnGroups` (R8). */
  columnGroups: HeatmapColumnGroupView[] | null;
  /** x positions (px from the first column) of the boundaries between column groups: the left edge of every group but the first. */
  columnDividers: number[];
  /** Height of the column-group header band, px (`cellSize` with groups, 0 without). */
  columnGroupHeight: number;
  /** Categorical: one item per category; sequential/diverging: `null` (see `gradient`). */
  legend: HeatmapLegendItem[] | null;
  /** Sequential/diverging: the gradient ends with their texts. */
  gradient: { from: string; to: string; center?: string; minText: string; maxText: string } | null;
  domain: [number, number];
  hasPartial: boolean;
  hasLowCount: boolean;
  /** Column index of `today` (`null` when none). */
  today: number | null;
}

function finite(v: ChartValue): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Geometry-free model of a heatmap: categories, fills, totals, groups, order and texts. */
export function computeHeatmapLayout(options: HeatmapLayoutOptions): HeatmapLayout {
  const o = applyHeatmapPreset(options);
  const format: ValueFormatter = o.format ?? ((v) => String(v));
  const scale: HeatmapScale = o.scale ?? (o.categories?.length ? 'categorical' : 'sequential');
  const texts = { ...HEATMAP_TEXTS, ...o.texts };
  const rowCount = o.rows.length;
  const colCount = o.columns.length;
  const partialFrom = resolvePartialFrom(o.partialFrom, colCount);
  const today =
    typeof o.today === 'number' && o.today >= 0 && o.today < colCount ? Math.floor(o.today) : null;
  const minCount = o.minCount ?? null;

  // Categories by value, with default symbols by order.
  const categories = (o.categories ?? []).map((c, i) => ({
    ...c,
    symbol: c.symbol ?? HEATMAP_SYMBOLS[i % HEATMAP_SYMBOLS.length],
    resolvedColor: c.color ?? (c.tone ? toneColor(c.tone) : seriesColor(i)),
  }));
  const byValue = new Map(categories.map((c) => [c.value, c]));

  // Domain of a value scale (structural cells never count).
  const isStructural = (r: number, c: number): boolean => o.structural?.[r]?.[c] === true;
  const values: number[] = [];
  o.data.forEach((row, r) => {
    row.forEach((v, c) => {
      if (finite(v) && !isStructural(r, c)) values.push(v);
    });
  });
  const center = o.center ?? 0;
  let domain: [number, number];
  if (o.domain) domain = [o.domain[0], o.domain[1]];
  else if (values.length === 0) domain = [0, 1];
  else if (scale === 'diverging') {
    const spread = Math.max(...values.map((v) => Math.abs(v - center)));
    domain = [center - spread, center + spread];
  } else domain = [Math.min(...values), Math.max(...values)];
  if (domain[0] === domain[1]) domain = [domain[0], domain[0] + 1];

  const from = o.colorScale?.from ?? 'var(--kc-surface, #fff)';
  const to = o.colorScale?.to ?? seriesColor(0);
  const mid =
    o.colorScale && 'center' in o.colorScale ? o.colorScale.center : 'var(--kc-surface, #fff)';
  const fillOf = (v: number): string => {
    if (scale === 'diverging') {
      const t = (v - domain[0]) / (domain[1] - domain[0]);
      return t < 0.5 ? mixColors(from, mid, t * 2) : mixColors(mid, to, (t - 0.5) * 2);
    }
    return mixColors(from, to, (v - domain[0]) / (domain[1] - domain[0]));
  };

  // Cells.
  const rowViews: HeatmapRowView[] = o.rows.map((label, r) => {
    const cells: HeatmapCellView[] = o.columns.map((colLabel, c) => {
      const structural = isStructural(r, c);
      const raw = structural ? null : o.data[r]?.[c];
      const value = finite(raw) ? raw : null;
      const count = !structural && finite(o.counts?.[r]?.[c]) ? (o.counts![r][c] as number) : null;
      const lowCount = minCount !== null && count !== null && count < minCount;
      const partial = !structural && partialFrom !== null && c >= partialFrom;
      const detail = structural ? null : (o.details?.[r]?.[c] ?? null);
      const category =
        value !== null && scale === 'categorical' ? (byValue.get(value) ?? null) : null;
      const empty = value === null || (scale === 'categorical' && category === null);
      const valueText = empty ? '—' : category ? category.label : format(value as number);
      const symbol = category ? category.symbol : '';
      const text = category ? symbol : o.cellLabel && !empty ? valueText : '';
      const fill = empty ? null : category ? category.resolvedColor : fillOf(value as number);
      const tooltipRows: { name: string; value: string }[] = [];
      if (detail) tooltipRows.push({ name: '', value: detail });
      if (lowCount) tooltipRows.push({ name: '', value: texts.lowCount(count as number) });
      if (partial) tooltipRows.push({ name: '', value: texts.partialLabel });
      const parts = structural
        ? [`${label} · ${colLabel}`]
        : [`${label} · ${colLabel} = ${empty ? texts.noData : valueText}`];
      for (const t of tooltipRows) parts.push(t.value);
      return {
        key: `${r}-${c}`,
        row: r,
        col: c,
        value,
        text,
        valueText,
        fill,
        category: category
          ? { value: category.value, label: category.label, color: category.resolvedColor, symbol }
          : null,
        symbol,
        empty,
        structural,
        partial,
        today: today === c,
        lowCount,
        count,
        detail,
        ariaLabel: parts.join('. '),
        tooltipRows,
      };
    });
    let total = '';
    let totalValue = 0;
    if (scale === 'categorical') {
      // Count per category in category order, skipping the first (the «fine» one) when others exist.
      const counts = categories.map((cat) => ({
        cat,
        n: cells.filter((cell) => cell.category?.value === cat.value).length,
      }));
      const notable = counts.slice(1).filter((x) => x.n > 0);
      totalValue = notable.reduce((s, x) => s + x.n, 0);
      // Only the notable categories are counted: a row with nothing to report stays quiet.
      total = notable.map((x) => texts.countOf(x.n, x.cat.label)).join(' · ');
    } else {
      const present = cells.filter((cell) => cell.value !== null);
      const sum = present.reduce((s, cell) => s + (cell.value as number), 0);
      totalValue = o.totals === 'mean' && present.length ? sum / present.length : sum;
      total = present.length ? format(totalValue) : '—';
    }
    return {
      key: `r${r}`,
      index: r,
      label,
      subtitle: o.rowSubtitles?.[r] ?? null,
      cells,
      total: o.rowTotals ? total : '',
      totalValue,
    };
  });

  // Order (groups keep their rows together; sorting happens inside each group).
  const sortRows = (rows: HeatmapRowView[]): HeatmapRowView[] => {
    const sort = o.rowSort ?? 'none';
    if (sort === 'none') return rows;
    const sorted = [...rows];
    if (sort === 'label') sorted.sort((a, b) => a.label.localeCompare(b.label));
    else sorted.sort((a, b) => b.totalValue - a.totalValue || a.index - b.index);
    return sorted;
  };
  let groups: HeatmapGroupView[] | null = null;
  let rows: HeatmapRowView[];
  if (o.rowGroups?.length) {
    groups = [];
    let start = 0;
    o.rowGroups.forEach((g, i) => {
      const slice = sortRows(rowViews.slice(start, start + g.rows));
      groups!.push({ key: `g${i}`, label: g.label, rows: slice });
      start += g.rows;
    });
    if (start < rowCount)
      groups.push({ key: 'g-rest', label: '', rows: sortRows(rowViews.slice(start)) });
    rows = groups.flatMap((g) => g.rows);
  } else rows = sortRows(rowViews);

  // Columns and their totals.
  // Column groups (R8): consecutive columns under one top label; geometry from the cell size.
  const cellSize = o.cellSize ?? HEATMAP_CELL_PX;
  const cellGap = o.cellGap ?? HEATMAP_GAP_PX;
  let columnGroups: HeatmapColumnGroupView[] | null = null;
  const groupOf: (number | null)[] = o.columns.map(() => null);
  if (o.columnGroups?.length) {
    columnGroups = [];
    let start = 0;
    o.columnGroups.forEach((g, i) => {
      const columns = Math.max(0, Math.min(Math.floor(g.columns), colCount - start));
      if (columns === 0) return;
      for (let c = start; c < start + columns; c++) groupOf[c] = columnGroups!.length;
      columnGroups!.push({
        key: `cg${i}`,
        label: g.label,
        from: start,
        to: start + columns - 1,
        columns,
        x: start * (cellSize + cellGap),
        width: columns * cellSize + (columns - 1) * cellGap,
      });
      start += columns;
    });
    if (columnGroups.length === 0) columnGroups = null;
  }
  const columnDividers = (columnGroups ?? []).slice(1).map((g) => g.x);
  const columns: HeatmapColumnView[] = o.columns.map((label, c) => {
    let totalValue = 0;
    let total = '';
    if (scale === 'categorical') {
      const notable = categories.slice(1);
      const n = rowViews.reduce(
        (s, row) => s + (notable.some((cat) => cat.value === row.cells[c].category?.value) ? 1 : 0),
        0,
      );
      totalValue = n;
      total = n ? String(n) : '';
    } else {
      const present = rowViews.filter((row) => row.cells[c].value !== null);
      const sum = present.reduce((s, row) => s + (row.cells[c].value as number), 0);
      totalValue = o.totals === 'mean' && present.length ? sum / present.length : sum;
      total = present.length ? format(totalValue) : '—';
    }
    const group = groupOf[c];
    return {
      key: `c${c}`,
      index: c,
      label,
      today: today === c,
      partial: partialFrom !== null && c >= partialFrom,
      total: o.columnTotals ? total : '',
      totalValue,
      group,
      groupStart: group !== null && group > 0 && columnGroups![group].from === c,
    };
  });

  const legend =
    scale === 'categorical'
      ? categories.map((c, i) => ({
          key: `l${i}`,
          label: c.label,
          color: c.resolvedColor,
          symbol: c.symbol,
          value: c.value,
        }))
      : null;
  const gradient =
    scale === 'categorical'
      ? null
      : {
          from,
          to,
          ...(scale === 'diverging' ? { center: mid } : {}),
          minText: format(domain[0]),
          maxText: format(domain[1]),
        };

  return {
    scale,
    columns,
    rows,
    groups,
    columnGroups,
    columnDividers,
    columnGroupHeight: columnGroups ? cellSize : 0,
    legend,
    gradient,
    domain,
    hasPartial: partialFrom !== null,
    hasLowCount: rows.some((r) => r.cells.some((c) => c.lowCount)),
    today,
  };
}

/** Next cell for an arrow key inside the displayed grid (never leaves the matrix). */
export function moveHeatmapFocus(
  rowCount: number,
  colCount: number,
  row: number,
  col: number,
  key: string,
): { row: number; col: number } {
  switch (key) {
    case 'ArrowRight':
      return { row, col: Math.min(col + 1, colCount - 1) };
    case 'ArrowLeft':
      return { row, col: Math.max(col - 1, 0) };
    case 'ArrowDown':
      return { row: Math.min(row + 1, rowCount - 1), col };
    case 'ArrowUp':
      return { row: Math.max(row - 1, 0), col };
    case 'Home':
      return { row, col: 0 };
    case 'End':
      return { row, col: colCount - 1 };
    default:
      return { row, col };
  }
}
