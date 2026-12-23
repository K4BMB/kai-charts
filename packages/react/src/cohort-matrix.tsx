import type { CohortMode, CohortRow } from 'kai-charts-core';
import { Heatmap, type HeatmapProps } from './heatmap';

/** Props of `CohortMatrix`: the cohorts plus every `Heatmap` prop (label, loading, showTable…). */
export interface CohortMatrixProps extends Omit<
  HeatmapProps,
  'cohorts' | 'rows' | 'columns' | 'data'
> {
  /** Entry cohorts with their size and retention per period (`%` or counts with `mode="count"`). */
  cohorts: readonly CohortRow[];
  /** Column labels (default «P0», «P1»… up to the longest cohort). */
  columnLabels?: readonly string[];
  /** How to read `values`: percentages (default) or head counts converted to % of `size`. */
  mode?: CohortMode;
}

/**
 * Retention triangle (SCA roadmap §4): a thin wrapper over `Heatmap` with `preset="cohort"` —
 * rows = entry cohorts («n = 128» under each label), columns = periods since entry, cells = % of
 * the cohort still enrolled; the upper-right triangle is structural (no fill, no tooltip).
 * Same DOM as the Angular `kc-cohort-matrix`.
 */
export function CohortMatrix({ cohorts, columnLabels, mode, ...rest }: CohortMatrixProps) {
  return <Heatmap cohorts={cohorts} columnLabels={columnLabels} mode={mode} {...rest} />;
}
