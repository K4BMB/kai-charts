import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
} from '@angular/core';
import { ChartSeries, ValueFormatter } from 'kai-charts-core';

/**
 * Mirror table of a chart: the same data as an accessible, printable `<table>`.
 * Rendered by charts when `showTable` is on.
 */
@Component({
  selector: 'kc-chart-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="kc-table-wrap" data-kc-part="mirror-table">
      <table class="kc-table">
        @if (caption()) {
          <caption>
            {{
              caption()
            }}
          </caption>
        }
        <thead>
          <tr>
            <th scope="col">{{ categoryHeader() }}</th>
            @for (s of series(); track $index) {
              <th scope="col">{{ s.name }}</th>
            }
            @if (notes()) {
              <th scope="col">{{ notesHeader() }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track $index) {
            <tr>
              <th scope="row">{{ row.category }}</th>
              @for (cell of row.cells; track $index) {
                <td>{{ cell }}</td>
              }
              @if (row.note !== null) {
                <td class="kc-table__note">{{ row.note }}</td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    @import 'kai-charts-core/styles/chart-table.css';
    kc-chart-table {
      display: block;
    }
  `,
})
export class KcChartTable {
  readonly categories = input.required<readonly string[]>();
  readonly series = input.required<readonly ChartSeries[]>();
  readonly format = input.required<ValueFormatter>();
  /** Per-column formatters (e.g. a percent column); `format` for the others. */
  readonly formats = input<readonly (ValueFormatter | undefined)[]>([]);
  readonly caption = input('');
  readonly categoryHeader = input('');
  /** Text for `null`/`undefined` cells. */
  readonly emptyText = input('—');
  /** Suffix per cell (`(seriesIndex, categoryIndex) => ' (proyectado)'`); `null` adds nothing. */
  readonly cellSuffix = input<((seriesIndex: number, categoryIndex: number) => string) | null>(
    null,
  );
  /** «Nota» column: one text per category (`annotationNotes`); `null` draws no column. */
  readonly notes = input<readonly string[] | null>(null);
  readonly notesHeader = input('Nota');

  protected readonly rows = computed(() => {
    const format = this.format();
    const formats = this.formats();
    const series = this.series();
    const empty = this.emptyText();
    const suffix = this.cellSuffix();
    const notes = this.notes();
    return this.categories().map((category, i) => ({
      category,
      cells: series.map((s, col) => {
        const value = s.data[i];
        const text = value == null ? empty : (formats[col] ?? format)(value);
        return value == null || !suffix ? text : text + suffix(col, i);
      }),
      note: notes ? (notes[i] ?? '') : null,
    }));
  });
}
