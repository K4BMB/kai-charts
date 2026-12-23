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
  contentChild,
} from '@angular/core';
import {
  computeGaugeLayout,
  createValueFormatter,
  gaugeBandOf,
  gaugePercentFormatter,
  type GaugeBand,
  type GaugeClickEvent,
  type GaugeSweep,
  type GaugeTarget,
  type ValueFormat,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { observeWidth } from '../core/resize';
import { KcThemed } from '../core/themed';
import { KcCenterTpl } from '../core/templates';
import { NgTemplateOutlet } from '@angular/common';

/**
 * Gauge (meter): an arc from `min` to `max` filled up to the value, the number in the center
 * and, when given, traffic-light bands with their label and a goal mark. `role="meter"`.
 *
 * ```html
 * <kc-gauge-chart [value]="72.5" [bands]="bands" [target]="{ value: 80 }" caption="del mes" />
 * ```
 */
@Component({
  selector: 'kc-gauge-chart',
  hostDirectives: [KcThemed],
  imports: [KcChartState, NgTemplateOutlet],
  templateUrl: './gauge-chart.html',
  styles: `
    @import 'kai-charts-core/styles/gauge-chart.css';
    @import 'kai-charts-core/styles/chart-table.css';
    @import 'kai-charts-core/styles/chart-state.css';
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-gauge',
    '[class.kc-gauge--no-data]': '!loading() && !layout().hasValue',
    '[style.--kc-gauge-track]': "token('--kc-gauge-track', trackColor())",
  },
})
export class KcGaugeChart {
  private readonly config = inject(KC_CONFIG);
  private readonly themed = inject(KcThemed);
  private readonly width = observeWidth(600);

  /** The value; `null` draws only the track with «Sin datos». */
  /** `<ng-template kcCenter let-text let-label="label" let-value="value">`: the center (R13.3). */
  protected readonly centerTpl = contentChild(KcCenterTpl);
  readonly value = input<number | null | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Ends of the arc (default `0` and `100`). */
  readonly min = input(0, { transform: numberAttribute });
  readonly max = input(100, { transform: numberAttribute });
  /** `180` (half circle, default) or `240`. */
  readonly sweep = input<GaugeSweep, unknown>(180, {
    transform: (value: unknown) => (Number(value) === 240 ? 240 : 180),
  });
  /** Traffic light: `{ from, to, label?, tone?, color? }`; the center writes the label of the value's band. */
  readonly bands = input<readonly GaugeBand[]>([]);
  /** Goal: a mark across the arc and a `Meta 80 %` line. */
  readonly target = input<GaugeTarget | null | undefined>(undefined);
  /** `Intl.NumberFormat` options or `(value) => string` (default: the value as a percent of 0–100). */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Text already formatted for the center (wins over `valueFormat`). */
  readonly valueText = input<string | undefined>(undefined);
  /** Line under the gauge. */
  readonly caption = input('');
  /** Stroke of the arc, px (default 10 % of the side; `--kc-gauge-thickness` changes the stroke). */
  readonly thickness = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Largest side, px: it takes the container width up to this (default 280). */
  readonly maxSizePx = input(280, { transform: numberAttribute });
  /** Color of the value arc (default: the color of its band). */
  readonly color = input<string | undefined>(undefined);
  /** Color of the track (`--kc-gauge-track`). */
  readonly trackColor = input<string | undefined>(undefined);
  /** Accessible name of the meter. */
  readonly label = input('');
  /** Shows a mirror table with the value, its band and the goal. */
  readonly showTable = input(false, { transform: booleanAttribute });
  /**
   * Print-safe (R5): the value, the band label, the caption and the target are also drawn as
   * `<text>` inside the `<svg>` (`.kc-gauge__value--svg`…); the HTML copies keep their box but
   * get `aria-hidden` + `.kc-print-hidden`, so a serialized `<svg>` is self-describing.
   */
  readonly printable = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);

  /** Click or Enter/Space on the gauge: the value and its band. */
  readonly gaugeClick = output<GaugeClickEvent>();

  protected readonly texts = this.config.texts;
  protected readonly loadingText = this.config.loadingText;
  private readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  private readonly formatter = computed(() => {
    const format = this.valueFormat();
    return format
      ? createValueFormatter(this.resolvedLocale(), format)
      : gaugePercentFormatter(this.resolvedLocale());
  });

  protected readonly layout = computed(() =>
    computeGaugeLayout({
      width: this.width(),
      maxSizePx: this.maxSizePx(),
      value: this.value(),
      min: this.min(),
      max: this.max(),
      sweep: this.sweep(),
      bands: this.bands(),
      target: this.target(),
      thickness: this.thickness(),
      color: this.color(),
      format: this.formatter(),
      valueText: this.valueText(),
      noDataText: this.texts.emptyText,
      targetLabel: this.texts.targetLabel,
      aboveMaxText: this.texts.aboveMax,
      belowMinText: this.texts.belowMin,
    }),
  );
  /** Stroke of the arc: `--kc-gauge-thickness` or the layout's. */
  protected readonly strokeWidth = computed(
    () => `var(--kc-gauge-thickness, ${this.layout().thickness}px)`,
  );
  /** Size of the number: `--kc-gauge-value-size` or one that grows with the gauge. */
  protected readonly numberSize = computed(() => {
    const l = this.layout();
    return l.hasValue ? `var(--kc-gauge-value-size, ${l.valueFontSize}px)` : null;
  });
  /** Positions of the SVG texts (`printable`, R5): the value on the baseline of the arc, the rest under it. */
  protected readonly svgTexts = computed(() => {
    const l = this.layout();
    const base = l.height * (1 - l.centerBottom / 100);
    const small = Math.max(10, Math.round(l.size * 0.045));
    const valueSize = l.hasValue ? l.valueFontSize : small + 2;
    const lines: { key: string; cls: string; text: string; y: number; size: number }[] = [];
    let y = base + small * 0.9;
    if (l.bandLabel) {
      lines.push({ key: 'band', cls: 'kc-gauge__caption--svg', text: l.bandLabel, y, size: small });
      y += small * 1.3;
    }
    if (this.caption()) {
      lines.push({
        key: 'caption',
        cls: 'kc-gauge__caption--svg',
        text: this.caption(),
        y,
        size: small,
      });
      y += small * 1.3;
    }
    if (l.target) {
      lines.push({
        key: 'target',
        cls: 'kc-gauge__target--svg',
        text: l.target.text,
        y,
        size: small,
      });
    }
    return {
      value: { text: l.valueText, y: base - valueSize * 0.5, size: valueSize },
      lines,
      x: l.cx,
    };
  });
  protected readonly skeletonHeight = computed(() =>
    Math.round(Math.min(this.width(), this.maxSizePx()) * 0.62),
  );

  /** Value of a token bound from an input (input → the element's own style → theme). */
  protected token(token: string, value: number | string | undefined, unit = ''): string | null {
    return this.themed.token(token, value, unit);
  }

  protected activate(event?: Event): void {
    event?.preventDefault();
    const value = this.value();
    const has = typeof value === 'number' && Number.isFinite(value);
    const band = has
      ? gaugeBandOf(this.bands(), Math.min(this.max(), Math.max(this.min(), value)))
      : undefined;
    this.gaugeClick.emit({ value: has ? value : null, band: band ?? null });
  }
}
