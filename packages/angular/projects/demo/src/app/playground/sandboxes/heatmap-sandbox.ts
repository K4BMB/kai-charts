import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  HeatmapCategory,
  HeatmapCellEvent,
  HeatmapRowGroup,
  HeatmapRowSort,
  HeatmapScale,
  KcHeatmap,
  TooltipTheme,
  ValueFormat,
} from 'kai-charts';
import {
  HEATMAP_CATEGORIES,
  HEATMAP_RETURNS,
  HEATMAP_STATUS,
  HeatmapSample,
} from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { inputValue, setOptionalNumber } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { FormatFields } from '../editors/format-fields';
import { DEFAULT_LOCALE } from '../editors/formats';
import { parseCategories } from '../editors/matrix-editor';
import { RangeField } from '../editors/range-field';
import {
  EditorRow,
  RandomRange,
  RowsColumn,
  RowsEditor,
  cellNumber,
  cellString,
} from '../editors/rows-editor';
import { attr, bind, element, tsConst, tsLiteral } from '../editors/snippet';

/** Key of the editor column that holds the heatmap column `i`. */
const col = (i: number) => `c${i}`;

/** Week-over-week change of the returns matrix, in percentage points (diverging sample). */
const RETURNS_CHANGE: HeatmapSample = {
  rows: HEATMAP_RETURNS.rows,
  columns: HEATMAP_RETURNS.columns.slice(1),
  data: HEATMAP_RETURNS.data.map((row) =>
    row.slice(1).map((v, c) => (v === null || row[c] === null ? null : v - row[c])),
  ),
};

/** Sample, random range of «Aleatorio» and default label per scale. */
const SAMPLES: Record<HeatmapScale, { sample: HeatmapSample; random: RandomRange; label: string }> =
  {
    categorical: { sample: HEATMAP_STATUS, random: { min: 0, max: 3 }, label: 'Cuadre diario' },
    sequential: {
      sample: HEATMAP_RETURNS,
      random: { min: 0, max: 25 },
      label: 'Actas devueltas por oficina',
    },
    diverging: {
      sample: RETURNS_CHANGE,
      random: { min: -12, max: 12 },
      label: 'Variación semanal de devoluciones',
    },
  };

/** One editable row per heatmap row: its label and one number per column. */
function toRows(sample: HeatmapSample): EditorRow[] {
  return sample.rows.map((label, r) => {
    const row: EditorRow = { label };
    sample.columns.forEach((_, c) => (row[col(c)] = sample.data[r]?.[c] ?? null));
    return row;
  });
}

/**
 * Sandbox of `kc-heatmap`: the scale (categorical traffic light, sequential or diverging
 * gradient), the matrix as editable rows (label + one cell per column, columns typed one per
 * line), labels, totals, groups, today/partial, low-count hatch, sort, cell size and `cellClick`.
 */
