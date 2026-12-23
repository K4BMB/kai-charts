import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  numberAttribute,
  output,
  signal,
} from '@angular/core';
import {
  ChartValue,
  CohortMode,
  CohortRow,
  HeatmapCategory,
  HeatmapCellView,
  HeatmapLayout,
  HeatmapColumnGroup,
  HeatmapPreset,
  HeatmapRowGroup,
  HeatmapRowSort,
  HeatmapScale,
  TooltipState,
  ValueFormat,
  cohortToHeatmap,
  computeHeatmapLayout,
  createValueFormatter,
  edgeTooltipPlacement,
  moveHeatmapFocus,
  type TooltipRowsFn,
  type TooltipTheme,
} from 'kai-charts-core';
import { NgTemplateOutlet } from '@angular/common';
import { KcChartState } from '../core/chart-state';
import { KcChartTable } from '../core/chart-table';
import { KC_CONFIG } from '../core/config';
import { KcEmptyTpl, KcTooltipTpl } from '../core/templates';
import { KcThemed } from '../core/themed';
import { KcTooltip } from '../core/tooltip';

/** Payload of `cellClick`: input indices, the raw value and the category (categorical). */
export interface HeatmapCellEvent {
  row: number;
  col: number;
  value: number | null;
  rowLabel: string;
  colLabel: string;
  category: HeatmapCategory | null;
}

/**
 * Heatmap: a matrix of rows × columns. Categorical (traffic lights with a symbol per category),
 * sequential or diverging (a gradient with its legend). The label column sticks while the matrix
 * scrolls sideways; Tab enters the matrix and the arrows move the active cell (roving tabindex);
 * Enter or Space emit `cellClick`. Model from `computeHeatmapLayout` of `kai-charts-core`.
 *
 * ```html
 * <kc-heatmap [rows]="stations" [columns]="days" [data]="status" [categories]="cats"
 *   [rowGroups]="groups" [details]="details" [today]="7" [partialFrom]="7" rowTotals />
 * ```
 */
