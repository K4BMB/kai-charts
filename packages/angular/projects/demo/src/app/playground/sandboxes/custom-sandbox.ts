import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  DataTableRow,
  ItemClickEvent,
  KcBarChart,
  KcCellTpl,
  KcCenterTpl,
  KcDataTable,
  KcEmptyTpl,
  KcHeaderTpl,
  KcLegendItemTpl,
  KcRingChart,
  KcToolbarTpl,
  KcTooltipTpl,
  TooltipState,
} from 'kai-charts';
import { CHANNEL_BY_DAY, CUSTOM_COLUMNS, CUSTOM_ROWS, RINGS } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { tsConst } from '../editors/snippet';

const PERCENT = new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 0 });

/** `<tag attrs>\n  children\n</tag>` with the children indented one level. */
function block(tag: string, attrs: readonly string[], children: readonly string[]): string {
  const open = attrs.length ? `<${tag}\n  ${attrs.join('\n  ')}\n>` : `<${tag}>`;
  const body = children
    .join('\n')
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
  return `${open}\n${body}\n</${tag}>`;
}

/**
 * Sandbox of the template directives (R13.3): each switch puts the consumer's own content in one
 * place of a table, a bar chart or a ring — cells, headers, toolbar, empty state, tooltip body,
 * legend items and the ring center — and the snippet shows the `ng-template` to copy.
 */
@Component({
  selector: 'app-custom-sandbox',
  imports: [
    KcBarChart,
    KcDataTable,
    KcRingChart,
    KcCellTpl,
    KcHeaderTpl,
    KcToolbarTpl,
    KcEmptyTpl,
    KcTooltipTpl,
    KcLegendItemTpl,
    KcCenterTpl,
    CodeBox,
    EventStatus,
  ],
  templateUrl: './custom-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomSandbox {
  protected readonly columns = CUSTOM_COLUMNS;
  protected readonly byDay = CHANNEL_BY_DAY;
  protected readonly rings = RINGS;

  // Switches: one per template directive
  protected readonly cell = signal(true);
  protected readonly header = signal(true);
  protected readonly toolbar = signal(true);
  protected readonly empty = signal(false);
  protected readonly tooltip = signal(true);
  protected readonly legendItem = signal(true);
  protected readonly center = signal(true);

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  protected readonly rows = computed<DataTableRow[]>(() => (this.empty() ? [] : CUSTOM_ROWS));
  /** Share of the massive channel in the whole week, for the legend item text. */
  protected readonly seriesShare = computed(() => {
    const totals = this.byDay.series.map((s) =>
      s.data.reduce<number>((sum, v) => sum + (typeof v === 'number' ? v : 0), 0),
    );
    const all = totals.reduce((a, b) => a + b, 0);
    return totals.map((t) => (all ? t / all : 0));
  });
  protected readonly code = computed(() => this.buildSnippet());

  /** `Masivo · 99 %` */
  protected legendText(name: string, index: number): string {
    return `${name} · ${PERCENT.format(this.seriesShare()[index] ?? 0)}`;
  }

  /** Share of the first series in the category of the tooltip (`42 %`). */
  protected shareOf(state: TooltipState): string {
    const i = this.byDay.categories.indexOf(state.title);
    if (i < 0) return '—';
    const values = this.byDay.series
      .map((s) => s.data[i])
      .map((v) => (typeof v === 'number' ? v : 0));
    const total = values.reduce((a, b) => a + b, 0);
    return total ? PERCENT.format(values[0] / total) : '—';
  }

  protected openDetail(row: DataTableRow): void {
    this.lastEvent.set({ name: 'botón de la celda', summary: `Ver detalle · ${row['office']}` });
  }

  protected downloadExcel(): void {
    this.lastEvent.set({ name: 'botón de la barra', summary: 'Descargar Excel' });
  }

  protected onRowClick({ item }: ItemClickEvent<DataTableRow>): void {
    this.lastEvent.set({ name: 'rowClick', summary: String(item['office']) });
  }

  private buildSnippet(): string {
    const table: string[] = [];
    if (this.cell()) {
      table.push(
        '<ng-template kcCell="office" let-value let-row="row">',
        '  {{ value }}',
        '  <button type="button" (click)="openDetail(row)">Ver detalle</button>',
        '</ng-template>',
      );
    }
    if (this.header()) {
      table.push(
        '<ng-template kcHeader="progress" let-text>',
        '  {{ text }} <small title="Actas finalizadas sobre recibidas">?</small>',
        '</ng-template>',
      );
    }
    if (this.toolbar()) {
      table.push(
        '<ng-template kcToolbar>',
        '  <button type="button" (click)="downloadExcel()">Descargar Excel</button>',
        '</ng-template>',
      );
    }
    if (this.empty()) {
      table.push(
        '<ng-template kcEmpty let-text>',
        '  <em>{{ text }}</em> · <button type="button" (click)="reload()">Cargar oficinas</button>',
        '</ng-template>',
      );
    }
    const bar: string[] = [];
    if (this.tooltip()) {
      bar.push(
        '<ng-template kcTooltip let-state>',
        '  <strong>{{ state.title }}</strong>',
        '  <div>Parte del total = {{ shareOf(state) }}</div>',
        '</ng-template>',
      );
    }
    if (this.legendItem()) {
      bar.push(
        '<ng-template kcLegendItem let-item let-index="index">',
        '  {{ item.name }} · {{ share[index] | percent }}',
        '</ng-template>',
      );
    }
    const ring: string[] = [];
    if (this.center()) {
      ring.push(
        '<ng-template kcCenter let-text let-label="label">',
        '  <strong>{{ text }}</strong>',
        '  <small>{{ label }}</small>',
        '</ng-template>',
      );
    }
    const tableAttrs = ['[columns]="columns"', '[rows]="rows"', '[pageSize]="null"'];
    if (this.toolbar()) tableAttrs.push('exportFileName="oficinas"');
    tableAttrs.push('caption="Oficinas"');
    const barAttrs = ['[categories]="categories"', '[series]="series"', 'height="220"'];
    const ringAttrs = ['[items]="rings"', 'centerLabel="Saldo"', '[centerValue]="0.917"'];
    return [
      block('kc-data-table', tableAttrs, table),
      '',
      block('kc-bar-chart', barAttrs, bar),
      '',
      block('kc-ring-chart', ringAttrs, ring),
      '',
      tsConst('columns', 'DataTableColumn', this.columns),
      tsConst('rows', 'DataTableRow', this.rows()),
    ].join('\n');
  }
}
