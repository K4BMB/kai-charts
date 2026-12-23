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
  FunnelAlign,
  FunnelStep,
  FunnelStepView,
  TooltipState,
  ValueFormat,
  ValueFormatter,
  computeFunnelLayout,
  createValueFormatter,
  funnelTooltipRows,
  type TooltipTheme,
  type TooltipRowsFn,
} from 'kai-charts-core';
import { KcChartState } from '../core/chart-state';
import { KcChartTable } from '../core/chart-table';
import { KC_CONFIG } from '../core/config';
import { ItemClickEvent } from '../core/events';
import { observeFontSizes } from '../core/fonts';
import { observeWidth } from '../core/resize';
import { KcTooltip } from '../core/tooltip';
import { KcThemed } from '../core/themed';
import { KcEmptyTpl, KcTooltipTpl } from '../core/templates';

const PERCENT: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 1 };

/**
 * Funnel chart: how many reach each step of a process. One bar per step, its width
 * proportional to the largest value, labelled `Step · value · % of the first`; between two
 * steps, the change from the previous one (a loss in red, a rise in green: values may go up
 * when records skip steps). Zero draws a minimal bar; `null` reads `sin dato`. The geometry
 * comes from `computeFunnelLayout` of `kai-charts-core`.
 *
 * ```html
 * <kc-funnel-chart [steps]="[{ label: 'Recibidas', value: 100000 }, { label: 'Finalizadas', value: 58000 }]"
 *   label="Actas por etapa" (stepClick)="open($event.item)" />
 * ```
 */
@Component({
  selector: 'kc-funnel-chart',
  hostDirectives: [KcThemed],
  imports: [KcChartState, KcChartTable, KcTooltip],
  templateUrl: './funnel-chart.html',
  styles: `
    @import 'kai-charts-core/styles/funnel-chart.css';
    kc-funnel-chart {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'kc-chart kc-funnel-chart' },
})
export class KcFunnelChart {
  private readonly config = inject(KC_CONFIG);
  private readonly width = observeWidth(600);
  /** Font size as drawn (theme tokens included), measured after each render. */
  private readonly fonts = observeFontSizes(() => this.layout());

  /** Steps in order. */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip (R13.3). */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  readonly steps = input<readonly FunnelStep[]>([]);
  /** `center`: a funnel shape; `start`: bars aligned to the left. */
  readonly align = input<FunnelAlign>('center');
  /** Share of the first step in each label and the change between steps. */
  readonly showConversion = input(true, { transform: booleanAttribute });
  /** Bar thickness in px. The height follows the number of steps. */
  readonly barHeight = input(30, { transform: numberAttribute });
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Format of the shares (default `{ style: 'percent', maximumFractionDigits: 1 }`). */
  readonly percentFormat = input<ValueFormat | undefined>(undefined);
  /** Name of the value in the tooltip and the table. */
  readonly valueName = input(inject(KC_CONFIG).texts.valueHeader);
  /** Header of the step column of the table. */
  readonly stepHeader = input(inject(KC_CONFIG).texts.stepHeader);
  /** Text of a step without data. */
  readonly missingText = input(inject(KC_CONFIG).texts.missingText);
  /** Render the steps as an accessible, printable table below the chart. */
  readonly showTable = input(false, { transform: booleanAttribute });
  /**
   * Print-safe (R5): the step labels get `.kc-funnel__label--svg` (a halo of the surface color,
   * `paint-order: stroke`) so a serialized `<svg>` keeps them legible over the bars.
   */
  readonly printable = input(false, { transform: booleanAttribute });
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

  /** Emitted on click, Enter or Space over a step. */
  readonly stepClick = output<ItemClickEvent<FunnelStep>>();

  protected readonly tooltip = signal<TooltipState | null>(null);
  protected readonly loadingText = this.config.loadingText;
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);

  private readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  protected readonly formatter = computed(() =>
    createValueFormatter(this.resolvedLocale(), this.valueFormat()),
  );
  private readonly percentFormatter = computed(() =>
    createValueFormatter(this.resolvedLocale(), this.percentFormat() ?? PERCENT),
  );

  protected readonly isEmpty = computed(
    () => this.steps().length === 0 || this.steps().every((step) => step.value == null),
  );
  /** Height of the loading / empty state: about what the chart will take. */
  protected readonly stateHeight = computed(() =>
    Math.max(160, Math.min(this.steps().length || 5, 8) * (this.barHeight() + 26)),
  );

  protected readonly layout = computed(() =>
    computeFunnelLayout({
      texts: this.config.texts,
      width: this.width(),
      fontSize: this.fonts().tick,
      steps: this.steps(),
      align: this.align(),
      showConversion: this.showConversion(),
      format: this.formatter(),
      percentFormat: this.percentFormatter(),
      missingText: this.missingText(),
      barHeight: this.barHeight(),
    }),
  );

  /** Mirror table: value, share of the first step and of the previous one. */
  protected readonly tableCategories = computed(() => this.steps().map((step) => step.label));
  protected readonly tableSeries = computed<ChartSeries[]>(() => {
    const views = this.layout().steps;
    return [
      { name: this.valueName(), data: views.map((v) => v.value) },
      { name: this.config.texts.fromStartHeader, data: views.map((v) => v.fromStart) },
      { name: this.config.texts.fromPreviousHeader, data: views.map((v) => v.fromPrevious) },
    ];
  });
  protected readonly tableFormats = computed<(ValueFormatter | undefined)[]>(() => [
    undefined,
    this.percentFormatter(),
    this.percentFormatter(),
  ]);

  protected showTooltip(view: FunnelStepView): void {
    this.tooltip.set({
      x: view.missing ? view.textX : view.x + view.w / 2,
      y: view.missing ? view.textY - 8 : view.y,
      placement: 'top',
      title: view.step.label,
      rows: funnelTooltipRows(view, this.valueName(), this.config.texts),
      index: view.index,
    });
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected activate(view: FunnelStepView, event?: Event): void {
    event?.preventDefault();
    this.stepClick.emit({ item: view.step, index: view.index });
  }
}
