import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  booleanAttribute,
  inject,
  input,
  numberAttribute,
  output,
} from '@angular/core';
import { CohortMode, CohortRow, type TooltipRowsFn, type TooltipTheme } from 'kai-charts-core';
import { KC_CONFIG } from '../core/config';
import { KcHeatmap, type HeatmapCellEvent } from '../heatmap/heatmap';

/**
 * Retention triangle (SCA roadmap §4): a thin alias over `kc-heatmap` with `cohorts`
 * (`preset="cohort"` implied). Rows = entry cohorts with their size («n = 128») under the label,
 * columns = periods since entry («P0», «P1»… or `columnLabels`), cell = % of the cohort still
 * enrolled; the cells past a cohort's last known period are structural (no fill, no tooltip).
 *
 * ```html
 * <kc-cohort-matrix [cohorts]="cohorts" mode="count" label="Retención" (cellClick)="onCell($event)" />
 * ```
 */
@Component({
  selector: 'kc-cohort-matrix',
  imports: [KcHeatmap],
  template: `
    <kc-heatmap
      [cohorts]="cohorts()"
      [columnLabels]="columnLabels()"
      [mode]="mode()"
      [label]="label()"
      [loading]="loading()"
      [showTable]="showTable()"
      [showLegend]="showLegend()"
      [emptyText]="emptyText()"
      [locale]="locale()"
      [cellSize]="cellSize()"
      [wrap]="wrap()"
      [rowHeader]="rowHeader()"
      [tooltipTheme]="tooltipTheme()"
      [tooltipRows]="tooltipRows()"
      (cellClick)="cellClick.emit($event)"
    />
  `,
  styles: `
    kc-cohort-matrix {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'kc-cohort-matrix' },
})
export class KcCohortMatrix {
  /** Entry cohorts; `values[i]` = share still enrolled `i` periods after entry. */
  readonly cohorts = input<readonly CohortRow[]>([]);
  /** Column labels (default «P0», «P1»… up to the longest cohort). */
  readonly columnLabels = input<readonly string[] | undefined>(undefined);
  /** `percent` (default, values 0–100) or `count` (head counts converted to % of `size`). */
  readonly mode = input<CohortMode>('percent');
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly showTable = input(false, { transform: booleanAttribute });
  readonly showLegend = input(true, { transform: booleanAttribute });
  readonly emptyText = input<string | undefined>(undefined);
  readonly locale = input<string | undefined>(undefined);
  /** Cell size in px (`--kc-heatmap-cell`). */
  readonly cellSize = input<number | undefined, unknown>(undefined, {
    transform: (v) => (v == null || v === '' ? undefined : numberAttribute(v)),
  });
  readonly wrap = input(false, { transform: booleanAttribute });
  /** Header of the cohort column in the mirror table. */
  readonly rowHeader = input('');
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);

  /** Click, Enter or Space on a real cell (structural cells never emit). */
  readonly cellClick = output<HeatmapCellEvent>();
}
