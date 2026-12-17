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
  RingItem,
  RingShape,
  TooltipState,
  TrendView,
  ValueFormat,
  computeRingLayout,
  createValueFormatter,
  describeTrend,
  type RingLegendPosition,
  type RingLineCap,
  type TooltipTheme,
  type TooltipRowsFn,
  type LegendFormatFn,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { ItemClickEvent } from '../core/events';
import { observeWidth } from '../core/resize';
import { KcTooltip } from '../core/tooltip';
import { KcTrendChip } from '../core/trend-chip';
import { KcThemed } from '../core/themed';
import { KcCenterTpl, KcEmptyTpl, KcTooltipTpl } from '../core/templates';
import { NgTemplateOutlet } from '@angular/common';

/** Default `valueFormat` of the ring chart: ratios shown as percentages (`0.917` → `91,7%`). */
const RING_FORMAT: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 1 };

/**
 * Concentric progress rings (outermost = first item) with an optional center label, value and
 * trend chip, plus a legend with the figure of each ring. Geometry comes from
 * `computeRingLayout` of `kai-charts-core`; the rendered width never exceeds `size`.
 *
 * ```html
 * <kc-ring-chart [items]="rings" centerLabel="Saldo" [centerValue]="0.917" [centerTrend]="0.038" />
 * ```
 */
