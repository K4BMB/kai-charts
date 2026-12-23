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
  ReferenceLine,
  ScatterHit,
  ScatterLayout,
  ScatterPoint,
  ScatterPointShape,
  ScatterShape,
  ScatterScale,
  ScatterSeries,
  ScatterXType,
  TooltipState,
  ValueFormat,
  computeScatterLayout,
  createValueFormatter,
  isLegendVisible,
  markerPath,
  nearestScatterPoint,
  scatterTooltip,
  seriesColor,
  toggleHidden,
  type LegendItem,
  type LegendPosition,
  type TooltipTheme,
  type TooltipRowsFn,
  type LegendFormatFn,
} from 'kai-charts-core';
import { KcChartState } from '../core/chart-state';
import { KcChartTable } from '../core/chart-table';
import { KC_CONFIG } from '../core/config';
import { observeFontSizes } from '../core/fonts';
import { KcLegend } from '../core/legend';
import { observeWidth } from '../core/resize';
import { KcTooltip } from '../core/tooltip';
import { KcThemed } from '../core/themed';
import { KcEmptyTpl, KcTooltipTpl, KcLegendItemTpl } from '../core/templates';

/** Payload of `pointClick`: the series, the original point and its index in the series. */
export interface ScatterPointEvent {
  series: ScatterSeries;
  point: ScatterPoint;
  index: number;
}

/**
 * Scatter chart: one cloud per series with a shape per series, numeric or date x, linear or
 * logarithmic axes, area-proportional sizes, medians and reference lines. Geometry comes from
 * `computeScatterLayout` of `kai-charts-core`. One tab stop: arrows walk the points
 * (left/right within the series, up/down across series), Enter/Space emit, Escape leaves.
 *
 * ```html
 * <kc-scatter-chart [series]="clouds" yScale="log" [yTicks]="[1, 10, 100, 1000]" showMedian />
 * ```
 */
