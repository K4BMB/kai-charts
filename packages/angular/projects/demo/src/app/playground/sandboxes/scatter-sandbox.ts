import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  KC_DEFAULT_PALETTE,
  KcScatterChart,
  LegendPosition,
  ReferenceLine,
  ScatterPoint,
  ScatterPointEvent,
  ScatterScale,
  ScatterSeries,
  TooltipTheme,
} from 'kai-charts';
import { SCATTER_SERIES, SCATTER_Y_TICKS } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { inputValue } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { FormatFields } from '../editors/format-fields';
import { DEFAULT_LOCALE, LegendMode, legendValue } from '../editors/formats';
import { RangeField } from '../editors/range-field';
import {
  EditorRow,
  RowsColumn,
  RowsEditor,
  SelectOption,
  cellNumber,
  cellString,
} from '../editors/rows-editor';
import { attr, bind, element, tsConst, tsLiteral } from '../editors/snippet';

/** Names of the two clouds; the select of the «Serie» column offers them. */
const SERIES_NAMES = SCATTER_SERIES.map((s) => s.name);
const SERIES_OPTIONS: readonly SelectOption[] = SERIES_NAMES.map((name) => ({
  value: name,
  label: name,
}));

const COLUMNS: readonly RowsColumn[] = [
  { key: 'series', header: 'Serie', type: 'select', options: SERIES_OPTIONS },
  { key: 'x', header: 'Día (x)', type: 'number', min: 1, max: 31, random: { min: 1, max: 30 } },
  {
    key: 'y',
    header: 'Horas (y)',
    type: 'number',
    step: 'any',
    random: { min: 0.1, max: 600, decimals: 1 },
  },
  { key: 'size', header: 'Actas (size)', type: 'number', min: 0, random: { min: 1, max: 200 } },
  { key: 'label', header: 'Etiqueta', type: 'text', placeholder: 'Título del tooltip' },
];

/** One editable row per point, with the name of its series. */
function toRows(series: readonly ScatterSeries[]): EditorRow[] {
  return series.flatMap((s) =>
    s.points.map((p) => ({
      series: s.name,
      x: typeof p.x === 'number' ? p.x : null,
      y: p.y,
      size: p.size ?? null,
      label: p.label ?? '',
    })),
  );
}

/**
 * Sandbox of `kc-scatter-chart`: one row per point (series, day, hours, records), linear or
 * logarithmic axes, medians, size legend, reference line, mirror table and `pointClick`.
 */
