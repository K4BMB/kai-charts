import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  ElementRef,
  afterRenderEffect,
  numberAttribute,
  contentChild,
  contentChildren,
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
  filterDataTableRows,
  resolveStickyColumns,
  stickyColumnOffsets,
  DataTableCsvDecimal,
  DataTableCsvDelimiter,
  DataTableCsvPreset,
  DataTableExportEvent,
  nextDataTableSort,
  type TableHeaderCase,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { ItemClickEvent } from '../core/events';
import { KcThemed } from '../core/themed';
import {
  KcCellTpl,
  KcEmptyTpl,
  KcHeaderTpl,
  KcToolbarTpl,
  fromInteractiveTemplate,
} from '../core/templates';
import { NgTemplateOutlet } from '@angular/common';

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
/** `selectionChange` payload (C18): the next selection, 0 or 1 row. */
export interface DataTableSelectionChange {
  key: string | null;
  row: DataTableRow | null;
  keys: string[];
  rows: DataTableRow[];
}

@Component({
  selector: 'kc-data-table',
  hostDirectives: [KcThemed],
  imports: [KcChartState, NgTemplateOutlet],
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
    '(keydown.escape)': 'onEscape($event)',
    '[class.kc-data-table--sticky]': 'stickyHeader()',
    '[class.kc-data-table--sticky-columns]': 'stickyCount() > 0',
    '[class.kc-data-table--dense]': 'dense()',
    '[class.kc-data-table--wrap]': 'model().wrap',
    '[class.kc-data-table--header-normal]': "headerCase() === 'normal'",
    '[class.kc-data-table--zebra]': 'zebra()',
    '[class.kc-data-table--bold-values]': 'boldValues()',
    '[style.--kc-table-header-size]': "token('--kc-table-header-size', headerSize(), 'px')",
    '[style.--kc-table-cell-size]': "token('--kc-table-cell-size', cellSize(), 'px')",
  },
})
export class KcDataTable {
  protected readonly config = inject(KC_CONFIG);

  private readonly themed = inject(KcThemed);
  /** Value of a token bound from an input (input → the element's own style → theme). */
  protected token(token: string, value: number | string | undefined, unit = ''): string | null {
    return this.themed.token(token, value, unit);
  }
  /** Texts of the pager (from the global dictionary). */
  protected readonly texts = this.config.texts;

  /** `<ng-template kcCell="key" let-value let-row="row">` per column (R13.3). */
  protected readonly cellTpls = contentChildren(KcCellTpl);
  /** `<ng-template kcHeader="key" let-text>` per column (R13.3). */
  protected readonly headerTpls = contentChildren(KcHeaderTpl);
  /** `<ng-template kcToolbar>`: content after the search and the export button (R13.3). */
  protected readonly toolbarTpl = contentChild(KcToolbarTpl);
  /** `<ng-template kcEmpty let-text>`: replaces the empty row text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  protected readonly cellTplMap = computed(
    () => new Map(this.cellTpls().map((t) => [t.kcCell(), t.template])),
  );
  protected readonly headerTplMap = computed(
    () => new Map(this.headerTpls().map((t) => [t.kcHeader(), t.template])),
  );
  protected columnOf(key: string): DataTableColumn | undefined {
    return this.columns().find((c) => c.key === key);
  }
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

  /** Headers in small caps (default) or as written. */
  readonly headerCase = input<TableHeaderCase>('upper');
  /** Font size of the headers, px (`--kc-table-header-size`; 0.85em). */
  readonly headerSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the body cells, px (`--kc-table-cell-size`; inherit). */
  readonly cellSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Alternate row background (`--kc-table-zebra-bg`). */
  readonly zebra = input(false, { transform: booleanAttribute });
  /** Numbers in bold (`--kc-table-value-weight`, 700). */
  readonly boldValues = input(false, { transform: booleanAttribute });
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
  /** Shows a search box over the table (every word, any order, ignoring case and accents). */
  readonly searchable = input(false, { transform: booleanAttribute });
  /** Row fields searched (default: the `text` and `badge` columns). */
  readonly searchKeys = input<readonly string[] | undefined>(undefined);
  /** Text of the search (controlled with `searchChange`, e.g. to keep it in the URL). */
  readonly search = input('');
  /** Marks the matches with `<mark data-kc-part="match">`. */
  readonly highlightMatches = input(false, { transform: booleanAttribute });