@Component({
  selector: 'kc-scatter-chart',
  hostDirectives: [KcThemed],
  imports: [KcChartState, KcChartTable, KcLegend, KcTooltip],
  templateUrl: './scatter-chart.html',
  styles: `
    @import 'kai-charts-core/styles/scatter-chart.css';
    kc-scatter-chart {
      display: block;
    }
    /* Shape legend (§5): same row look as the size legend; markers in the text colour. */
    .kc-scatter__shape {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .kc-scatter__shapes path {
      fill: color-mix(in srgb, currentColor 35%, transparent);
      stroke: currentColor;
      stroke-width: 1;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'kc-chart kc-scatter' },
})
export class KcScatterChart {
  private readonly config = inject(KC_CONFIG);
  private readonly width = observeWidth(600);
  private readonly fonts = observeFontSizes(() => this.layout());

  /** One cloud per series: `{ name, color?, shape?, points: { x, y, size?, id?, label? }[] }`. */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip (R13.3). */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  /** `<ng-template kcLegendItem let-item let-index="index">`: each legend item (R13.3). */
  protected readonly legendItemTpl = contentChild(KcLegendItemTpl);
  readonly series = input<readonly ScatterSeries[]>([]);
  readonly height = input(300, { transform: numberAttribute });
  /** `number` (default) or `date` (ISO strings on x). */
  readonly xType = input<ScatterXType>('number');
  readonly xScale = input<ScatterScale>('linear');
  readonly yScale = input<ScatterScale>('linear');
  readonly xTicks = input<readonly number[] | undefined>(undefined);
  readonly yTicks = input<readonly number[] | undefined>(undefined);
  readonly xDomain = input<readonly [number, number] | undefined>(undefined);
  readonly yDomain = input<readonly [number, number] | undefined>(undefined);
  /**
   * Linear axes (R9): `true` forces zero into both domains, `false` fits the data range with one
   * tick of padding (a 10–20 cloud fills the plot). Omitted = the nice domain of the data as
   * before. `xDomain` / `yDomain` still win; log axes ignore it.
   */
  readonly includeZero = input<boolean | undefined, unknown>(undefined, {
    transform: (v) => (v === undefined || v === null ? undefined : booleanAttribute(v)),
  });
  readonly xFormat = input<ValueFormat | undefined>(undefined);
  readonly yFormat = input<ValueFormat | undefined>(undefined);
  /** Format of `size` in the tooltip (default: `yFormat`). */
  readonly sizeFormat = input<ValueFormat | undefined>(undefined);
  /** Minimum and maximum radius in px (default `[3, 12]`). */
  readonly sizeRangePx = input<readonly [number, number] | undefined>(undefined);
  /** A dashed horizontal line with `Mediana <serie> = <valor>` per series. */
  readonly showMedian = input(false, { transform: booleanAttribute });
  readonly referenceLines = input<readonly ReferenceLine[] | undefined>(undefined);
  /**
   * Shape per `ScatterPoint.shapeKey` (§5): colour = series (cohort), shape = key (status). Adds a
   * second legend row `[data-kc-part="shape-legend"]` with the keys.
   */
  readonly shapeBy = input<Record<string, ScatterShape> | null | undefined>(undefined);
  readonly showLegend = input<boolean | 'auto'>(true);
  readonly legendPosition = input<LegendPosition>('bottom');
  /** Smallest and largest marker with their values, under the chart. */
  readonly showSizeLegend = input(false, { transform: booleanAttribute });
  /** Mirror table: one row per point (excluded points included). */
  readonly showTable = input(false, { transform: booleanAttribute });
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly emptyText = input<string | undefined>(undefined);
  readonly locale = input<string | undefined>(undefined);
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);
  /** Consumer text of each legend item (`(item, index) => string`). */
  readonly legendFormat = input<LegendFormatFn | undefined>(undefined);
  /** Name of the x row in the tooltip (`Fecha`); default from the dictionary. */
  readonly xHeader = input<string | undefined>(undefined);
  /** Name of the y row and header of the mirror table (`Horas`). */
  readonly valueHeader = input<string | undefined>(undefined);
  /** Name of the size row (`Actas`). */
  readonly sizeHeader = input<string | undefined>(undefined);

  /** Click, Enter/Space (keyboard) or a second tap on a point. */
  readonly pointClick = output<ScatterPointEvent>();

  protected readonly tooltip = signal<TooltipState | null>(null);
  protected readonly hiddenSeries = signal<ReadonlySet<string>>(new Set());
  /** Key of the point the keyboard is on (`null` = none). */
  protected readonly activeKey = signal<string | null>(null);
  private lastTapKey: string | null = null;

  private readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  private readonly xFormatter = computed(() =>
    createValueFormatter(this.resolvedLocale(), this.xFormat()),
  );
  protected readonly yFormatter = computed(() =>
    createValueFormatter(this.resolvedLocale(), this.yFormat()),
  );
  private readonly sizeFormatter = computed(() =>
    this.sizeFormat() ? createValueFormatter(this.resolvedLocale(), this.sizeFormat()) : undefined,
  );
  protected readonly texts = computed(() => ({
    xHeader: this.xHeader() ?? this.config.texts.xHeader,
    valueHeader: this.valueHeader() ?? this.config.texts.valueHeader,
    sizeHeader: this.sizeHeader() ?? this.config.texts.sizeHeader,
    more: this.config.texts.moreNearby,
  }));
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly loadingText = this.config.loadingText;
  protected readonly isEmpty = computed(() => this.series().every((s) => s.points.length === 0));

  protected readonly layout = computed<ScatterLayout>(() =>
    computeScatterLayout({
      width: this.width(),
      height: this.height(),
      series: this.series(),
      hiddenNames: this.hiddenSeries(),
      xType: this.xType(),
      xScale: this.xScale(),
      yScale: this.yScale(),
      xTicks: this.xTicks(),
      yTicks: this.yTicks(),
      xDomain: this.xDomain(),
      yDomain: this.yDomain(),
      includeZero: this.includeZero(),
      xFormat: this.xFormatter(),
      yFormat: this.yFormatter(),
      sizeFormat: this.sizeFormatter(),
      sizeRangePx: this.sizeRangePx(),
      showMedian: this.showMedian(),
      referenceLines: this.referenceLines(),
      shapeBy: this.shapeBy(),
      fontSize: this.fonts().tick,
      medianLabel: this.config.texts.medianLabel,
      excludedNote: this.config.texts.excludedLogNote,
    }),
  );
  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${this.height()}`);
  /** Shape legend markers (12 × 12 px) for the `shapeBy` keys. */
  protected readonly shapeLegend = computed(() =>
    (this.layout().shapeLegend ?? []).map((s) => ({
      key: s.key,
      shape: s.shape,
      d: markerPath(s.shape, 6, 6, 4),
    })),
  );

  protected readonly legendItems = computed<LegendItem[]>(() =>
    this.series().map((s, i) => ({
      name: s.name,
      color: seriesColor(i, s.color),
      hidden: this.hiddenSeries().has(s.name),
      shape: this.layout().series[i].shape === 'circle' ? undefined : 'diamond',
    })),
  );
  protected readonly legendVisible = computed(
    () =>
      this.legendPosition() !== 'none' && isLegendVisible(this.showLegend(), this.series().length),
  );

  /** Mirror table: series · x · y · size, one row per point (excluded points too). */
  protected readonly tableCategories = computed(() => {
    const xType = this.xType();
    const rows: string[] = [];
    this.series().forEach((s) =>
      s.points.forEach((p) =>
        rows.push(
          `${s.name} · ${p.label ?? (xType === 'date' ? String(p.x) : this.xFormatter()(Number(p.x)))}`,
        ),
      ),
    );
    return rows;
  });
  protected readonly tableSeries = computed(() => {
    const ys: number[] = [];
    const sizes: (number | null)[] = [];
    this.series().forEach((s) =>
      s.points.forEach((p) => {
        ys.push(p.y);
        sizes.push(p.size ?? null);
      }),
    );
    const hasSizes = sizes.some((v) => v !== null);
    return [
      { name: this.texts().valueHeader, data: ys },
      ...(hasSizes ? [{ name: this.texts().sizeHeader, data: sizes }] : []),
    ];
  });
  protected readonly tableFormats = computed(() => [
    this.yFormatter(),
    this.sizeFormatter() ?? this.yFormatter(),
  ]);

  protected readonly activeLabel = computed(() => {
    const key = this.activeKey();
    return key ? (this.layout().points.find((p) => p.key === key)?.ariaLabel ?? null) : null;
  });

  // --- pointer -------------------------------------------------------------------------------
  protected onMove(event: MouseEvent): void {
    const hit = this.hitAt(event);
    this.tooltip.set(hit ? scatterTooltip(this.layout(), hit, this.texts()) : null);
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected onClick(event: MouseEvent): void {
    const hit = this.hitAt(event);
    if (hit) this.emitPoint(hit.point);
  }

  /** Touch: the first tap shows the tooltip, a second tap on the same point emits. */
  protected onTouch(event: TouchEvent): void {
    const touch = event.changedTouches[0];
    if (!touch) return;
    const hit = this.hitAt(touch);
    if (!hit) {
      this.lastTapKey = null;
      this.tooltip.set(null);
      return;
    }
    event.preventDefault();
    this.tooltip.set(scatterTooltip(this.layout(), hit, this.texts()));
    this.activeKey.set(hit.point.key);
    if (this.lastTapKey === hit.point.key) {
      this.emitPoint(hit.point);
      this.lastTapKey = null;
    } else {
      this.lastTapKey = hit.point.key;
    }
  }

  private hitAt(at: { clientX: number; clientY: number }): ScatterHit | null {
    const svg = (at as { target?: EventTarget | null }).target as Element | undefined;
    const root = svg?.closest ? svg.closest('svg') : null;
    const rect = root?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    const k = this.width() / rect.width;
    return nearestScatterPoint(
      this.layout(),
      (at.clientX - rect.left) * k,
      (at.clientY - rect.top) * k,
    );
  }

  // --- keyboard ------------------------------------------------------------------------------
  protected onFocus(): void {
    if (this.activeKey() === null) this.moveTo(this.layout().points[0] ?? null);
  }

  protected onBlur(): void {
    this.tooltip.set(null);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const points = this.layout().points;
    if (points.length === 0) return;
    const current = points.find((p) => p.key === this.activeKey()) ?? points[0];
    const sameSeries = points
      .filter((p) => p.seriesIndex === current.seriesIndex)
      .sort((a, b) => a.xValue - b.xValue || a.pointIndex - b.pointIndex);
    const i = sameSeries.indexOf(current);
    switch (event.key) {
      case 'ArrowRight':
        this.moveTo(sameSeries[Math.min(i + 1, sameSeries.length - 1)]);
        break;
      case 'ArrowLeft':
        this.moveTo(sameSeries[Math.max(i - 1, 0)]);
        break;
      case 'ArrowDown':
      case 'ArrowUp': {
        const order = this.layout()
          .series.filter((s) => s.count > 0)
          .map((s) => s.index);
        const j = order.indexOf(current.seriesIndex);
        const next = order[event.key === 'ArrowDown' ? j + 1 : j - 1];
        if (next === undefined) return;
        const candidates = points.filter((p) => p.seriesIndex === next);
        this.moveTo(
          candidates.reduce((best, p) =>
            Math.abs(p.xValue - current.xValue) < Math.abs(best.xValue - current.xValue) ? p : best,
          ),
        );
        break;
      }
      case 'Enter':
      case ' ':
        this.emitPoint(current);
        break;
      case 'Escape':
        this.tooltip.set(null);
        (event.currentTarget as SVGElement | null)?.blur?.();
        return;
      default:
        return;
    }
    event.preventDefault();
  }

  private moveTo(point: ScatterPointShape | null): void {
    this.activeKey.set(point?.key ?? null);
    this.tooltip.set(
      point ? scatterTooltip(this.layout(), { point, others: 0 }, this.texts()) : null,
    );
  }

  private emitPoint(shape: ScatterPointShape): void {
    const series = this.series()[shape.seriesIndex];
    if (series) this.pointClick.emit({ series, point: shape.point, index: shape.pointIndex });
  }

  protected toggleSeries(index: number): void {
    const name = this.series()[index]?.name;
    if (name !== undefined) this.hiddenSeries.set(toggleHidden(this.hiddenSeries(), name));
  }
}
