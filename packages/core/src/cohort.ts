import { KC_TEXTS, KcTexts } from './texts.js';
import type { ChartValue } from './types.js';

/**
 * One entry cohort of a retention triangle (SCA roadmap §4): `values[i]` is the share of the
 * cohort still enrolled `i` periods after entry — percentages 0–100, or head counts when
 * `CohortOptions.mode === 'count'`. The array is as long as the periods the cohort has lived:
 * a `null` inside it is a missing value, a period past its end is structural (empty by
 * construction, drawn without fill).
 */
export interface CohortRow {
  label: string;
  /** Cohort size (`n = 128`); the denominator of `count` values. */
  size: number;
  values: readonly ChartValue[];
}

export type CohortMode = 'percent' | 'count';

export interface CohortOptions {
  /** How to read `values`: percentages (default) or counts converted to % of `size`. */
  mode?: CohortMode;
  /** Column labels; default «P0», «P1»… (`texts.cohortPeriod`) up to the longest row. */
  columnLabels?: readonly string[];
  texts?: Partial<Pick<KcTexts, 'cohortSize' | 'cohortPeriod'>>;
}

/** Heatmap inputs derived from the cohorts (`preset="cohort"`). */
export interface CohortHeatmapData {
  rows: string[];
  columns: string[];
  /** Percentages 0–100, `null` for a missing value or a structural cell. */
  data: ChartValue[][];
  /** Cohort size per cell (`null` in structural cells): the heatmap sample size. */
  counts: ChartValue[][];
  /** «n = 128» per row. */
  rowSubtitles: string[];
  /** `true` past the cohort's last known period (upper-right triangle). */
  structural: boolean[][];
}

function finite(v: ChartValue): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Number of periods: the longest row, or the column labels when given. */
function periodCount(rows: readonly CohortRow[], labels?: readonly string[]): number {
  if (labels?.length) return labels.length;
  return rows.reduce((max, row) => Math.max(max, row.values.length), 0);
}

/**
 * Rows, columns, data, counts, subtitles and structural flags of a retention triangle for
 * `computeHeatmapLayout`. Counts become percentages of `size` (a cohort of size 0 has no
 * percentage: `null`); percentages are passed through untouched.
 */
export function cohortToHeatmap(
  rows: readonly CohortRow[],
  options: CohortOptions = {},
): CohortHeatmapData {
  const texts = { ...KC_TEXTS, ...options.texts };
  const mode = options.mode ?? 'percent';
  const periods = periodCount(rows, options.columnLabels);
  const columns = Array.from(
    { length: periods },
    (_, i) => options.columnLabels?.[i] ?? texts.cohortPeriod(i),
  );
  const data: ChartValue[][] = [];
  const counts: ChartValue[][] = [];
  const structural: boolean[][] = [];
  for (const row of rows) {
    const dataRow: ChartValue[] = [];
    const countRow: ChartValue[] = [];
    const flags: boolean[] = [];
    for (let c = 0; c < periods; c++) {
      const known = c < row.values.length;
      flags.push(!known);
      countRow.push(known ? row.size : null);
      const raw = known ? row.values[c] : null;
      if (!finite(raw)) dataRow.push(null);
      else if (mode === 'count') dataRow.push(row.size > 0 ? (raw / row.size) * 100 : null);
      else dataRow.push(raw);
    }
    data.push(dataRow);
    counts.push(countRow);
    structural.push(flags);
  }
  return {
    rows: rows.map((row) => row.label),
    columns,
    data,
    counts,
    rowSubtitles: rows.map((row) => texts.cohortSize(row.size)),
    structural,
  };
}

/**
 * CSV of the cohorts (`cohort,size,P0,P1,…`), one line per cohort with the values as given
 * (percentages or counts); structural cells are empty. RFC 4180 quoting like the data table,
 * `\r\n` line ends; the renderers add the BOM when they download it.
 */
export function cohortCsv(rows: readonly CohortRow[], options: CohortOptions = {}): string {
  const { columns } = cohortToHeatmap(rows, options);
  const lines = [['cohort', 'size', ...columns.map((c) => csvField(c))].join(',')];
  for (const row of rows) {
    const cells = columns.map((_, c) => {
      const v = c < row.values.length ? row.values[c] : null;
      return finite(v) ? String(v) : '';
    });
    lines.push([csvField(row.label), String(row.size), ...cells].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

/** Same quoting as the data table (`csvField` there is private). */
function csvField(text: string, delimiter: string = ','): string {
  const quote = /["\r\n]/.test(text) || text.includes(delimiter);
  return quote ? `"${text.replace(/"/g, '""')}"` : text;
}