@Component({
  selector: 'app-scatter-sandbox',
  imports: [KcScatterChart, RowsEditor, CodeBox, EventStatus, FormatFields, RangeField],
  templateUrl: './scatter-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScatterSandbox {
  protected readonly columns = COLUMNS;
  protected readonly rows = signal<EditorRow[]>(toRows(SCATTER_SERIES));
  /** «+ Fila» adds a citizen point on the next day. */
  protected readonly newPoint = (index: number): EditorRow => ({
    series: SERIES_NAMES[1] ?? SERIES_NAMES[0],
    x: 1 + (index % 30),
    y: 1,
    size: 2,
    label: '',
  });

  // Options
  protected readonly xScale = signal<ScatterScale>('linear');
  protected readonly yScale = signal<ScatterScale>('log');
  protected readonly decadeTicks = signal(true);
  protected readonly showMedian = signal(true);
  /** `includeZero` (R9): `undefined` = the nice domain of the data, `true` forces zero, `false` fits. */
  protected readonly includeZero = signal<boolean | undefined>(undefined);
  protected readonly String = String;
  protected includeZeroOf(value: string): boolean | undefined {
    return value === 'true' ? true : value === 'false' ? false : undefined;
  }
  protected readonly showSizeLegend = signal(true);
  protected readonly legend = signal<LegendMode>('auto');
  protected readonly legendPosition = signal<LegendPosition>('bottom');
  protected readonly height = signal(300);
  protected readonly minRadius = signal(3);
  protected readonly maxRadius = signal(12);
  /** Hours of the service-level goal (`referenceLines`); blank = none. */
  protected readonly goal = signal<number | null>(null);
  protected readonly xHeader = signal('Día');
  protected readonly valueHeader = signal('Horas');
  protected readonly sizeHeader = signal('Actas');
  protected readonly tooltipTheme = signal<TooltipTheme>('dark');
  protected readonly showTable = signal(false);
  protected readonly loading = signal(false);
  protected readonly empty = signal(false);
  protected readonly label = signal('Tiempos de respuesta por canal');
  protected readonly locale = signal(DEFAULT_LOCALE);

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  /** The rows grouped back into the two series (series order fixed, points in row order). */
  protected readonly series = computed<ScatterSeries[]>(() => {
    if (this.empty()) return [{ name: SERIES_NAMES[0], points: [] }];
    const byName = new Map<string, ScatterPoint[]>(SERIES_NAMES.map((name) => [name, []]));
    for (const row of this.rows()) {
      const name = cellString(row['series']) || SERIES_NAMES[0];
      const x = cellNumber(row['x']);
      const y = cellNumber(row['y']);
      if (x === undefined || y === undefined) continue;
      const points = byName.get(name) ?? [];
      byName.set(name, points);
      const size = cellNumber(row['size']);
      const label = cellString(row['label']);
      points.push({
        x,
        y,
        ...(size !== undefined ? { size } : {}),
        ...(label ? { label } : {}),
      });
    }
    return Array.from(byName, ([name, points], i) => ({
      name,
      color: KC_DEFAULT_PALETTE[i % KC_DEFAULT_PALETTE.length],
      points,
    }));
  });
  protected readonly yTicks = computed(() =>
    this.yScale() === 'log' && this.decadeTicks() ? SCATTER_Y_TICKS : undefined,
  );
  protected readonly sizeRange = computed<[number, number]>(() => [
    Math.min(this.minRadius(), this.maxRadius()),
    Math.max(this.minRadius(), this.maxRadius()),
  ]);
  protected readonly referenceLines = computed<ReferenceLine[]>(() => {
    const goal = this.goal();
    return goal === null || !Number.isFinite(goal) ? [] : [{ value: goal, label: 'Meta' }];
  });
  protected readonly legendValue = computed(() => legendValue(this.legend()));
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected onPointClick({ series, point, index }: ScatterPointEvent): void {
    const hours = new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 2 }).format(
      point.y,
    );
    this.lastEvent.set({
      name: 'pointClick',
      summary: `${series.name} · punto ${index + 1} · ${hours} h`,
    });
  }

  private buildSnippet(): string {
    const attrs = ['[series]="series"'];
    if (this.xScale() !== 'linear') attrs.push(attr('xScale', this.xScale()));
    if (this.yScale() !== 'linear') attrs.push(attr('yScale', this.yScale()));
    const ticks = this.yTicks();
    if (ticks) attrs.push(bind('yTicks', tsLiteral(ticks)));
    if (this.showMedian()) attrs.push('showMedian');
    if (this.includeZero() !== undefined) attrs.push(bind('includeZero', this.includeZero()!));
    if (this.showSizeLegend()) attrs.push('showSizeLegend');
    if (this.legend() !== 'auto') attrs.push(bind('showLegend', this.legend()));
    if (this.legendPosition() !== 'bottom') {
      attrs.push(attr('legendPosition', this.legendPosition()));
    }
    if (this.height() !== 300) attrs.push(attr('height', String(this.height())));
    const [min, max] = this.sizeRange();
    if (min !== 3 || max !== 12) attrs.push(bind('sizeRangePx', tsLiteral([min, max])));
    if (this.referenceLines().length) {
      attrs.push(bind('referenceLines', tsLiteral(this.referenceLines())));
    }
    if (this.xHeader()) attrs.push(attr('xHeader', this.xHeader()));
    if (this.valueHeader()) attrs.push(attr('valueHeader', this.valueHeader()));
    if (this.sizeHeader()) attrs.push(attr('sizeHeader', this.sizeHeader()));
    if (this.tooltipTheme() !== 'dark') attrs.push(attr('tooltipTheme', this.tooltipTheme()));
    if (this.showTable()) attrs.push('showTable');
    if (this.label()) attrs.push(attr('label', this.label()));
    if (this.locale() !== DEFAULT_LOCALE) attrs.push(attr('locale', this.locale()));
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push('(pointClick)="onPointClick($event)"');
    return [
      element('kc-scatter-chart', attrs),
      '',
      tsConst('series', 'ScatterSeries', this.series()),
    ].join('\n');
  }
}