@Component({
  selector: 'app-heatmap-sandbox',
  imports: [KcHeatmap, RowsEditor, CodeBox, EventStatus, FormatFields, RangeField],
  templateUrl: './heatmap-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeatmapSandbox {
  // Data
  protected readonly scale = signal<HeatmapScale>('categorical');
  protected readonly columnsText = signal(HEATMAP_STATUS.columns.join('\n'));
  protected readonly rows = signal<EditorRow[]>(toRows(HEATMAP_STATUS));
  protected readonly columns = computed(() => parseCategories(this.columnsText()));
  /** Editor columns: the row label and one number per heatmap column. */
  protected readonly editorColumns = computed<RowsColumn[]>(() => {
    const random = SAMPLES[this.scale()].random;
    return [
      { key: 'label', header: 'Fila', type: 'text', placeholder: 'Nombre' },
      ...this.columns().map((name, i) => ({
        key: col(i),
        header: name,
        type: 'number' as const,
        random,
      })),
    ];
  });
  /** «+ Fila» adds a row with the lowest value in every column. */
  protected readonly newRow = (index: number): EditorRow => {
    const row: EditorRow = { label: `Fila ${index + 1}` };
    this.columns().forEach((_, c) => (row[col(c)] = SAMPLES[this.scale()].random.min));
    return row;
  };

  // Options
  protected readonly cellLabel = signal(false);
  protected readonly rowTotals = signal(true);
  protected readonly columnTotals = signal(true);
  protected readonly grouped = signal(true);
  protected readonly showLegend = signal(true);
  protected readonly showTable = signal(false);
  protected readonly wrap = signal(false);
  protected readonly today = signal<number | undefined>(HEATMAP_STATUS.today);
  protected readonly partialFrom = signal<number | undefined>(HEATMAP_STATUS.partialFrom);
  protected readonly minCount = signal<number | undefined>(undefined);
  /** Cell side in px; `0` = the stylesheet default (28 px). */
  protected readonly cellSize = signal(0);
  protected readonly rowSort = signal<HeatmapRowSort>('none');
  protected readonly rowHeader = signal('Estación');
  protected readonly tooltipTheme = signal<TooltipTheme>('dark');
  protected readonly loading = signal(false);
  protected readonly empty = signal(false);
  protected readonly label = signal(SAMPLES.categorical.label);
  protected readonly locale = signal(DEFAULT_LOCALE);

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  protected readonly rowLabels = computed(() =>
    this.empty() ? [] : this.rows().map((r, i) => cellString(r['label']) || `Fila ${i + 1}`),
  );
  protected readonly data = computed<(number | null)[][]>(() =>
    this.rows().map((r) => this.columns().map((_, c) => cellNumber(r[col(c)]) ?? null)),
  );
  protected readonly categories = computed<HeatmapCategory[] | undefined>(() =>
    this.scale() === 'categorical' ? HEATMAP_CATEGORIES : undefined,
  );
  /** Groups from the sample while the row count allows them (4 + the rest). */
  protected readonly rowGroups = computed<HeatmapRowGroup[] | undefined>(() => {
    const count = this.rows().length;
    if (!this.grouped() || this.scale() !== 'categorical' || count <= 4) return undefined;
    return [
      { label: 'Jornada Norte', rows: 4 },
      { label: 'Jornada Sur', rows: count - 4 },
    ];
  });
  /** Details of the sample (the unbalanced day) while the matrix keeps its shape. */
  protected readonly details = computed(() =>
    this.scale() === 'categorical' ? HEATMAP_STATUS.details : undefined,
  );
  /** Sample sizes of the returns matrix, aligned by index, for the low-count hatch. */
  protected readonly counts = computed(() =>
    this.scale() === 'categorical' || this.minCount() === undefined
      ? undefined
      : this.rows().map((_, r) =>
          this.columns().map((_, c) => HEATMAP_RETURNS.counts[r]?.[c] ?? null),
        ),
  );
  protected readonly valueFormat = computed<ValueFormat | undefined>(() =>
    this.scale() === 'categorical' ? undefined : { maximumFractionDigits: 1 },
  );
  protected readonly json = computed(() => ({
    rows: this.rowLabels(),
    columns: this.columns(),
    data: this.data(),
  }));
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected readonly setOptionalNumber = setOptionalNumber;

  /** A new scale loads its own sample, random range and texts. */
  protected setScale(value: string): void {
    const scale: HeatmapScale =
      value === 'sequential' || value === 'diverging' ? value : 'categorical';
    const { sample, label } = SAMPLES[scale];
    this.scale.set(scale);
    this.columnsText.set(sample.columns.join('\n'));
    this.rows.set(toRows(sample));
    this.label.set(label);
    this.rowHeader.set(scale === 'categorical' ? 'Estación' : 'Oficina');
    this.today.set(scale === 'categorical' ? HEATMAP_STATUS.today : undefined);
    this.partialFrom.set(scale === 'categorical' ? HEATMAP_STATUS.partialFrom : undefined);
    this.minCount.set(scale === 'sequential' ? HEATMAP_RETURNS.minCount : undefined);
    this.cellLabel.set(scale !== 'categorical');
    this.rowSort.set(scale === 'sequential' ? 'total-desc' : 'none');
  }

  protected onCellClick({ rowLabel, colLabel, value, category }: HeatmapCellEvent): void {
    const shown =
      category?.label ??
      (value === null ? 'sin dato' : new Intl.NumberFormat(this.locale()).format(value));
    this.lastEvent.set({ name: 'cellClick', summary: `${rowLabel} · ${colLabel} · ${shown}` });
  }

  private buildSnippet(): string {
    const attrs = ['[rows]="rows"', '[columns]="columns"', '[data]="data"'];
    const scale = this.scale();
    if (scale === 'categorical') attrs.push('[categories]="categories"');
    else attrs.push(attr('scale', scale));
    const format = this.valueFormat();
    if (format) attrs.push(bind('valueFormat', tsLiteral(format)));
    if (this.cellLabel()) attrs.push('cellLabel');
    if (this.rowTotals()) attrs.push('rowTotals');
    if (this.columnTotals()) attrs.push('columnTotals');
    const groups = this.rowGroups();
    if (groups) attrs.push(bind('rowGroups', tsLiteral(groups)));
    if (this.details()) attrs.push('[details]="details"');
    if (this.today() !== undefined) attrs.push(bind('today', this.today()!));
    if (this.partialFrom() !== undefined) attrs.push(bind('partialFrom', this.partialFrom()!));
    if (this.counts()) attrs.push('[counts]="counts"', bind('minCount', this.minCount()!));
    if (this.rowSort() !== 'none') attrs.push(attr('rowSort', this.rowSort()));
    if (this.wrap()) attrs.push('wrap');
    if (this.cellSize() > 0) attrs.push(bind('cellSize', this.cellSize()));
    if (!this.showLegend()) attrs.push(bind('showLegend', false));
    if (this.showTable()) attrs.push('showTable');
    if (this.rowHeader()) attrs.push(attr('rowHeader', this.rowHeader()));
    if (this.tooltipTheme() !== 'dark') attrs.push(attr('tooltipTheme', this.tooltipTheme()));
    if (this.label()) attrs.push(attr('label', this.label()));
    if (this.locale() !== DEFAULT_LOCALE) attrs.push(attr('locale', this.locale()));
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push('(cellClick)="onCellClick($event)"');
    const parts = [
      element('kc-heatmap', attrs),
      '',
      tsConst('rows', 'string', this.rowLabels()),
      tsConst('columns', 'string', this.columns()),
      tsConst('data', '(number | null)[]', this.data()),
    ];
    if (scale === 'categorical') {
      parts.push(tsConst('categories', 'HeatmapCategory', HEATMAP_CATEGORIES));
    }
    const details = this.details();
    if (details) parts.push(tsConst('details', '(string | null)[]', details));
    const counts = this.counts();
    if (counts) parts.push(tsConst('counts', '(number | null)[]', counts));
    return parts.join('\n');
  }
}
