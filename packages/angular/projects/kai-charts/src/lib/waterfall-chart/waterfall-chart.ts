import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  inject,
  input,
  numberAttribute,
  output,
  signal,
  contentChild,
} from '@angular/core';
import {
  ChartSeries,
  ChartValue,
  TooltipState,
  ValueFormat,
  WaterfallColors,
  WaterfallOrientation,
  WaterfallStepKind,
  WaterfallStepView,
  computeWaterfallLayout,
  createValueFormatter,
  waterfallTooltip,
  type TooltipTheme,
  type TooltipRowsFn,
} from 'kai-charts-core';
import { KcChartState } from '../core/chart-state';
import { KcChartTable } from '../core/chart-table';
import { KC_CONFIG } from '../core/config';
import { observeWidth } from '../core/resize';
import { KcTooltip } from '../core/tooltip';
import { KcThemed } from '../core/themed';
import { KcEmptyTpl, KcTooltipTpl } from '../core/templates';

/** Payload of `stepClick`. */
export interface WaterfallStepEvent {
  index: number;
  category: string;
  value: number | null;
  cumulative: number | null;
  kind: WaterfallStepKind;
}

/**
 * Waterfall (bridge) chart: how a starting amount turns into a result step by step. Totals
 * (by default the first and the last step) stand on the axis; every other step floats from
 * the running total, going up when positive and down when negative, joined by connectors.
 * A `null` step is drawn as a focusable "sin dato" label, never as 0. With
 * `orientation="horizontal"` the steps are rows (full long names at the left, values along x).
 * The geometry and the tooltips come from `computeWaterfallLayout` / `waterfallTooltip` of
 * `kai-charts-core`.
 *
 * ```html
 * <kc-waterfall-chart [categories]="['Ingreso', 'Socio', 'Combustible', 'Peajes', 'Utilidad']"
 *   [data]="[1000, -300, -60, -10, 630]" currency="USD" label="Resultado del viaje" />
 * ```
 */
@Component({
  selector: 'kc-waterfall-chart',
  hostDirectives: [KcThemed],
  imports: [KcChartState, KcChartTable, KcTooltip],
  templateUrl: './waterfall-chart.html',
  styles: `
    @import 'kai-charts-core/styles/waterfall-chart.css';
    kc-waterfall-chart {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'kc-chart kc-waterfall-chart' },
})
export class KcWaterfallChart {
  private readonly config = inject(KC_CONFIG);
  private readonly width = observeWidth(600);

  /** One label per step. */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip (R13.3). */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  readonly categories = input<readonly string[]>([]);
  /** One value per step: positive goes up, negative goes down, `null` = no data. */
  readonly data = input<readonly ChartValue[]>([]);
  /** Steps drawn from zero with the total color (default: the first and the last). */
  readonly totalIndexes = input<readonly number[] | undefined>(undefined);
  /** Chart height in px. Width always follows the container. */
  readonly height = input(280, { transform: numberAttribute });
  /** Steps as columns (default) or as rows for long step names (~32 px per step). */
  readonly orientation = input<WaterfallOrientation>('vertical');
  /** Print each value (signed for intermediate steps) at the end of its bar. */
  readonly showValues = input(true, { transform: booleanAttribute });
  /** ISO 4217 code: values and ticks use the `Intl` currency format (whole units). */
  readonly currency = input<string | null>(null);
  /** `Intl.NumberFormat` options or a custom `(value) => string`, used without `currency`. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Format of the value-axis ticks only (default: the value format), e.g. compact amounts. */
  readonly axisFormat = input<ValueFormat | undefined>(undefined);
  /** Colors of the rising, falling and total steps (default: the sign and series tokens). */
  readonly colors = input<WaterfallColors | undefined>(undefined);
  /** Name of the value in the tooltip and the table. */
  readonly valueName = input(inject(KC_CONFIG).texts.valueHeader);
  /** Text of a step without data. */
  readonly missingText = input(inject(KC_CONFIG).texts.missingText);
  /** Render the data as an accessible, printable table below the chart. */
  readonly showTable = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);
  /** Accessible name of the chart; also used as the table caption. */
  readonly label = input('');
  /** Empty-state text (defaults to the global config). */
  readonly emptyText = input<string | undefined>(undefined);
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);

  /** Emitted on click, Enter or Space over a bar. */
  readonly stepClick = output<WaterfallStepEvent>();

  protected readonly tooltip = signal<TooltipState | null>(null);
  protected readonly loadingText = this.config.loadingText;
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly tableHeader = computed(() => this.config.categoryHeader);

  protected readonly formatter = computed(() => {
    const currency = this.currency();
    return createValueFormatter(
      this.locale() ?? this.config.locale,
      currency
        ? { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }
        : this.valueFormat(),
    );
  });

  private readonly axisFormatter = computed(() => {
    const axisFormat = this.axisFormat();
    return axisFormat === undefined
      ? undefined
      : createValueFormatter(this.locale() ?? this.config.locale, axisFormat);
  });

  protected readonly isEmpty = computed(
    () =>
      this.categories().length === 0 ||
      this.data().every((value) => value === null || value === undefined),
  );

  protected readonly layout = computed(() =>
    computeWaterfallLayout({
      cumulativeText: this.config.texts.cumulativeHeader,
      width: this.width(),
      height: this.height(),
      categories: this.categories(),
      data: this.data(),
      totalIndexes: this.totalIndexes(),
      format: this.formatter(),
      axisFormat: this.axisFormatter(),
      showValues: this.showValues(),
      colors: this.colors(),
      missingText: this.missingText(),
      orientation: this.orientation(),
    }),
  );

  /** Steps by key, so a missing label finds its step. */
  protected readonly stepByKey = computed(
    () => new Map(this.layout().steps.map((step) => [step.key, step])),
  );

  protected readonly bars = computed(() =>
    this.layout().steps.filter((step) => step.kind !== 'missing'),
  );

  /** Mirror table: the value and the running total of each step. */
  protected readonly tableSeries = computed<ChartSeries[]>(() => [
    { name: this.valueName(), data: [...this.data()] },
    {
      name: this.config.texts.cumulativeHeader,
      data: this.layout().steps.map((step) => (step.kind === 'missing' ? null : step.cumulative)),
    },
  ]);

  protected showTooltip(step: WaterfallStepView): void {
    this.tooltip.set(
      waterfallTooltip(this.layout(), step, this.valueName(), this.config.texts.cumulativeHeader),
    );
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected activate(step: WaterfallStepView, event?: Event): void {
    event?.preventDefault();
    this.stepClick.emit({
      index: step.index,
      category: step.category,
      value: step.value,
      cumulative: step.cumulative,
      kind: step.kind,
    });
  }
}
