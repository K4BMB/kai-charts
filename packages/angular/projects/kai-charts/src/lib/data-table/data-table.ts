import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  ElementRef,
  afterRenderEffect,
  numberAttribute,
} from '@angular/core';
import {
  DataTableColumn,
  DataTableHeaderView,
  DataTableRow,
  DataTableRowView,
  DataTableSort,
  buildDataTableModel,
  dataTableCsv,
  dataTableExportEvent,
  resolveStickyColumns,
  stickyColumnOffsets,
  DataTableCsvDecimal,
  DataTableCsvDelimiter,
  DataTableCsvPreset,
  DataTableExportEvent,
  nextDataTableSort,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { ItemClickEvent } from '../core/events';

/** Payload of `sortChange`: the column and its new direction (`null` = back to input order). */
export interface DataTableSortChangeEvent {
  key: string;
  direction: 'asc' | 'desc' | null;
}

const ROW_HEIGHT = 36;
const SORT_GLYPH = { asc: '▴', desc: '▾' } as const;

/**
 * Accounting grid: typed columns (`number`, `money` per row currency, `percent`, `date`,
 * `badge`), totals row, sort by any column (asc → desc → input order), paging and CSV export.
 * Every value is formatted by `buildDataTableModel` of `kai-charts-core`; missing values read
 * `—`, never `0`. Sort and page are internal state; `sortChange` / `pageChange` report them.
 *
 * ```html
 * <kc-data-table [columns]="columns" [rows]="trips" pageSize="10" exportFileName="viajes"
 *   (rowClick)="open($event.item)" />
 * ```
 */
@Component({
  selector: 'kc-data-table',
  imports: [KcChartState],
  templateUrl: './data-table.html',
  styles: `
    @import 'kai-charts-core/styles/data-table.css';
    kc-data-table {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-data-table',
    '[class.kc-data-table--sticky]': 'stickyHeader()',
    '[class.kc-data-table--sticky-columns]': 'stickyCount() > 0',
    '[class.kc-data-table--dense]': 'dense()',
    '[class.kc-data-table--wrap]': 'model().wrap',
  },
})
export class KcDataTable {
  private readonly config = inject(KC_CONFIG);
  /** Texts of the pager (from the global dictionary). */
  protected readonly texts = this.config.texts;

  readonly columns = input<readonly DataTableColumn[]>([]);
  /** One object per row; cells are read through `column.key`. */
  readonly rows = input<readonly DataTableRow[]>([]);
  /** `'auto'` sums the `total: true` money/number columns; a record gives the values; `null` hides it. */
  readonly totals = input<'auto' | Readonly<Record<string, number>> | null>('auto');
  /** Header click cycles asc → desc → input order. */
  readonly sortable = input(true, { transform: booleanAttribute });
  /** Rows per page; `null` = no paging. */
  readonly pageSize = input<number | null, unknown>(25, {
    transform: (value: unknown) =>
      value === null || value === 'null' ? null : (optionalNumberAttribute(value) ?? null),
  });
  /** Header and totals stick while the grid scrolls inside its box. */
  readonly stickyHeader = input(true, { transform: booleanAttribute });
  /** How many columns, from the left (order of `columns`), stay fixed when scrolling sideways. */
  readonly stickyColumns = input(0, { transform: numberAttribute });
  readonly dense = input(false, { transform: booleanAttribute });
  /** Text of the body row when there are no rows (defaults to the global config). */
  readonly emptyText = input<string | undefined>(undefined);
  /** Shows the export button; `.csv` is appended when missing. */
  readonly exportFileName = input<string | null>(null);
  readonly exportLabel = input(inject(KC_CONFIG).texts.exportLabel);
  /** `excel-es` = `;` and `,`, the CSV Excel opens split into columns in Spanish locales. */
  readonly exportPreset = input<DataTableCsvPreset>('rfc4180');
  /** Field separator (default: the preset's). */
  readonly exportDelimiter = input<DataTableCsvDelimiter | undefined>(undefined);
  /** Decimal mark (default: the preset's). */
  readonly exportDecimal = input<DataTableCsvDecimal | undefined>(undefined);
  /** `event`: the button emits `exportRequest` and the app builds its own file. */
  readonly exportMode = input<'download' | 'event'>('download');
  /** First cell of the totals row when that column is not totalled. */
  readonly totalLabel = input(inject(KC_CONFIG).texts.totalLabel);
  /** Text printed instead of the `Intl` symbol of a currency, e.g. `{ VES: 'Bs' }`. */
  readonly currencyLabels = input<Readonly<Record<string, string>> | undefined>(undefined);
  /** Row field used as key (`trackBy`). */
  readonly rowKey = input('id');
  /** Visible `<caption>`. */
  readonly caption = input('');
  /** Accessible name of the table when there is no caption. */
  readonly label = input('');
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  readonly loading = input(false, { transform: booleanAttribute });

  /** Click, Enter or Space over a row: the original row and its index in `rows`. */
  readonly rowClick = output<ItemClickEvent<DataTableRow>>();
  /** The new sort after a header click. */
  readonly sortChange = output<DataTableSortChangeEvent>();
  /** The new page, 1-based. */
  readonly pageChange = output<number>();
  /** With `exportMode="event"`: columns and every row in the visible order, for the app's file. */
  readonly exportRequest = output<DataTableExportEvent>();

  protected readonly stickyCount = computed(() =>
    resolveStickyColumns(this.stickyColumns(), this.columns().length),
  );
  /** Left offsets of the fixed columns and the width they cover, measured after each render. */
  protected readonly sticky = signal<{ lefts: number[]; width: number }>({ lefts: [], width: 0 });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly exportVisible = computed(
    () => !!this.exportFileName() || this.exportMode() === 'event',
  );

  protected readonly sort = signal<DataTableSort | null>(null);
  protected readonly page = signal(0);
  protected readonly loadingText = this.config.loadingText;

  private readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);

  protected readonly model = computed(() =>
    buildDataTableModel(this.columns(), this.rows(), {
      locale: this.resolvedLocale(),
      sort: this.sort(),
      page: this.page(),
      pageSize: this.pageSize(),
      totals: this.totals(),
      rowKey: this.rowKey(),
      totalLabel: this.totalLabel(),
      mixedCurrencyText: this.config.texts.mixedCurrencyText,
      currencyLabels: this.currencyLabels(),
    }),
  );
  protected readonly skeletonHeight = computed(() => {
    const size = this.pageSize();
    const visible = size ? Math.min(this.rows().length, size) : this.rows().length;
    return visible * ROW_HEIGHT || 240;
  });
  protected readonly showPager = computed(() => !!this.pageSize() && this.model().page.count > 1);
  protected readonly glyph = SORT_GLYPH;

  constructor() {
    // New rows keep the page when it still exists; the model clamps it otherwise.
    effect(() => {
      const count = this.model().page.count;
      if (untracked(this.page) > count - 1) this.page.set(count - 1);
    });
    // Fixed columns: offsets from the widths the browser gave the first header cells.
    afterRenderEffect(() => {
      const count = this.stickyCount();
      this.model();
      if (count === 0) return;
      const cells = this.host.querySelectorAll<HTMLElement>('thead th');
      const widths = Array.from(cells)
        .slice(0, count)
        .map((cell) => cell.getBoundingClientRect().width);
      const next = stickyColumnOffsets(widths);
      const current = untracked(this.sticky);
      if (next.width !== current.width || next.lefts.join() !== current.lefts.join()) {
        this.sticky.set(next);
      }
    });
  }

  protected toggleSort(header: DataTableHeaderView): void {
    const next = nextDataTableSort(this.sort(), header.key);
    this.sort.set(next);
    this.page.set(0);
    this.sortChange.emit({ key: header.key, direction: next?.direction ?? null });
  }

  protected goTo(delta: -1 | 1): void {
    const { index, count } = this.model().page;
    const target = Math.min(Math.max(0, index + delta), count - 1);
    if (target === index) return;
    this.page.set(target);
    this.pageChange.emit(target + 1);
  }

  protected activate(row: DataTableRowView, event?: Event): void {
    event?.preventDefault();
    this.rowClick.emit({ item: row.row, index: row.index });
  }

  /** A fixed wrap column with `maxWidth` takes it as its width, so the text wraps inside it. */
  protected stickyMinWidth(header: DataTableHeaderView, index: number): string | null {
    return index < this.stickyCount() && header.wrap && header.maxWidth ? header.maxWidth : null;
  }

  protected exportCsv(): void {
    if (this.exportMode() === 'event') {
      this.exportRequest.emit(
        dataTableExportEvent(this.columns(), this.rows(), this.sort(), this.resolvedLocale()),
      );
      return;
    }
    const name = this.exportFileName();
    if (!name || typeof document === 'undefined') return;
    const csv = dataTableCsv(this.columns(), this.rows(), this.sort(), this.resolvedLocale(), {
      preset: this.exportPreset(),
      delimiter: this.exportDelimiter(),
      decimal: this.exportDecimal(),
    });
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = /\.csv$/i.test(name) ? name : `${name}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