@Component({
  selector: 'kc-heatmap',
  hostDirectives: [KcThemed],
  imports: [NgTemplateOutlet, KcChartState, KcChartTable, KcTooltip],
  templateUrl: './heatmap.html',
  styles: `
    @import 'kai-charts-core/styles/heatmap.css';
    kc-heatmap {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'kc-chart kc-heatmap', '[class.kc-heatmap--wrap]': 'wrap()' },
})
export class KcHeatmap {
  protected readonly config = inject(KC_CONFIG);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);

  readonly rows = input<readonly string[]>([]);
  readonly columns = input<readonly string[]>([]);
  /** `[row][col]`; `null` = no data. */
  readonly data = input<readonly (readonly ChartValue[])[]>([]);
  /**
   * Named defaults (v0.31): `cohort` = sequential scale anchored at `[0, 100]`, percent with 0
   * decimals, `cellLabel`, no totals, gradient from the surface to the first palette color. Each
   * default applies only where the input is unset.
   */
  readonly preset = input<HeatmapPreset | undefined>(undefined);
  /** Second, smaller line under each row label (`n = 128`), `[data-kc-part="row-subtitle"]`. */
  readonly rowSubtitles = input<readonly string[] | undefined>(undefined);
  /** `[row][col]` cells empty by construction (cohort triangle): no fill, no tooltip, no click. */
  readonly structural = input<readonly (readonly boolean[])[] | undefined>(undefined);
  /**
   * Retention cohorts (SCA §4): when set, `rows`, `columns`, `data`, `counts`, `rowSubtitles` and
   * `structural` are derived through `cohortToHeatmap` and `preset="cohort"` is implied.
   */
  readonly cohorts = input<readonly CohortRow[] | undefined>(undefined);
  /** Column labels of the cohorts (default «P0», «P1»…). */
  readonly columnLabels = input<readonly string[] | undefined>(undefined);
  /** How to read the cohort values: percentages (default) or counts converted to % of `size`. */
  readonly mode = input<CohortMode>('percent');
  /** Default: `categorical` with `categories`, else `sequential`. */
  readonly scale = input<HeatmapScale | undefined>(undefined);
  readonly categories = input<readonly HeatmapCategory[] | undefined>(undefined);
  readonly colorScale = input<
    { from: string; to: string } | { from: string; center: string; to: string } | undefined
  >(undefined);
  readonly domain = input<readonly [number, number] | undefined>(undefined);
  readonly center = input<number | undefined>(undefined);
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Print the value inside the cell (sequential / diverging). */
  readonly cellLabel = input(false, { transform: booleanAttribute });
  readonly rowTotals = input(false, { transform: booleanAttribute });
  readonly columnTotals = input(false, { transform: booleanAttribute });
  readonly rowGroups = input<readonly HeatmapRowGroup[] | undefined>(undefined);
  /**
   * Column groups (R8), mirroring `rowGroups`: a top header band with one label per `columns`
   * consecutive columns (`07:00` over its blocks); boundaries get `.kc-heatmap__col-divider`.
   */
  readonly columnGroups = input<readonly HeatmapColumnGroup[] | undefined>(undefined);
  /** Tooltip text per cell. */
  readonly details = input<readonly (readonly (string | null)[])[] | undefined>(undefined);
  readonly today = input<number | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null || v === '' ? null : numberAttribute(v)),
  });
  readonly partialFrom = input<number | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null || v === '' ? null : numberAttribute(v)),
  });
  /** Sample size per cell; under `minCount` the cell is hatched and the tooltip says so. */
  readonly counts = input<readonly (readonly ChartValue[])[] | undefined>(undefined);
  readonly minCount = input<number | undefined, unknown>(undefined, {
    transform: (v) => (v == null || v === '' ? undefined : numberAttribute(v)),
  });
  readonly rowSort = input<HeatmapRowSort>('none');
  /** Numeric totals: `sum` (default) or `mean` (percentages). */
  readonly totals = input<'sum' | 'mean'>('sum');
  /** Long row labels wrap instead of being cut. */
  readonly wrap = input(false, { transform: booleanAttribute });
  /** Cell size in px (`--kc-heatmap-cell`). */
  readonly cellSize = input<number | undefined, unknown>(undefined, {
    transform: (v) => (v == null || v === '' ? undefined : numberAttribute(v)),
  });
  readonly showLegend = input(true, { transform: booleanAttribute });
  readonly showTable = input(false, { transform: booleanAttribute });
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly emptyText = input<string | undefined>(undefined);
  readonly locale = input<string | undefined>(undefined);
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);
  /** Header of the row-label column in the mirror table. */
  readonly rowHeader = input('');

  /** Click, Enter or Space on a cell. */
  readonly cellClick = output<HeatmapCellEvent>();

  protected readonly tooltip = signal<TooltipState | null>(null);
  /** Displayed position of the cell that holds the tab stop. */
  protected readonly active = signal<{ row: number; col: number }>({ row: 0, col: 0 });

  protected readonly formatter = computed(() =>
    createValueFormatter(this.locale() ?? this.config.locale, this.valueFormat()),
  );
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly loadingText = this.config.loadingText;

  /** Heatmap inputs derived from `cohorts`, `null` without cohorts. */
  private readonly cohortData = computed(() => {
    const cohorts = this.cohorts();
    if (!cohorts) return null;
    return cohortToHeatmap(cohorts, {
      mode: this.mode(),
      columnLabels: this.columnLabels(),
      texts: {
        cohortSize: this.config.texts.cohortSize,
        cohortPeriod: this.config.texts.cohortPeriod,
      },
    });
  });
  /** Effective inputs: the cohort derivation wins over `rows`/`columns`/`data`… when set. */
  protected readonly rowLabels = computed(() => this.cohortData()?.rows ?? this.rows());
  protected readonly columnLabelList = computed(() => this.cohortData()?.columns ?? this.columns());
  private readonly cellData = computed(() => this.cohortData()?.data ?? this.data());
  private readonly cellCounts = computed(() => this.cohortData()?.counts ?? this.counts());
  private readonly subtitles = computed(
    () => this.cohortData()?.rowSubtitles ?? this.rowSubtitles(),
  );
  private readonly structuralCells = computed(
    () => this.cohortData()?.structural ?? this.structural(),
  );
  private readonly effectivePreset = computed<HeatmapPreset | undefined>(() =>
    this.cohortData() ? 'cohort' : this.preset(),
  );
  /** The `cohort` preset turns the totals off (`false` is also the input default). */
  protected readonly showRowTotals = computed(
    () => this.rowTotals() && this.effectivePreset() !== 'cohort',
  );
  protected readonly showColumnTotals = computed(
    () => this.columnTotals() && this.effectivePreset() !== 'cohort',
  );
  protected readonly isEmpty = computed(
    () => this.rowLabels().length === 0 || this.columnLabelList().length === 0,
  );
  /** Legend text of the low-count hatch: `poca muestra (n < 30)`. */
  protected readonly lowCountLegend = computed(() => {
    const min = this.minCount();
    const sample = this.config.texts.lowCount(0);
    const inside = /\(([^)]*)\)/.exec(sample)?.[1] ?? sample;
    return min === undefined ? inside : `${inside} (n < ${min})`;
  });
  /** Cell formatter: the preset's percent with 0 decimals unless `valueFormat` is set. */
  private readonly cellFormat = computed(() => {
    if (this.effectivePreset() !== 'cohort' || this.valueFormat()) return this.formatter();
    return (v: number) => `${Math.round(v) === 0 ? 0 : Math.round(v)} %`;
  });
  protected readonly cellStyle = computed(() =>
    this.cellSize() ? `--kc-heatmap-cell: ${this.cellSize()}px` : null,
  );

  protected readonly layout = computed<HeatmapLayout>(() =>
    computeHeatmapLayout({
      rows: this.rowLabels(),
      columns: this.columnLabelList(),
      data: this.cellData(),
      preset: this.effectivePreset(),
      rowSubtitles: this.subtitles(),
      structural: this.structuralCells(),
      scale: this.scale(),
      categories: this.categories(),
      colorScale: this.colorScale(),
      domain: this.domain(),
      center: this.center(),
      format: this.cellFormat(),
      cellLabel: this.cellLabel() || undefined,
      rowTotals: this.showRowTotals(),
      columnTotals: this.showColumnTotals(),
      rowGroups: this.rowGroups(),
      columnGroups: this.columnGroups(),
      cellSize: this.cellSize(),
      details: this.details(),
      today: this.today(),
      partialFrom: this.partialFrom(),
      counts: this.cellCounts(),
      minCount: this.minCount(),
      rowSort: this.rowSort(),
      totals: this.totals(),
      texts: {
        lowCount: this.config.texts.lowCount,
        noData: this.config.texts.noData,
        partialLabel: this.config.texts.partialLabel,
        countOf: this.config.texts.countOf,
      },
    }),
  );

  /** Column span of a group header: label column + columns + the totals column. */
  protected readonly span = computed(
    () => 1 + this.columnLabelList().length + (this.showRowTotals() ? 1 : 0),
  );
  /** First column of a column group other than the first (R8): the cell draws the divider. */
  protected groupStart(c: number): boolean {
    return this.layout().columns[c]?.groupStart === true;
  }
  /** Columns past the last column group (R8): an empty header cell keeps the band aligned. */
  protected readonly ungroupedColumns = computed(() => {
    const l = this.layout();
    const groups = l.columnGroups;
    if (!groups) return 0;
    return l.columns.length - (groups[groups.length - 1].to + 1);
  });

  /** Mirror table: one row per row label, one column per column, cells with the category name. */
  protected readonly tableCategories = computed(() => this.layout().rows.map((r) => r.label));
  protected readonly tableSeries = computed(() =>
    this.layout().columns.map((c) => ({
      name: c.label,
      data: this.layout().rows.map((r) => r.cells[c.index].value),
    })),
  );
  protected readonly tableFormat = computed(() => {
    const l = this.layout();
    if (l.scale !== 'categorical') return this.cellFormat();
    const byValue = new Map((this.categories() ?? []).map((c) => [c.value, c.label]));
    return (v: number) => byValue.get(v) ?? this.formatter()(v);
  });

  protected isActive(r: number, c: number): boolean {
    const a = this.active();
    return a.row === r && a.col === c;
  }

  /** Sequential fills near the surface color keep the text color readable. */
  protected light(cell: HeatmapCellView): boolean {
    if (cell.category || cell.value === null) return false;
    const l = this.layout();
    const t = (cell.value - l.domain[0]) / (l.domain[1] - l.domain[0]);
    return l.scale === 'diverging' ? Math.abs(t - 0.5) < 0.25 : t < 0.5;
  }

  protected show(cell: HeatmapCellView, target: EventTarget | null): void {
    if (cell.structural) return;
    const el = target as HTMLElement | null;
    const plot = this.host.querySelector<HTMLElement>('.kc-plot');
    const rect = el?.getBoundingClientRect();
    const base = plot?.getBoundingClientRect();
    if (!rect || !base) return;
    const x = rect.left - base.left + rect.width / 2;
    const y = rect.top - base.top;
    const l = this.layout();
    const col = l.columns[cell.col];
    const row = this.rowLabels()[cell.row];
    this.tooltip.set({
      x,
      y,
      placement: edgeTooltipPlacement(x, base.width),
      title: `${row} · ${col.label}`,
      rows: [
        {
          name: this.config.texts.valueHeader,
          value: cell.empty ? this.config.texts.noData : cell.valueText,
          color: cell.fill ?? undefined,
          active: true,
        },
        ...cell.tooltipRows.map((t) => ({ name: t.name || '', value: t.value })),
      ],
      index: cell.col,
    });
  }

  protected hide(): void {
    this.tooltip.set(null);
  }

  protected activate(cell: HeatmapCellView): void {
    if (cell.structural) return;
    this.cellClick.emit({
      row: cell.row,
      col: cell.col,
      value: cell.value,
      rowLabel: this.rowLabels()[cell.row],
      colLabel: this.columnLabelList()[cell.col],
      category: cell.category,
    });
  }

  protected onFocus(r: number, c: number, cell: HeatmapCellView, target: EventTarget | null): void {
    this.active.set({ row: r, col: c });
    this.show(cell, target);
  }

  protected onKeydown(event: KeyboardEvent, r: number, c: number, cell: HeatmapCellView): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.activate(cell);
      return;
    }
    if (event.key === 'Escape') {
      this.hide();
      return;
    }
    const l = this.layout();
    const next = moveHeatmapFocus(l.rows.length, l.columns.length, r, c, event.key);
    if (next.row === r && next.col === c) {
      if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End')
        event.preventDefault();
      return;
    }
    event.preventDefault();
    this.active.set(next);
    const button = this.host.querySelector<HTMLButtonElement>(
      `.kc-heatmap__cell[data-r="${next.row}"][data-c="${next.col}"]`,
    );
    button?.focus();
  }
}
