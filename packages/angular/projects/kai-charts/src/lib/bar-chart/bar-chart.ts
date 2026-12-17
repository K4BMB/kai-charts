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
  LegendAlign,
  LegendMarker,
  LegendPosition,
  BarFill,
  BarGradient,
  ReferenceLine,
  BarMarker,
  BarShape,
  ChartPointEvent,
  ChartSeries,
  Orientation,
  TooltipState,
  ValueFormat,
  barTooltip,
  computeBarLayout,
  createValueFormatter,
  isEmptyData,
  isLegendVisible,
  partialCategories,
  partialLegendItem,
  resolvePartialFrom,
  resolveSeries,
  toLegendItems,
  toMarkerLegendItems,
  toggleHidden,
  type TooltipTheme,
  layoutAnnotations,
  ANNOTATION_ROOM,
  type AnnotationFlag,
  type ChartAnnotation,
  type TooltipRowsFn,
  type LegendFormatFn,
  annotationNotes,
  nearestCategoryIndex,
  sharedCategoryTooltip,
} from 'kai-charts-core';
import { legendAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KcChartTable } from '../core/chart-table';
import { KC_CONFIG } from '../core/config';
import { KcLegend } from '../core/legend';
import { observeFontSizes } from '../core/fonts';
import { optionalNumber } from '../core/inputs';
import { observeWidth } from '../core/resize';
import { KcAnnotationList, KcAnnotations, annotationTooltip } from '../core/annotations';
import { ItemClickEvent } from '../core/events';
import { KcTooltip } from '../core/tooltip';
import { KcThemed } from '../core/themed';
import { KcEmptyTpl, KcTooltipTpl, KcLegendItemTpl } from '../core/templates';

/**
 * Bar chart: vertical or horizontal, grouped or stacked. Pure SVG, responsive to its
 * container width, themed through `--kc-*` CSS tokens. All geometry comes from
 * `kai-charts-core`; this component only wires signals to the template.
 *
 * ```html
 * <kc-bar-chart [categories]="categories" [series]="series" label="Trámites por tipo" />
 * ```
 */
/** Counter for the ids of the hatch patterns (one per chart instance). */
let nextPatternId = 0;

