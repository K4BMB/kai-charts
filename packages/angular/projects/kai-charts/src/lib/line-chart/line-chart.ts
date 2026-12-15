import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  effect,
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
  ReferenceBand,
  ReferenceLine,
  bandTooltipRow,
  ChartPointEvent,
  ChartSeries,
  CurveType,
  EndLabelMode,
  LinePoint,
  TooltipState,
  ValueFormat,
  categoryTooltip,
  computeLineLayout,
  createValueFormatter,
  isEmptyData,
  isLegendVisible,
  partialCategories,
  partialLegendItem,
  forecastLegendItem,
  hasForecast,
  partialTooltipRow,
  resolvePartialFrom,
  resolveSeries,
  toLegendItems,
  toggleHidden,
  type TooltipTheme,
  forecastRowName,
  layoutAnnotations,
  ANNOTATION_ROOM,
  type AnnotationFlag,
  type ChartAnnotation,
  type TooltipRowsFn,
  type LegendFormatFn,
  annotationNotes,
  forecastCellSuffix,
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
 * Line chart: one or more series over shared categories, straight or monotone-smooth
 * (never overshoots the data), optional soft area and end values. `null` values break the
 * line. Pure SVG, responsive to its container width; all geometry comes from
 * `kai-charts-core` (`computeLineLayout`).
 *
 * ```html
 * <kc-line-chart [categories]="months" [series]="series" area showEndValues label="Jornadas" />
 * ```
 */
