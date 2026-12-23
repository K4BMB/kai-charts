import { NgTemplateOutlet } from '@angular/common';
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
  viewChild,
  ElementRef,
} from '@angular/core';
import {
  LegendAlign,
  LegendMarker,
  LegendPosition,
  ReferenceBand,
  LabelRotation,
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
  edgeTooltipPlacement,
} from 'kai-charts-core';
import { ScrollController, type VisibleRange } from '../core/scroll';
import { observePrinting } from '../core/printing';
import { legendAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KcChartTable } from '../core/chart-table';
import { KC_CONFIG } from '../core/config';
import { KcLegend } from '../core/legend';
import { observeFontSizes } from '../core/fonts';
import { labelRotationAttr, optionalNumber } from '../core/inputs';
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
/** Counter for the ids of the hatch patterns (one per chart instance). */
let nextPatternId = 0;

@Component({
  selector: 'kc-line-chart',
  hostDirectives: [KcThemed],
  imports: [
    NgTemplateOutlet,
    KcChartState,
    KcChartTable,
    KcLegend,
    KcTooltip,
    KcAnnotations,
    KcAnnotationList,
  ],
  templateUrl: './line-chart.html',
  styles: `
    @import 'kai-charts-core/styles/line-chart.css';
    @import 'kai-charts-core/styles/scroll.css';

    /* Partial band (R6): the hatch behind the partial categories, with or without the category axis. */
    .kc-line-chart .kc-partial-band {
      pointer-events: none;
    }

    .kc-line-chart .kc-partial-band__stripe {
      fill: var(--kc-partial-band, var(--kc-muted, currentColor));
      fill-opacity: 0.12;
    }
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
  /** `false` hides the «En curso» legend entry (R6): a chart paired with bars that already show it. */
  readonly partialLegend = input(true, { transform: booleanAttribute });
  /** Bottom labels (R2): `auto` rotates when they do not fit, `0` never, `35` / `45` = that angle. */
  readonly labelRotation = input<LabelRotation, unknown>('auto', { transform: labelRotationAttr });
  /**
   * Default anchor of the reference-line labels (R7): `end` (right edge) or `start` (left edge);
   * `referenceLines[i].labelAnchor` wins. With `showEndValues`, an `end` label that would overlap
   * an end label moves to `start` by itself.
   */
  readonly referenceLabelAnchor = input<'start' | 'end'>('end');
  /** Series that acts as «expected» and its tolerance: a translucent band around it. */
  readonly reference = input<ReferenceBand | null>(null);
  /** Fill and enlarge the points of other series that fall outside the band. */
  readonly highlightOutside = input(false, { transform: booleanAttribute });
  /** N consecutive points outside the band are joined by an alert segment. */
  readonly consecutiveAlert = input<number | null>(null);

  /** Unique id of the hatch pattern of the partial band (R6). */
  protected readonly patternId = `kc-line-partial-${++nextPatternId}`;

  /** Emitted on click, Enter or Space over a point. */
  readonly pointClick = output<ChartPointEvent>();

  // --- Scrollable category axis (C20) ---------------------------------------------------------
  /** When the categories do not fit with `minBandPx` each, the drawing scrolls; the value axis stays. */
  readonly scrollable = input(false, { transform: booleanAttribute });
  /** Minimum spacing per category, px (40: `DD/MM` upright). */
  readonly minBandPx = input(40, { transform: numberAttribute });
  /** Where the scroller starts (`end` = the latest categories). Re-applied when the data changes. */
  readonly scrollStart = input<'start' | 'end'>('end');
  /** Shows ‹ › buttons over the edges that move one viewport. */
  readonly scrollButtons = input(false, { transform: booleanAttribute });
  /** First and last category in view, whenever they change. */
  readonly visibleRangeChange = output<VisibleRange>();

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly printing = observePrinting();
  protected readonly scrollLayout = computed(() => this.layout().scroll);
  protected readonly scrollCtl = new ScrollController(
    this.scroller,
    this.scrollLayout,
    computed(() => this.layout().categoryCenters),
    computed(() => this.categories()),
    this.scrollStart,
    (range) => this.visibleRangeChange.emit(range),
  );
  protected readonly bandWidth = computed(() => {
    const l = this.layout();
    return l.categoryCenters.length ? l.plot.w / l.categoryCenters.length : 0;
  });

  /** Keyboard on the plot while scrolling: ← → category, PageUp/PageDown viewport, Home/End. */
  protected onPlotKeydown(event: KeyboardEvent): void {
    if (!this.scrollLayout()) return;
    const target = event.target as Element | null;
    const point = target?.closest<SVGElement>('[data-kc-part="point"]');
    const count = this.layout().categoryCenters.length;
    const focusPoint = (categoryIndex: number) => {
      const i = Math.max(0, Math.min(count - 1, categoryIndex));
      this.scrollCtl.reveal(i, this.bandWidth());
      const series = point?.getAttribute('data-series') ?? '0';
      const svg = (event.currentTarget as Element).querySelector('svg');
      const next =
        svg?.querySelector<SVGElement>(
          `[data-kc-part="point"][data-category="${i}"][data-series="${series}"]`,
        ) ?? svg?.querySelector<SVGElement>(`[data-kc-part="point"][data-category="${i}"]`);
      next?.focus();
    };
    const current = point ? Number(point.getAttribute('data-category')) : null;
    const range = this.scrollCtl.visibleRange();
    switch (event.key) {
      case 'ArrowRight':
        if (current !== null) focusPoint(current + 1);
        break;
      case 'ArrowLeft':
        if (current !== null) focusPoint(current - 1);
        break;
      case 'PageDown':
        this.scrollCtl.page(1);
        if (range) focusPoint(Math.min(count - 1, range.to + 1));
        break;
      case 'PageUp':
        this.scrollCtl.page(-1);
        if (range) focusPoint(Math.max(0, range.from - 1));
        break;
      case 'Home':
        this.scrollCtl.page('start');
        focusPoint(0);
        break;
      case 'End':
        this.scrollCtl.page('end');
        focusPoint(count - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  /** Tooltip coordinates for the plot box when the drawing is scrolled (C20). */
  private shiftTooltip(state: TooltipState | null, anchorX?: number): TooltipState | null {
    const s = this.scrollLayout();
    if (!state || !s) return state;
    const left = this.scrollCtl.scrollLeft();
    const x = (anchorX ?? state.x) - left;
    const placement = edgeTooltipPlacement(x - s.axisWidth, s.viewportWidth - s.axisWidth);
    return { ...state, x, placement };
  }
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
  /** The partial legend entry: there are partial categories and `partialLegend` is on. */
  private readonly partialInLegend = computed(() => this.hasPartial() && this.partialLegend());
  protected readonly legendItems = computed(() => [
    ...toLegendItems(this.series(), this.hiddenSeries()),
    ...(this.partialInLegend() ? [partialLegendItem(this.partialLabel(), 'dashed-hollow')] : []),
    ...(this.hasForecast() ? [forecastLegendItem(this.config.texts.projectionLabel)] : []),
  ]);
  protected readonly legendVisible = computed(
    () =>
      this.legendPosition() !== 'none' &&
      isLegendVisible(
        this.showLegend(),
        this.series().length + (this.partialInLegend() ? 1 : 0) + (this.hasForecast() ? 1 : 0),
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
      referenceLabelAnchor: this.referenceLabelAnchor(),
      labelRotation: this.labelRotation(),
      reference: this.reference(),
      consecutiveAlert: this.consecutiveAlert(),
      partialFrom: this.partialFrom(),
      partialLabel: this.partialLabel(),
      annotationRoom: this.annotations().length ? ANNOTATION_ROOM : 0,
      minBandPx: this.scrollable() && !this.printing() ? this.minBandPx() : undefined,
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
      this.shiftTooltip(
        sharedCategoryTooltip(
          this.visibleSeries(),
          i,
          this.categories()[i] ?? '',
          l.categoryCenters[i],
          y,
          this.formatter(),
          l.width,
        ),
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
    this.tooltip.set(
      this.shiftTooltip(
        extra.length || point.forecast ? { ...tip, rows: [...rows, ...extra] } : tip,
        point.x,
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
    if (this.scrollCtl.justDragged) return;
    this.pointClick.emit({
      seriesIndex: point.seriesIndex,
      categoryIndex: point.categoryIndex,
      series: point.series,
      category: point.category,
      value: point.value,
    });
  }
}