@Component({
  selector: 'kc-ring-chart',
  hostDirectives: [KcThemed],
  imports: [KcChartState, KcTooltip, KcTrendChip, NgTemplateOutlet],
  templateUrl: './ring-chart.html',
  styles: `
    @import 'kai-charts-core/styles/ring-chart.css';
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown.escape)': 'onEscape($event)',
    class: 'kc-chart kc-ring',
    '[class.kc-ring--partial]': 'layout().partial',
    '[class.kc-ring--legend-right]': "legendPosition() === 'right'",
    '[style.--kc-ring-line-cap]': "token('--kc-ring-line-cap', lineCap())",
    '[style.--kc-ring-label-size]': "token('--kc-ring-label-size', centerLabelSize(), 'px')",
    '[style.--kc-ring-value-size]': "token('--kc-ring-value-size', centerValueSize(), 'px')",
    '[style.--kc-ring-value-color]': "token('--kc-ring-value-color', centerValueColor())",
  },
})
export class KcRingChart {
  private readonly config = inject(KC_CONFIG);
  private readonly width = observeWidth(600);

  /** One ring per item; `value / max` is the filled share (`max` defaults to 1). */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip (R13.3). */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  /** `<ng-template kcCenter let-text let-label="label">`: the center content (R13.3). */
  protected readonly centerTpl = contentChild(KcCenterTpl);
  readonly items = input<readonly RingItem[]>([]);
  /** Side of the square viewBox in px; the rendered width is at most this. */
  readonly size = input(200, { transform: numberAttribute });
  /** Stroke width of the rings (auto by default: the hole keeps ~45 % for the center text). */
  readonly thickness = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Space between rings in px. */
  readonly gap = input(4, { transform: numberAttribute });
  /** Small text above the center value. */
  readonly centerLabel = input('');
  /** Headline value in the center: numbers are formatted with `valueFormat`, strings as-is. */
  readonly centerValue = input<number | string | undefined>(undefined);
  /** Variation shown as a trend chip under the center value. */
  readonly centerTrend = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** When going down is the good news. */
  readonly invertTrend = input(false, { transform: booleanAttribute });
  /** Name and value per ring under the figure. */
  readonly showLegend = input(true, { transform: booleanAttribute });
  /** `bottom` (default), `right` (a column beside the rings) or `none`. */
  readonly legendPosition = input<RingLegendPosition>('bottom');
  /** Where the rings start, degrees clockwise from the top (default `0`). */
  readonly startAngle = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Where they end (default `startAngle + 360`); `-90` → `90` draws a half ring. */
  readonly endAngle = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Track of every ring (default: the ring color at `trackOpacity`, or `--kc-ring-track`). */
  readonly trackColor = input<string | undefined>(undefined);
  /** Opacity of the track when it takes the ring color (default `0.14`). */
  readonly trackOpacity = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Ends of the arcs (`--kc-ring-line-cap`; default `round`). */
  readonly lineCap = input<RingLineCap | undefined>(undefined);
  /** Font size of `centerLabel`, px (`--kc-ring-label-size`). */
  readonly centerLabelSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of `centerValue`, px (`--kc-ring-value-size`; 1.5rem). */
  readonly centerValueSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Color of `centerValue` (`--kc-ring-value-color`). */
  readonly centerValueColor = input<string | undefined>(undefined);

  private readonly themed = inject(KcThemed);
  /** Value of a token bound from an input (input → the element's own style → theme). */
  protected token(token: string, value: number | string | undefined, unit = ''): string | null {
    return this.themed.token(token, value, unit);
  }
  /** `Intl.NumberFormat` options or a custom `(value) => string`; percent with 1 decimal by default. */
  readonly valueFormat = input<ValueFormat>(RING_FORMAT);
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** Accessible name of the svg. */
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);
  /** Consumer text of each legend item (`(item, index) => string`). */
  readonly legendFormat = input<LegendFormatFn | undefined>(undefined);
  /** Empty-state text (defaults to the global config). */
  readonly emptyText = input<string | undefined>(undefined);

  /** Emitted on click, Enter or Space over a ring with the original item and its index. */
  readonly ringClick = output<ItemClickEvent<RingItem>>();
  /** Ring used as a filter (C18): the others (arcs and legend items) fade (`kc-dim`). */
  readonly selectedIndex = input<number | null | undefined>(null);
  readonly selectedIndexChange = output<number | null>();

  protected isDim(index: number): boolean {
    const s = this.selectedIndex();
    return s !== null && s !== undefined && s !== index;
  }

  protected onEscape(event: Event): void {
    const s = this.selectedIndex();
    if (s === null || s === undefined) return;
    event.preventDefault();
    this.selectedIndexChange.emit(null);
  }

  protected readonly tooltip = signal<TooltipState | null>(null);

  private readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  private readonly formatter = computed(() =>
    createValueFormatter(this.resolvedLocale(), this.valueFormat()),
  );
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly loadingText = this.config.loadingText;
  protected readonly isEmpty = computed(() => this.items().length === 0);

  protected readonly layout = computed(() =>
    computeRingLayout({
      size: this.size(),
      items: this.items(),
      format: this.formatter(),
      thickness: this.thickness(),
      gap: this.gap(),
      startAngle: this.startAngle(),
      endAngle: this.endAngle(),
      trackColor: this.trackColor(),
      trackOpacity: this.trackOpacity(),
      lineCap: this.lineCap(),
    }),
  );
  protected readonly viewBox = computed(() => this.layout().viewBox);

  protected readonly centerValueText = computed(() => {
    const value = this.centerValue();
    return typeof value === 'number' ? this.formatter()(value) : value;
  });
  protected readonly centerTrendView = computed<TrendView | null>(() => {
    const trend = this.centerTrend();
    if (trend === undefined || !Number.isFinite(trend)) return null;
    return describeTrend(trend, this.resolvedLocale(), undefined, this.invertTrend());
  });
  protected readonly hasCenter = computed(
    () =>
      !!this.centerTpl() ||
      !!this.centerLabel() ||
      this.centerValueText() !== undefined ||
      this.centerTrendView() !== null,
  );

  /** Legend text: the consumer's `legendFormat` (it then owns the value too) or the name. */
  protected legendText(ring: RingShape, index: number): string {
    const format = this.legendFormat();
    return format
      ? format({ name: ring.name, color: ring.color, hidden: false }, index)
      : ring.name;
  }

  protected showTooltip(ring: RingShape): void {
    const { cx, cy, viewBoxY } = this.layout();
    // The figure is at most `size` wide: scale the viewBox anchor to the rendered width.
    const k = Math.min(this.width(), this.size()) / this.size();
    this.tooltip.set({
      x: Math.round(cx * k * 100) / 100,
      y: Math.round((cy - ring.r - viewBoxY) * k * 100) / 100,
      placement: 'top',
      title: ring.name,
      rows: [{ name: ring.name, value: ring.valueText, color: ring.color, active: true }],
      index: ring.index,
    });
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected activate(ring: RingShape, event?: Event): void {
    event?.preventDefault();
    const item = this.items()[ring.index];
    if (item) {
      this.ringClick.emit({ item, index: ring.index });
      this.selectedIndexChange.emit(this.selectedIndex() === ring.index ? null : ring.index);
    }
  }
}
