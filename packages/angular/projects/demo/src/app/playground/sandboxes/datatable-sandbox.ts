import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  DataTableColumn,
  DataTableRow,
  DataTableSortChangeEvent,
  ItemClickEvent,
  KcDataTable,
  DataTableCsvPreset,
  DataTableExportEvent,
} from 'kai-charts';
import { REPORT_COLUMNS, REPORT_ROWS } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { inputValue } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { attr, bind, element, tsConst, tsLiteral } from '../editors/snippet';

type PageSizeKey = '5' | '10' | '25' | 'none';

/** Rows printed in the snippet; the rest are summarised in a comment. */
const SNIPPET_ROWS = 3;

/** A long free-text column (`wrap`): notes of 80–140 characters per trip. */
const NOTE_COLUMN: DataTableColumn = { key: 'note', header: 'Nota', wrap: true, minWidth: '22ch' };
const TRIP_NOTES = [
  'El conductor reportó retraso en la entrega por una vía cerrada; el cliente aceptó recibir al día siguiente.',
  'Carga revisada en el punto de control sin novedades; el combustible se pagó con la tarjeta de la flota.',
  'Se cambió una llanta en ruta y el tiempo de viaje subió dos horas; queda pendiente el reembolso del repuesto.',
  'Viaje sin incidencias.',
];

/**
 * Sandbox of `kc-data-table`: the 36 demo trips (slider to cut them), typed columns with
 * per-row currency, paging, sort, totals and CSV export; `rowClick`, `sortChange` and
 * `pageChange` status.
 */
@Component({
  selector: 'app-datatable-sandbox',
  imports: [KcDataTable, CodeBox, EventStatus],
  templateUrl: './datatable-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableSandbox {
  /** Adds the long «Nota» column with `wrap: true`. */
  protected readonly wrapNotes = signal(false);
  /** Search box, marks and bars under «Km» and «Margen» (`searchable`, `highlightMatches`, `bar`). */
  protected readonly searchable = signal(false);
  protected readonly highlight = signal(false);
  protected readonly bars = signal(false);
  protected readonly columns = computed<DataTableColumn[]>(() => {
    const base = this.wrapNotes() ? [...REPORT_COLUMNS, NOTE_COLUMN] : REPORT_COLUMNS;
    return this.bars()
      ? base.map((c) => (c.key === 'km' || c.key === 'margin' ? { ...c, bar: true } : c))
      : base;
  });
  protected readonly total = REPORT_ROWS.length;

  // Options
  protected readonly count = signal(REPORT_ROWS.length);
  protected readonly pageSize = signal<PageSizeKey>('10');
  protected readonly sortable = signal(true);
  protected readonly stickyHeader = signal(true);
  protected readonly dense = signal(false);
  protected readonly totals = signal<'auto' | 'none'>('auto');
  protected readonly exportable = signal(true);
  /** Fixed first columns, CSV flavour and who builds the file (`stickyColumns`, `export*`). */
  protected readonly stickyColumns = signal(0);
  protected readonly exportPreset = signal<DataTableCsvPreset>('rfc4180');
  protected readonly exportMode = signal<'download' | 'event'>('download');
  protected readonly caption = signal('Viajes del período');
  protected readonly loading = signal(false);
  /** Text printed instead of «Bs.S» for bolívares (`currencyLabels`); empty = the default. */
  protected readonly vesLabel = signal('');
  protected readonly currencyLabels = computed(() =>
    this.vesLabel() ? { VES: this.vesLabel() } : undefined,
  );

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  protected readonly rows = computed(() => {
    const rows = REPORT_ROWS.slice(0, this.count());
    return this.wrapNotes()
      ? rows.map((row, i) => ({ ...row, note: TRIP_NOTES[i % TRIP_NOTES.length] }))
      : rows;
  });
  protected readonly size = computed(() =>
    this.pageSize() === 'none' ? null : Number(this.pageSize()),
  );
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected onRowClick({ item, index }: ItemClickEvent<DataTableRow>): void {
    this.lastEvent.set({
      name: 'rowClick',
      summary: `${String(item['id'])} · ${String(item['route'])} (fila ${index + 1})`,
    });
  }

  protected onExportRequest({ rows, sort }: DataTableExportEvent): void {
    this.lastEvent.set({
      name: 'exportRequest',
      summary: `${rows.length} filas · ${sort ? `${sort.key} ${sort.direction}` : 'orden de entrada'}`,
    });
  }

  protected onSearchChange(search: string): void {
    this.lastEvent.set({
      name: 'searchChange',
      summary: search ? `«${search}»` : 'búsqueda vacía',
    });
  }

  protected onSortChange({ key, direction }: DataTableSortChangeEvent): void {
    this.lastEvent.set({ name: 'sortChange', summary: `${key} · ${direction ?? 'sin orden'}` });
  }

  protected onPageChange(page: number): void {
    this.lastEvent.set({ name: 'pageChange', summary: `página ${page}` });
  }

  private buildSnippet(): string {
    const attrs = ['[columns]="columns"', '[rows]="rows"'];
    attrs.push(this.size() === null ? bind('pageSize', 'null') : attr('pageSize', this.pageSize()));
    if (!this.sortable()) attrs.push(bind('sortable', false));
    if (!this.stickyHeader()) attrs.push(bind('stickyHeader', false));
    if (this.dense()) attrs.push(bind('dense', true));
    if (this.totals() === 'none') attrs.push(bind('totals', 'null'));
    if (this.exportable()) attrs.push(attr('exportFileName', 'viajes'));
    if (this.stickyColumns() > 0) attrs.push(attr('stickyColumns', String(this.stickyColumns())));
    if (this.exportPreset() !== 'rfc4180') attrs.push(attr('exportPreset', this.exportPreset()));
    if (this.exportMode() === 'event') attrs.push(attr('exportMode', 'event'));
    if (this.searchable()) attrs.push(bind('searchable', true));
    if (this.highlight()) attrs.push(bind('highlightMatches', true));
    if (this.caption()) attrs.push(attr('caption', this.caption()));
    if (this.vesLabel()) attrs.push(bind('currencyLabels', tsLiteral({ VES: this.vesLabel() })));
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push(
      '(rowClick)="onRowClick($event)"',
      '(sortChange)="onSortChange($event)"',
      '(pageChange)="onPageChange($event)"',
    );
    if (this.exportMode() === 'event') attrs.push('(exportRequest)="onExportRequest($event)"');
    if (this.searchable()) attrs.push('(searchChange)="onSearchChange($event)"');
    const rows = this.rows();
    const rest = rows.length - SNIPPET_ROWS;
    return [
      element('kc-data-table', attrs),
      '',
      tsConst('columns', 'DataTableColumn', this.columns()),
      '',
      tsConst('rows', 'DataTableRow', rows.slice(0, SNIPPET_ROWS)),
      ...(rest > 0 ? [`// … y ${rest} filas más con la misma forma`] : []),
    ].join('\n');
  }
}