@Component({
  selector: 'kc-line-chart',
  hostDirectives: [KcThemed],
  imports: [KcChartState, KcChartTable, KcLegend, KcTooltip, KcAnnotations, KcAnnotationList],
  templateUrl: './line-chart.html',
  styles: `
    @import 'kai-charts-core/styles/line-chart.css';
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-line-chart',
    '[style.--kc-tick-font-size]': 'tickFontSizeToken()',
    '[style.--kc-value-font-size]': 'valueFontSizeToken()',
  },
})
export class KcLineChart {
  protected readonly config = inject(KC_CONFIG);
  private readonly width = observeWidth(600);

  /** Category labels along the x axis. */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip (R13.3). */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  /** `<ng-template kcLegendItem let-item let-index="index">`: each legend item (R13.3). */
  protected readonly legendItemTpl = contentChild(KcLegendItemTpl);
  readonly categories = input<readonly string[]>([]);
  /** One or more series, each with one value per category (`null` = gap). */
  readonly series = input<readonly ChartSeries[]>([]);
  /** `smooth` = monotone cubic (default); `linear` = straight segments. */
  readonly curve = input<CurveType>('smooth');
  /** Soft fill between each line and the baseline. */
  readonly area = input(false, { transform: booleanAttribute });
  /** Force the value axis to include zero; `false` zooms into the data range. */
  readonly includeZero = input(true, { transform: booleanAttribute });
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

  readonly showGrid = input(inject(KC_CONFIG).theme.showGrid ?? true, {
    transform: booleanAttribute,
  });
  /** Hide the value axis ticks (the mockup look); grid lines are still drawn. */
  readonly showValueAxis = input(inject(KC_CONFIG).theme.showValueAxis ?? true, {
    transform: booleanAttribute,
  });
  /** Hide the category labels. */
  readonly showCategoryAxis = input(true, { transform: booleanAttribute });
  /** Print the last value of each series next to its last point. */
  readonly showEndValues = input(false, { transform: booleanAttribute });
  /** What the end labels say: `value` (default), `name` or `both` (`Name · 963`). */
  readonly endLabel = input<EndLabelMode>('value');
  /** Radius of the points in px (they stay focusable even when tiny). */
  readonly pointRadius = input(3, { transform: numberAttribute });
  /** Render the data as an accessible, printable table below the chart. */
  readonly showTable = input(false, { transform: booleanAttribute });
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
  /** Goals or limits drawn across the plot (dashed, labelled); the value axis includes them. */
  readonly referenceLines = input<readonly ReferenceLine[]>([]);
  /**
   * First partial category (e.g. today, still open): the stretch that reaches it is dashed, its
   * points hollow, the legend adds «Parcial» and the tooltip and table say so. `null` = none.
   */
  readonly partialFrom = input<number | null>(null);
  /** Text of the partial categories (legend, tooltip, table). */
  readonly partialLabel = input(inject(KC_CONFIG).texts.partialLabel);
  /** Series that acts as «expected» and its tolerance: a translucent band around it. */
  readonly reference = input<ReferenceBand | null>(null);
  /** Fill and enlarge the points of other series that fall outside the band. */
  readonly highlightOutside = input(false, { transform: booleanAttribute });
  /** N consecutive points outside the band are joined by an alert segment. */
  readonly consecutiveAlert = input<number | null>(null);

  /** Emitted on click, Enter or Space over a point. */
  readonly pointClick = output<ChartPointEvent>();
  /** Category indexes where some series is outside the band, whenever they change. */
  readonly outsideChange = output<number[]>();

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
  protected readonly hasForecast = computed(() =>
    hasForecast(this.series(), this.categories().length),
  );
  protected readonly legendItems = computed(() => [
    ...toLegendItems(this.series(), this.hiddenSeries()),
    ...(this.hasPartial() ? [partialLegendItem(this.partialLabel(), 'dashed-hollow')] : []),
    ...(this.hasForecast() ? [forecastLegendItem(this.config.texts.projectionLabel)] : []),
  ]);
  protected readonly legendVisible = computed(
    () =>
      this.legendPosition() !== 'none' &&
      isLegendVisible(
        this.showLegend(),
        this.series().length + (this.hasPartial() ? 1 : 0) + (this.hasForecast() ? 1 : 0),
      ),
  );
  /** Mirror table categories: partial ones carry their label. */
  protected readonly tableCategories = computed(() =>
    partialCategories(this.categories(), this.partialFrom(), this.partialLabel()),
  );
  private readonly visibleSeries = computed(() =>
    resolveSeries(this.series(), this.hiddenSeries()),
  );

  protected readonly layout = computed(() =>
    computeLineLayout({
      width: this.width(),
      height: this.height(),
      categories: this.categories(),
      series: this.visibleSeries(),
      format: this.formatter(),
      axisFormat: this.axisFormatter(),
      curve: this.curve(),
      area: this.area(),
      includeZero: this.includeZero(),
      showValueAxis: this.showValueAxis(),
      showCategoryAxis: this.showCategoryAxis(),
      showEndValues: this.showEndValues(),
      endLabel: this.endLabel(),
      pointRadius: this.pointRadius(),
      referenceLines: this.referenceLines(),
      reference: this.reference(),
      consecutiveAlert: this.consecutiveAlert(),
      partialFrom: this.partialFrom(),
      partialLabel: this.partialLabel(),
      annotationRoom: this.annotations().length ? ANNOTATION_ROOM : 0,
      forecastLabel: this.config.texts.projectedLabel,
      fontSize: this.tickFontSize() ?? this.fonts().tick,
      valueFontSize: Math.max(
        this.valueFontSize() ?? this.fonts().value,
        this.tickFontSize() ?? this.fonts().tick,
      ),
      valueLineHeight: this.fonts().valueLine,
    }),
  );

  /** Mirror table: the series and one column per reference line. */
  /** «Nota» column of the mirror table: the annotations of each category (C3). */
  protected readonly tableNotes = computed(() =>
    annotationNotes(this.annotations(), this.categories()),
  );
  /** ` (proyectado)` on the projected cells of the mirror table (C2). */
  protected readonly tableCellSuffix = computed(() =>
    forecastCellSuffix(this.series(), this.categories().length, this.config.texts.projectedLabel),
  );
  protected readonly tableSeries = computed<ChartSeries[]>(() => [
    ...this.series(),
    ...this.referenceLines().map((r) => ({
      name: r.label,
      data: this.categories().map(() => r.value),
    })),
  ]);

  private lastOutside = '';

  constructor() {
    effect(() => {
      const indexes = this.reference() ? this.layout().outsideIndexes : [];
      const key = indexes.join(',');
      if (key === this.lastOutside) return;
      this.lastOutside = key;
      this.outsideChange.emit(indexes);
    });
  }

  /** `tooltipShared`: the category under the pointer, every series, anchored at its top point. */
  protected onPlotMove(event: MouseEvent): void {
    if (!this.tooltipShared()) return;
    const l = this.layout();
    const svg = (event.currentTarget as SVGSVGElement | null) ?? null;
    const rect = svg?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const px = ((event.clientX - rect.left) * l.width) / rect.width;
    const i = nearestCategoryIndex(l.categoryCenters, px);
    if (i === null) return;
    const ys = l.series.flatMap((s) =>
      s.points.filter((p) => p.categoryIndex === i).map((p) => p.y),
    );
    const y = ys.length ? Math.min(...ys) : l.plot.y;
    this.tooltip.set(
      sharedCategoryTooltip(
        this.visibleSeries(),
        i,
        this.categories()[i] ?? '',
        l.categoryCenters[i],
        y,
        this.formatter(),
        l.width,
      ),
    );
  }

  protected showTooltip(point: LinePoint): void {
    const tip = categoryTooltip(
      this.visibleSeries(),
      point.categoryIndex,
      point.seriesIndex,
      point.category,
      point.x,
      point.y,
      this.formatter(),
      this.layout().width,
    );
    const band = bandTooltipRow(
      this.layout().band?.ranges[point.categoryIndex],
      this.formatter(),
      this.config.texts.bandLabel,
    );
    const extra = [
      ...(band ? [band] : []),
      ...(point.partial
        ? [partialTooltipRow(this.layout().partialLabel, this.config.texts.partialRowName)]
        : []),
    ];
    // A projected point says so in its own row: `Proyectado = 2.690` (several series: `Nombre · Proyectado`).
    const rows = point.forecast
      ? tip.rows.map((row) =>
          row.active
            ? {
                ...row,
                name: forecastRowName(
                  row.name,
                  this.config.texts.projectedLabel,
                  this.series().length,
                ),
              }
            : row,
        )
      : tip.rows;
    this.tooltip.set(extra.length || point.forecast ? { ...tip, rows: [...rows, ...extra] } : tip);
  }

  protected readonly annotationFlags = computed(() => {
    const annotations = this.annotations();
    if (annotations.length === 0) return [];
    const l = this.layout();
    return layoutAnnotations(annotations, this.categories(), {
      centers: l.categoryCenters,
      plot: l.plot,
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
    const name = this.series()[index]?.name;
    if (name !== undefined) this.hiddenSeries.set(toggleHidden(this.hiddenSeries(), name));
  }

  protected activate(point: LinePoint, event?: Event): void {
    event?.preventDefault();
    this.pointClick.emit({
      seriesIndex: point.seriesIndex,
      categoryIndex: point.categoryIndex,
      series: point.series,
      category: point.category,
      value: point.value,
    });
  }
}