@Component({
  selector: 'kc-bar-chart',
  hostDirectives: [KcThemed],
  imports: [KcChartState, KcChartTable, KcLegend, KcTooltip, KcAnnotations, KcAnnotationList],
  templateUrl: './bar-chart.html',
  styles: `
    @import 'kai-charts-core/styles/bar-chart.css';
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown.escape)': 'onEscape($event)',
    class: 'kc-chart kc-bar-chart',
    '[style.--kc-tick-font-size]': 'tickFontSizeToken()',
    '[style.--kc-value-font-size]': 'valueFontSizeToken()',
  },
})
export class KcBarChart {
  protected readonly config = inject(KC_CONFIG);
  private readonly width = observeWidth(600);

  /** Category labels (x axis when vertical, y axis when horizontal). */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip (R13.3). */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  /** `<ng-template kcLegendItem let-item let-index="index">`: each legend item (R13.3). */
  protected readonly legendItemTpl = contentChild(KcLegendItemTpl);
  readonly categories = input<readonly string[]>([]);
  /** One or more series, each with one value per category. */
  readonly series = input<readonly ChartSeries[]>([]);
  readonly orientation = input<Orientation>('vertical');
  /** Stack the series instead of placing them side by side. */
  readonly stacked = input(false, { transform: booleanAttribute });
  /** Chart height in px. Width always follows the container. */
  readonly height = input(280, { transform: numberAttribute });
  readonly showLegend = input<boolean | 'auto', unknown>('auto', { transform: legendAttribute });
  /** Legend above or under the plot, or none (`none` = `showLegend: false`). */
  readonly legendPosition = input<LegendPosition>(
    inject(KC_CONFIG).theme.legendPosition ?? 'bottom',
  );
  /** How the legend items line up. */
  readonly legendAlign = input<LegendAlign>(inject(KC_CONFIG).theme.legendAlign ?? 'center');
  /** Shape of the series swatches. */
  readonly legendMarker = input<LegendMarker>(inject(KC_CONFIG).theme.legendMarker ?? 'square');
  /** Font size of the axis labels in this chart, px (sets `--kc-tick-font-size`). */
  readonly tickFontSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumber,
  });
  /** Font size of the value labels in this chart, px (sets `--kc-value-font-size`). */
  readonly valueFontSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumber,
  });

  private readonly themed = inject(KcThemed);
  /** `--kc-tick-font-size` / `--kc-value-font-size`: the input or the theme's (never cleared by a null input). */
  protected readonly tickFontSizeToken = computed(() =>
    this.themed.token('--kc-tick-font-size', this.tickFontSize(), 'px'),
  );
  protected readonly valueFontSizeToken = computed(() =>
    this.themed.token('--kc-value-font-size', this.valueFontSize(), 'px'),
  );
  /** Sizes as drawn (theme tokens included), measured after each render. */
  private readonly fonts = observeFontSizes(() => this.layout());

  /** Print the value at the end of each bar (the total when stacked). */
  readonly showValues = input(false, { transform: booleanAttribute });
  readonly showGrid = input(inject(KC_CONFIG).theme.showGrid ?? true, {
    transform: booleanAttribute,
  });
  /** Hide the value axis ticks (the mockup look); grid lines are still drawn. */
  readonly showValueAxis = input(inject(KC_CONFIG).theme.showValueAxis ?? true, {
    transform: booleanAttribute,
  });
  /** Hide the category labels. */
  readonly showCategoryAxis = input(true, { transform: booleanAttribute });
  /** Share of each category band occupied by bars, 0.1–1. Thin bars: `0.25`. */
  readonly barWidth = input(0.7, { transform: numberAttribute });
  /** Empty share of each category band, 0–0.9; overrides `barWidth`. */
  readonly categoryGapRatio = input<number | undefined, unknown>(undefined, {
    transform: optionalNumber,
  });
  /** Fixed thickness of each bar (each stack), px; overrides the ratios. Capped to the band. */
  readonly barThicknessPx = input<number | undefined, unknown>(undefined, {
    transform: optionalNumber,
  });
  /** Bounds of the thickness when it comes from the ratio, px. */
  readonly barMinThicknessPx = input<number | undefined, unknown>(undefined, {
    transform: optionalNumber,
  });
  readonly barMaxThicknessPx = input<number | undefined, unknown>(undefined, {
    transform: optionalNumber,
  });
  /** Space between the bars of one group (grouped bars), px. */
  readonly barGapPx = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  /** `gradient`: every bar from light to its full color (per series: `ChartSeries.fill`). */
  readonly fill = input<BarFill>(inject(KC_CONFIG).theme.fill ?? 'solid');
  /** Direction and opacities of the gradient (`along`, `0.35` → `1`). */
  readonly gradient = input<BarGradient | undefined>(undefined);
  /** Render the data as an accessible, printable table below the chart. */
  readonly showTable = input(false, { transform: booleanAttribute });
  /** Radius of the far-end corners of each bar (away from the baseline); base and stack seams stay square. Stacked: only the outermost segment is rounded. */
  readonly barRadius = input(inject(KC_CONFIG).theme.barRadius ?? 2, {
    transform: numberAttribute,
  });
  readonly loading = input(false, { transform: booleanAttribute });
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  /** One tooltip for the whole category: moving over the plot opens it with every series (C14.9). */
  readonly tooltipShared = input(false, { transform: booleanAttribute });
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);
  /** Consumer text of each legend item (`(item, index) => string`). */
  readonly legendFormat = input<LegendFormatFn | undefined>(undefined);
  /** Accessible name of the chart; also used as the table caption. */
  readonly label = input('');

  /** Notes on categories (by label or index): a thin line and a numbered flag above the plot (C3). */
  readonly annotations = input<readonly ChartAnnotation[]>([]);
  /** List the notes under the chart (`① 9 dic · …`), for print. */
  readonly showAnnotationList = input(false, { transform: booleanAttribute });
  /** Emitted on click, Enter or Space over a flag with its first note and the category index. */
  readonly annotationClick = output<ItemClickEvent<ChartAnnotation>>();
  /** Header of the category column in the table (defaults to the global config). */
  readonly categoryHeader = input<string | undefined>(undefined);
  /** Empty-state text (defaults to the global config). */
  readonly emptyText = input<string | undefined>(undefined);
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Format of the value-axis ticks only (default `valueFormat`), e.g. compact amounts. */
  readonly axisFormat = input<ValueFormat | undefined>(undefined);
  /** Color each bar by the sign of its value (`--kc-positive` / `--kc-negative`). */
  readonly colorBySign = input(false, { transform: booleanAttribute });
  /** Goals or limits drawn across the plot (dashed, labelled); the value axis includes them. */
  readonly referenceLines = input<readonly ReferenceLine[]>([]);
  /** Per-category marks on the bar scale (e.g. p90 over a median bar); listed in the legend. */
  readonly markers = input<readonly BarMarker[]>([]);
  /**
   * First partial category (e.g. today, still open): from it to the end the bars are hatched,
   * the legend adds «Parcial» and the tooltip and table say so. `null` = none.
   */
  readonly partialFrom = input<number | null>(null);
  /** Text of the partial categories (legend, tooltip, table). */
  readonly partialLabel = input(inject(KC_CONFIG).texts.partialLabel);
  /** Unique id of the hatch pattern of this chart. */
  protected readonly patternId = `kc-partial-${++nextPatternId}`;
  /** Prefix of the ids of this chart's gradients (`kc-grad-N-<key>`). */
  protected readonly gradientPrefix = this.patternId.replace('kc-partial-', 'kc-grad-');

  /** Emitted on click, Enter or Space over a bar. */
  readonly barClick = output<ChartPointEvent>();
  /**
   * Category used as a filter (C18): its bars stay normal, the others fade (`kc-dim`,
   * `--kc-dim-opacity`). `null` = no filter. The component never changes it: it emits
   * `selectedIndexChange` with the next value (a click on the selected category → `null`; Esc → `null`).
   */
  readonly selectedIndex = input<number | null | undefined>(null);
  readonly selectedIndexChange = output<number | null>();

  protected isDim(categoryIndex: number): boolean {
    const s = this.selectedIndex();
    return s !== null && s !== undefined && s !== categoryIndex;
  }

  protected onEscape(event: Event): void {
    const s = this.selectedIndex();
    if (s === null || s === undefined) return;
    event.preventDefault();
    this.selectedIndexChange.emit(null);
  }

  protected readonly tooltip = signal<TooltipState | null>(null);
  private readonly hiddenSeries = signal<ReadonlySet<string>>(new Set());

  protected readonly formatter = computed(() =>
    createValueFormatter(this.locale() ?? this.config.locale, this.valueFormat()),
  );
  private readonly axisFormatter = computed(() => {
    const axisFormat = this.axisFormat();
    return axisFormat === undefined
      ? undefined
      : createValueFormatter(this.locale() ?? this.config.locale, axisFormat);
  });
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly tableHeader = computed(
    () => this.categoryHeader() ?? this.config.categoryHeader,
  );
  protected readonly loadingText = this.config.loadingText;

  protected readonly isEmpty = computed(() => isEmptyData(this.categories(), this.series()));
  private readonly hasPartial = computed(
    () => resolvePartialFrom(this.partialFrom(), this.categories().length) !== null,
  );
  protected readonly legendItems = computed(() => [
    ...toLegendItems(this.series(), this.hiddenSeries()),
    ...toMarkerLegendItems(this.markers(), this.hiddenSeries()),
    ...(this.hasPartial() ? [partialLegendItem(this.partialLabel(), 'hatch')] : []),
  ]);
  protected readonly legendVisible = computed(
    () =>
      this.legendPosition() !== 'none' &&
      isLegendVisible(
        this.showLegend(),
        this.series().length + this.markers().length + (this.hasPartial() ? 1 : 0),
      ),
  );
  /** Mirror table categories: partial ones carry their label. */
  protected readonly tableCategories = computed(() =>
    partialCategories(this.categories(), this.partialFrom(), this.partialLabel()),
  );
  private readonly visibleMarkers = computed(() =>
    this.markers().filter((marker) => !this.hiddenSeries().has(marker.name)),
  );
  /** Mirror table: the series, one column per marker and one per reference line. */
  /** «Nota» column of the mirror table: the annotations of each category (C3). */
  protected readonly tableNotes = computed(() =>
    annotationNotes(this.annotations(), this.categories()),
  );
  protected readonly tableSeries = computed<ChartSeries[]>(() => [
    ...this.series(),
    ...this.markers().map((m) => ({ name: m.name, data: [...m.data] })),
    ...this.referenceLines().map((r) => ({
      name: r.label,
      data: this.categories().map(() => r.value),
    })),
  ]);
  private readonly visibleSeries = computed(() =>
    resolveSeries(this.series(), this.hiddenSeries()),
  );

  protected readonly layout = computed(() =>
    computeBarLayout({
      width: this.width(),
      height: this.height(),
      horizontal: this.orientation() === 'horizontal',
      stacked: this.stacked(),
      showValues: this.showValues(),
      barRadius: this.barRadius(),
      barWidth: this.barWidth(),
      fontSize: this.tickFontSize() ?? this.fonts().tick,
      valueFontSize: Math.max(
        this.valueFontSize() ?? this.fonts().value,
        this.tickFontSize() ?? this.fonts().tick,
      ),
      categoryGapRatio: this.categoryGapRatio(),
      barThicknessPx: this.barThicknessPx(),
      barMinThicknessPx: this.barMinThicknessPx(),
      barMaxThicknessPx: this.barMaxThicknessPx(),
      barGapPx: this.barGapPx(),
      fill: this.fill(),
      gradient: this.gradient(),
      showValueAxis: this.showValueAxis(),
      showCategoryAxis: this.showCategoryAxis(),
      categories: this.categories(),
      series: this.visibleSeries(),
      format: this.formatter(),
      axisFormat: this.axisFormatter(),
      colorBySign: this.colorBySign(),
      referenceLines: this.referenceLines(),
      markers: this.visibleMarkers(),
      partialFrom: this.partialFrom(),
      partialLabel: this.partialLabel(),
      annotationRoom: this.annotations().length ? ANNOTATION_ROOM : 0,
    }),
  );

  /** `tooltipShared`: the category under the pointer, every series, anchored at its tallest bar. */
  protected onPlotMove(event: MouseEvent): void {
    if (!this.tooltipShared()) return;
    const l = this.layout();
    const svg = (event.currentTarget as SVGSVGElement | null) ?? null;
    const rect = svg?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const k = l.width / rect.width;
    const px = (event.clientX - rect.left) * k;
    const py = (event.clientY - rect.top) * k;
    const i = nearestCategoryIndex(l.categoryCenters, l.horizontal ? py : px);
    if (i === null) return;
    const bars = l.bars.filter((b) => b.categoryIndex === i);
    const x = l.horizontal
      ? Math.max(l.plot.x, ...bars.map((b) => b.x + b.w))
      : l.categoryCenters[i];
    const y = l.horizontal
      ? l.categoryCenters[i]
      : Math.min(l.plot.y + l.plot.h, ...bars.map((b) => b.y));
    this.tooltip.set(
      sharedCategoryTooltip(
        this.visibleSeries(),
        i,
        this.categories()[i] ?? '',
        x,
        y,
        this.formatter(),
        l.width,
      ),
    );
  }

  protected showTooltip(bar: BarShape): void {
    this.tooltip.set(
      barTooltip(
        this.layout(),
        this.visibleSeries(),
        bar,
        this.formatter(),
        this.config.texts.partialRowName,
      ),
    );
  }

  protected readonly annotationFlags = computed(() => {
    const annotations = this.annotations();
    if (annotations.length === 0) return [];
    const l = this.layout();
    return layoutAnnotations(annotations, this.categories(), {
      centers: l.categoryCenters,
      plot: l.plot,
      horizontal: l.horizontal,
    }).flags;
  });
  protected showAnnotation(flag: AnnotationFlag): void {
    this.tooltip.set(annotationTooltip(flag));
  }
  protected activateAnnotation(flag: AnnotationFlag): void {
    this.annotationClick.emit({ item: flag.items[0], index: flag.firstIndex });
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected toggleSeries(index: number): void {
    const names = [...this.series().map((s) => s.name), ...this.markers().map((m) => m.name)];
    const name = names[index];
    if (name !== undefined) this.hiddenSeries.set(toggleHidden(this.hiddenSeries(), name));
  }

  protected activate(bar: BarShape, event?: Event): void {
    event?.preventDefault();
    this.barClick.emit({
      seriesIndex: bar.seriesIndex,
      categoryIndex: bar.categoryIndex,
      series: bar.series,
      category: bar.category,
      value: bar.value,
    });
    this.selectedIndexChange.emit(
      this.selectedIndex() === bar.categoryIndex ? null : bar.categoryIndex,
    );
  }
}