  /** Click, Enter or Space over a row: the original row and its index in `rows`. */
  readonly rowClick = output<ItemClickEvent<DataTableRow>>();
  /**
   * Key (`rowKey` field) of the selected row: `aria-selected`, `kc-data-table__row--selected` and
   * `--kc-table-selected-bg`. By key, so it survives sorting, paging and search. `null` = none.
   */
  readonly selectedKey = input<string | number | null | undefined>(null);
  /** Functional alternative to `selectedKey` (wins when both are given). */
  readonly isRowSelected = input<((row: DataTableRow, index: number) => boolean) | undefined>(
    undefined,
  );
  /** A click on the selected row drops the selection (C18). Esc always does. */
  readonly toggleable = input(true, { transform: booleanAttribute });
  /**
   * The next selection after a click (or Esc), for the app to write back into `selectedKey`:
   * `{ key, row }` (and `keys`/`rows` with 0 or 1 entries). Emitted after `rowClick`.
   */
  readonly selectionChange = output<DataTableSelectionChange>();

  protected readonly hasSelection = computed(() =>
    this.rows().some((row, i) =>
      this.isSelected({ row, index: i, key: this.keyOf(row) } as DataTableRowView),
    ),
  );

  private keyOf(row: DataTableRow): string {
    const key = this.rowKey();
    return String(row[key] ?? '');
  }

  /** Esc anywhere in the table drops the selection. */
  protected onEscape(event: Event): void {
    if (!this.hasSelection()) return;
    event.preventDefault();
    this.selectionChange.emit({ key: null, row: null, keys: [], rows: [] });
  }

  protected isSelected(row: DataTableRowView): boolean {
    const fn = this.isRowSelected();
    if (fn) return fn(row.row, row.index);
    const key = this.selectedKey();
    return key !== null && key !== undefined && String(key) === row.key;
  }
  /** The new sort after a header click. */
  readonly sortChange = output<DataTableSortChangeEvent>();
  /** The new page, 1-based. */
  readonly pageChange = output<number>();
  /** With `exportMode="event"`: columns and every row in the visible order, for the app's file. */
  readonly exportRequest = output<DataTableExportEvent>();
  /** Each change of the search text. */
  readonly searchChange = output<string>();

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
  /** The search in force: the `search` input until the user types. */
  protected readonly searchText = linkedSignal(() => this.search());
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
      search: this.searchText(),
      searchKeys: this.searchKeys(),
      highlightMatches: this.highlightMatches(),
      totalFilteredLabel: this.config.texts.totalFiltered,
      totalAllLabel: this.config.texts.totalAll,
    }),
  );
  protected readonly skeletonHeight = computed(() => {
    const size = this.pageSize();
    const visible = size ? Math.min(this.rows().length, size) : this.rows().length;
    return visible * ROW_HEIGHT || 240;
  });
  /** With a search the pager stays to count what was found, even on a single page. */
  protected readonly showPager = computed(() => {
    const { page, search } = this.model();
    return !!this.pageSize() && (page.count > 1 || (!!search && search.matched > 0));
  });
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

  protected setSearch(text: string): void {
    if (text === this.searchText()) return;
    this.searchText.set(text);
    this.page.set(0);
    this.searchChange.emit(text);
  }

  /** Esc in the box or the «Limpiar» button: empty search, focus back in the box. */
  protected clearSearch(event?: Event): void {
    event?.preventDefault();
    this.setSearch('');
    this.host.querySelector<HTMLInputElement>('.kc-data-table__search')?.focus();
  }

  protected activate(row: DataTableRowView, event?: Event): void {
    // A button or link inside a consumer template keeps its own click; the row does not emit.
    if (event && fromInteractiveTemplate(event)) return;
    event?.preventDefault();
    this.rowClick.emit({ item: row.row, index: row.index });
    const drop = this.toggleable() && this.isSelected(row);
    this.selectionChange.emit(
      drop
        ? { key: null, row: null, keys: [], rows: [] }
        : { key: row.key, row: row.row, keys: [row.key], rows: [row.row] },
    );
  }

  /** A fixed wrap column with `maxWidth` takes it as its width, so the text wraps inside it. */
  protected stickyMinWidth(header: DataTableHeaderView, index: number): string | null {
    return index < this.stickyCount() && header.wrap && header.maxWidth ? header.maxWidth : null;
  }

  protected exportCsv(): void {
    if (this.exportMode() === 'event') {
      this.exportRequest.emit(
        dataTableExportEvent(
          this.columns(),
          this.rows(),
          this.sort(),
          this.resolvedLocale(),
          this.searchText(),
          this.searchKeys(),
        ),
      );
      return;
    }
    const name = this.exportFileName();
    if (!name || typeof document === 'undefined') return;
    // What the user sees: the rows the search left, in the current order.
    const rows = filterDataTableRows(
      this.rows(),
      this.columns(),
      this.searchText(),
      this.searchKeys(),
    );
    const csv = dataTableCsv(this.columns(), rows, this.sort(), this.resolvedLocale(), {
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
