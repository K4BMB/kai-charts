import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  ChartPointEvent,
  ChartSeries,
  CurveType,
  EndLabelMode,
  KcLineChart,
  LabelRotation,
  ReferenceBand,
  ReferenceLine,
  LegendAlign,
  LegendMarker,
  LegendPosition,
  TooltipRowsFn,
} from 'kai-charts';
import { LINE_SAMPLE, NINETY_DAYS_LINE } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { inputValue } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { FormatFields } from '../editors/format-fields';
import {
  DEFAULT_LOCALE,
  FORMATS,
  FormatKey,
  LegendMode,
  formatLiteral,
  legendValue,
  valueFormatFor,
} from '../editors/formats';
import {
  MatrixEditor,
  PlaySeries,
  parseCategories,
  toChartSeries,
  toPlaySeries,
} from '../editors/matrix-editor';
import { attr, bind, element, tsConst, tsLiteral } from '../editors/snippet';

/** Sandbox of `kc-line-chart`: same matrix editor as the bars, line-specific options, `pointClick`. */
@Component({
  selector: 'app-line-sandbox',
  imports: [KcLineChart, MatrixEditor, CodeBox, EventStatus, FormatFields],
  templateUrl: './line-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineSandbox {
  // Data
  protected readonly categoriesText = signal(LINE_SAMPLE.categories.join('\n'));
  protected readonly series = signal<PlaySeries[]>(toPlaySeries(LINE_SAMPLE.series));

  // Options
  protected readonly curve = signal<CurveType>('smooth');
  protected readonly area = signal(false);
  protected readonly includeZero = signal(true);
  protected readonly showEndValues = signal(false);
  /** C20: scrollable category axis. */
  protected readonly scrollable = signal(false);
  protected loadNinetyDays(): void {
    this.categoriesText.set(NINETY_DAYS_LINE.categories.join('\n'));
    this.series.set(toPlaySeries(NINETY_DAYS_LINE.series));
  }
  /** What the end labels say (`endLabel`). */
  protected readonly endLabel = signal<EndLabelMode>('value');
  /** Legend placement and marker, and font sizes per role (`legend*`, `tickFontSize`, `valueFontSize`). */
  protected readonly legendPosition = signal<LegendPosition>('bottom');
  protected readonly legendAlign = signal<LegendAlign>('center');
  protected readonly legendMarker = signal<LegendMarker>('square');
  protected readonly tickFont = signal<number | null>(null);
  protected readonly valueFont = signal<number | null>(null);
  protected readonly showGrid = signal(true);
  protected readonly showValueAxis = signal(true);
  protected readonly showCategoryAxis = signal(true);
  protected readonly labelRotation = signal<LabelRotation>('auto');
  protected readonly referenceLabelAnchor = signal<'start' | 'end'>('end');
  protected readonly String = String;
  protected rotationOf(value: string): LabelRotation {
    return value === '0' ? 0 : value === '35' ? 35 : value === '45' ? 45 : 'auto';
  }
  protected readonly legend = signal<LegendMode>('auto');
  protected readonly height = signal(280);
  protected readonly pointRadius = signal(3);
  /** Goal line, band around the first series, outside points and sustained alerts. */
  protected readonly goal = signal<number | null>(null);
  protected readonly band = signal(false);
  protected readonly highlightOutside = signal(false);
  protected readonly consecutiveAlert = signal<number | null>(null);
  /** Last category partial (`partialFrom`) and its text (`partialLabel`). */
  protected readonly partialLast = signal(false);
  protected readonly partialLabel = signal('Parcial · corte 14:00');
  protected readonly partialFrom = computed(() =>
    this.partialLast() && this.categories().length ? this.categories().length - 1 : null,
  );
  protected readonly referenceLines = computed<ReferenceLine[]>(() => {
    const goal = this.goal();
    return goal === null || !Number.isFinite(goal) ? [] : [{ value: goal, label: 'Meta' }];
  });
  protected readonly reference = computed<ReferenceBand | null>(() =>
    this.band() ? { series: 0, tolerancePercent: 10 } : null,
  );
  protected readonly showTable = signal(false);
  /** «Fila con la posición»: a `tooltipRows` that reads the point index. */
  protected readonly positionRow = signal(false);
  protected readonly positionRows: TooltipRowsFn = ({ rows, index }) => [
    ...rows,
    { name: 'Posición', value: String((index ?? 0) + 1) },
  ];
  protected readonly loading = signal(false);
  protected readonly empty = signal(false);
  protected readonly label = signal('Ciudadanos atendidos por jornada');
  protected readonly locale = signal(DEFAULT_LOCALE);
  protected readonly format = signal<FormatKey>('number');

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  protected readonly categories = computed(() => parseCategories(this.categoriesText()));
  protected readonly chartSeries = computed<ChartSeries[]>(() =>
    this.empty() ? [{ name: 'Serie', data: [] }] : toChartSeries(this.series(), this.categories()),
  );
  protected readonly json = computed(() => ({
    categories: this.categories(),
    series: this.chartSeries(),
  }));
  protected readonly valueFormat = computed(() => valueFormatFor(this.format()));
  protected readonly legendValue = computed(() => legendValue(this.legend()));
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected onOutsideChange(indexes: number[]): void {
    const names = indexes.map((i) => this.categories()[i]);
    this.lastEvent.set({ name: 'outsideChange', summary: names.join(', ') || 'ninguno' });
  }

  protected onPointClick(event: ChartPointEvent): void {
    this.lastEvent.set({
      name: 'pointClick',
      summary: `${event.category} · ${event.series} = ${event.value}`,
    });
  }

  private buildSnippet(): string {
    const attrs = ['[categories]="categories"', '[series]="series"'];
    if (this.curve() !== 'smooth') attrs.push(attr('curve', this.curve()));
    if (this.area()) attrs.push('area');
    if (!this.includeZero()) attrs.push(bind('includeZero', false));
    if (this.showEndValues()) attrs.push('showEndValues');
    if (this.scrollable()) attrs.push('scrollable', 'scrollButtons');
    if (this.showEndValues() && this.endLabel() !== 'value') {
      attrs.push(attr('endLabel', this.endLabel()));
    }
    if (this.legendPosition() !== 'bottom') {
      attrs.push(attr('legendPosition', this.legendPosition()));
    }
    if (this.legendAlign() !== 'center') attrs.push(attr('legendAlign', this.legendAlign()));
    if (this.legendMarker() !== 'square') attrs.push(attr('legendMarker', this.legendMarker()));
    if (this.tickFont() !== null) attrs.push(bind('tickFontSize', String(this.tickFont())));
    if (this.valueFont() !== null) attrs.push(bind('valueFontSize', String(this.valueFont())));
    if (this.partialFrom() !== null) {
      attrs.push(bind('partialFrom', String(this.partialFrom())));
      if (this.partialLabel() !== 'Parcial') attrs.push(attr('partialLabel', this.partialLabel()));
    }
    if (!this.showGrid()) attrs.push(bind('showGrid', false));
    if (!this.showValueAxis()) attrs.push(bind('showValueAxis', false));
    if (!this.showCategoryAxis()) attrs.push(bind('showCategoryAxis', false));
    if (this.labelRotation() !== 'auto')
      attrs.push(attr('labelRotation', String(this.labelRotation())));
    if (this.referenceLabelAnchor() !== 'end' && this.referenceLines().length)
      attrs.push(attr('referenceLabelAnchor', this.referenceLabelAnchor()));
    if (this.legend() !== 'auto') attrs.push(bind('showLegend', this.legend()));
    if (this.height() !== 280) attrs.push(attr('height', String(this.height())));
    if (this.pointRadius() !== 3) attrs.push(attr('pointRadius', String(this.pointRadius())));
    if (this.showTable()) attrs.push('showTable');
    if (this.positionRow()) attrs.push(bind('tooltipRows', 'positionRows'));
    if (this.referenceLines().length)
      attrs.push(bind('referenceLines', tsLiteral(this.referenceLines())));
    if (this.reference()) attrs.push(bind('reference', tsLiteral(this.reference())));
    if (this.highlightOutside()) attrs.push('highlightOutside');
    if (this.consecutiveAlert() !== null)
      attrs.push(bind('consecutiveAlert', String(this.consecutiveAlert())));
    if (this.reference()) attrs.push('(outsideChange)="onOutsideChange($event)"');
    if (this.label()) attrs.push(attr('label', this.label()));
    if (this.locale() !== DEFAULT_LOCALE) attrs.push(attr('locale', this.locale()));
    if (this.format() !== 'number')
      attrs.push(bind('valueFormat', formatLiteral(FORMATS[this.format()])));
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push('(pointClick)="onPointClick($event)"');
    return [
      element('kc-line-chart', attrs),
      '',
      `const categories = ${tsLiteral(this.categories())};`,
      tsConst('series', 'ChartSeries', toChartSeries(this.series(), this.categories())),
      ...(this.positionRow()
        ? [
            'const positionRows: TooltipRowsFn = ({ rows, index }) => [',
            '  ...rows,',
            "  { name: 'Posición', value: String((index ?? 0) + 1) },",
            '];',
          ]
        : []),
    ].join('\n');
  }
}
