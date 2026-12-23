import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
} from '@angular/core';
import {
  ChartValue,
  TrendView,
  ValueFormat,
  computeSparkline,
  createValueFormatter,
  describeTarget,
  describeTrend,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KC_CONFIG } from '../core/config';
import { KcTrendChip } from '../core/trend-chip';
import { KcThemed } from '../core/themed';

/**
 * Marks the element projected as the icon of a `kc-kpi-card`. It carries no logic: the card
 * queries it to know whether an icon exists and renders the tinted circle only then.
 * Import it together with `KcKpiCard` wherever the icon is projected.
 *
 * ```html
 * <kc-kpi-card label="Jornadas" [value]="128">
 *   <svg kcIcon viewBox="0 0 24 24">…</svg>
 * </kc-kpi-card>
 * ```
 */
@Directive({ selector: '[kcIcon]' })
export class KcIcon {}

/**
 * Marks the element projected as the footer of a `kc-kpi-card` (R11): plain content (a link,
 * a note) rendered under the spark/target row. The card never navigates by itself.
 *
 * ```html
 * <kc-kpi-card label="Sin foto" [value]="12">
 *   <a kcFooter routerLink="/estudiantes">Ver detalle</a>
 * </kc-kpi-card>
 * ```
 */
@Directive({ selector: '[kcFooter]' })
export class KcFooter {}

/**
 * KPI card: label, headline value, optional trend chip and secondary text, with an optional
 * projected icon inside an accent-tinted circle. Numbers are formatted with the chart locale;
 * strings render as-is. All derived state (trend direction/tone/text) comes from
 * `kai-charts-core`.
 *
 * ```html
 * <kc-kpi-card label="Jornadas ejecutadas" [value]="128" [trend]="0.12" subtext="vs período anterior" />
 * ```
 */
let gradientCounter = 0;

@Component({
  selector: 'kc-kpi-card',
  hostDirectives: [KcThemed],
  imports: [KcTrendChip],
  templateUrl: './kpi-card.html',
  styles: `
    @import 'kai-charts-core/styles/kpi-card.css';
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-kpi',
    '[class.kc-kpi--loading]': 'loading()',
    '[class.kc-kpi--card]': "variant() === 'card'",
    '[class.kc-kpi--plain]': "variant() === 'plain'",
    '[class.kc-kpi--compact]': "variant() === 'compact'",
    '[class.kc-kpi--truncate]': 'truncated()',
    '[class.kc-kpi--stacked]': "layout() === 'stacked'",
    '[class.kc-kpi--align-start]': "layout() === 'stacked' && resolvedAlign() === 'start'",
    '[style.--kc-kpi-spark-width]': "token('--kc-kpi-spark-width', sparkWidth(), 'px')",
    '[style.--kc-kpi-spark-height]': "token('--kc-kpi-spark-height', sparkHeight(), 'px')",
    '[style.--kc-kpi-accent]': 'accentToken()',
    '[attr.aria-label]': 'ariaLabel()',
    '[style.--kc-kpi-accent-surface]': "token('--kc-kpi-accent-surface', accentSurface())",
    '[style.--kc-kpi-icon-circle-size]':
      "token('--kc-kpi-icon-circle-size', iconCircleSize(), 'px')",
    '[style.--kc-kpi-icon-size]': "token('--kc-kpi-icon-size', iconSize(), 'px')",
    '[style.--kc-kpi-label-size]': "token('--kc-kpi-label-size', labelSize(), 'px')",
    '[style.--kc-kpi-value-size]': "token('--kc-kpi-value-size', valueSize(), 'px')",
    '[style.--kc-kpi-meta-size]': "token('--kc-kpi-meta-size', metaSize(), 'px')",
    '[attr.role]': 'loading() ? "status" : "group"',
    '[attr.aria-busy]': 'loading() ? "true" : null',
  },
})
export class KcKpiCard {
  private readonly config = inject(KC_CONFIG);
  /** Unique id of the spark area gradient (`kc-grad-N`), one per card (C19.1). */
  protected readonly gradientId = `kc-grad-${++gradientCounter}`;
  private readonly icon = contentChild(KcIcon);
  private readonly footer = contentChild(KcFooter);

  /** Title of the indicator. */
  readonly label = input.required<string>();
  /** Headline value: numbers are formatted with `valueFormat`, strings are rendered verbatim. */
  readonly value = input<number | string | undefined>(undefined);
  /** Secondary line next to the trend (`vs período anterior`). */
  readonly subtext = input<string | undefined>('');
  /** Variation shown as a trend chip; a ratio by default (`0.12` → `+12%`). */
  readonly trend = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** `Intl.NumberFormat` options or a custom formatter for the trend (defaults to `KC_TREND_FORMAT`). */
  readonly trendFormat = input<ValueFormat | undefined>(undefined);
  /** When going down is the good news (costs, incidents, waiting time). */
  readonly invertTrend = input(false, { transform: booleanAttribute });
  /** `Intl.NumberFormat` options or a custom `(value) => string` for the headline value. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** Accent color of the icon circle (`--kc-kpi-accent`); defaults to the first palette color. */
  readonly color = input<string | undefined>(undefined);
  private readonly themed = inject(KcThemed);
  /** `--kc-kpi-accent`: `color`, else the element's own style. */
  protected readonly accentToken = computed(() =>
    this.themed.token('--kc-kpi-accent', this.color()),
  );
  /** Shows the skeleton instead of the texts. */
  readonly loading = input(false, { transform: booleanAttribute });
  /**
   * Empty state (R10): keeps the icon, the label, the `reserveSlots` layout and the `aria-label`
   * and prints this text where the value goes; spark, target and trend are not drawn.
   * `loading` wins over it.
   */
  readonly emptyText = input<string | undefined>(undefined);
  /** Mini trend under the number: the last N values, `null` = gap (C6). */
  readonly spark = input<readonly ChartValue[] | undefined>(undefined);
  /** The last spark value is partial: hollow dot. */
  readonly sparkPartialLast = input(false, { transform: booleanAttribute });
  /** Goal: a thin bar of `value / target` and `90% de la meta` under the number. */
  readonly target = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Words after the percentage (default: the dictionary's `ofTarget`, `de la meta`). */
  readonly targetLabel = input<string | undefined>(undefined);
  /**
   * `card` draws the card frame (border, surface background, padding) around the KPI; `compact` is
   * one row with a 46 px circle, a 14 px label, a 24 px value and the note in one line.
   */
  readonly variant = input<'plain' | 'card' | 'compact'>('plain');
  /**
   * `side` (default): icon at the left of the texts. `stacked` (C19): icon and title together,
   * then value, mini trend, bar and notes, aligned with `align` (centered by default), nothing
   * truncated.
   */
  readonly layout = input<'side' | 'stacked'>('side');
  /** Alignment of the stacked block; default `center` in `stacked`, `start` otherwise. */
  readonly align = input<'start' | 'center' | undefined>(undefined);
  /** Shade the area under the mini trend (one shape per run, gradient of the accent). */
  readonly sparkArea = input(false, { transform: booleanAttribute });
  /** Size of the mini trend drawing (also `--kc-kpi-spark-width/-height`). */
  readonly sparkWidth = input<number | undefined, unknown>(undefined, {
    transform: (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
  });
  readonly sparkHeight = input<number | undefined, unknown>(undefined, {
    transform: (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
  });
  /** Number behind a text `value` («36 de 38» → 36) for the bar against `target`. */
  readonly targetValue = input<number | undefined, unknown>(undefined, {
    transform: (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
  });
  /** Between the target text and `subtext` in `stacked` (default ` · `). */
  readonly metaSeparator = input<string | undefined>(undefined);
  /** Keep the place of the mini trend and of the bar even without them (even rows). */
  readonly reserveSlots = input(false, { transform: booleanAttribute });

  protected readonly resolvedAlign = computed(
    () => this.align() ?? (this.layout() === 'stacked' ? 'center' : 'start'),
  );
  /** Side of the icon circle, px (`--kc-kpi-icon-circle-size`; 48, compact 46). */
  readonly iconCircleSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Size of the icon drawing, px (`--kc-kpi-icon-size`; 22). */
  readonly iconSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Background of the icon circle (`--kc-kpi-accent-surface`; the accent at 12 %). */
  readonly accentSurface = input<string | undefined>(undefined);
  /** Font size of the label, px (`--kc-kpi-label-size`; compact 14). */
  readonly labelSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the value, px (`--kc-kpi-value-size`; 1.7rem, compact 24). */
  readonly valueSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the trend and note line, px (`--kc-kpi-meta-size`; compact 12). */
  readonly metaSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Label and note in one line with «…» (the full text goes to `title`); compact does it by default. */
  readonly truncate = input<boolean | undefined, unknown>(undefined, {
    transform: (value: unknown) => (value === undefined ? undefined : booleanAttribute(value)),
  });

  protected readonly truncated = computed(() => this.truncate() ?? this.variant() === 'compact');
  protected readonly labelTitle = computed(() => (this.truncated() ? this.label() : null));

  /** Value of a token bound from an input (input → the element's own style → theme). */
  protected token(token: string, value: number | string | undefined, unit = ''): string | null {
    return this.themed.token(token, value, unit);
  }

  protected readonly hasIcon = computed(() => this.icon() !== undefined);
  protected readonly hasFooter = computed(() => this.footer() !== undefined);
  /** The footer line is drawn with projected content or when `reserveSlots` keeps its room. */
  protected readonly showFooter = computed(() => this.hasFooter() || this.reserveSlots());
  /** `emptyText` set (and not loading): the sentence replaces the value, spark, target and trend. */
  protected readonly isEmpty = computed(() => !this.loading() && !!this.emptyText());

  private readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  private readonly formatter = computed(() =>
    createValueFormatter(this.resolvedLocale(), this.valueFormat()),
  );

  protected readonly valueText = computed(() => {
    const value = this.value();
    return typeof value === 'number' ? this.formatter()(value) : (value ?? '');
  });

  protected readonly trendView = computed<TrendView | null>(() => {
    const trend = this.trend();
    if (trend === undefined || !Number.isFinite(trend)) return null;
    return describeTrend(trend, this.resolvedLocale(), this.trendFormat(), this.invertTrend());
  });

  protected readonly hasMeta = computed(() => this.trendView() !== null || !!this.subtext());

  protected readonly sparkline = computed(() => {
    const values = this.spark();
    if (!values || values.length === 0) return null;
    const stacked = this.layout() === 'stacked';
    const layout = computeSparkline(values, {
      width: this.sparkWidth() ?? (stacked ? 200 : 100),
      height: this.sparkHeight() ?? (stacked ? 32 : 28),
      padding: stacked ? 4 : 3,
    });
    return layout.empty ? null : layout;
  });
  /** Size of the last dot: `--kc-kpi-spark-dot-radius` is applied by CSS in `stacked`; 2.5 otherwise. */
  protected readonly sparkDotRadius = computed(() => (this.layout() === 'stacked' ? 3.5 : 2.5));
  protected readonly sparkViewBox = computed(() => {
    const s = this.sparkline();
    return s ? `0 0 ${s.width} ${s.height}` : '';
  });

  protected readonly targetView = computed(() => {
    const target = this.target();
    const raw = this.value();
    const value = this.targetValue() ?? raw;
    if (target === undefined || typeof value !== 'number') return null;
    const texts = this.config.texts;
    return describeTarget(
      value,
      target,
      this.resolvedLocale(),
      this.targetLabel() ?? texts.ofTarget,
      texts.overTarget,
    );
  });

  /** In `stacked`, the target text and `subtext` on one line: `96% de la meta · Meta: 963`. */
  protected readonly metaLine = computed(() => {
    const parts = [this.targetView()?.text, this.subtext()].filter((t): t is string => !!t);
    return parts.join(this.metaSeparator() ?? ' · ');
  });
  protected readonly hasStackedMeta = computed(
    () => this.trendView() !== null || this.metaLine() !== '',
  );

  /** `Trámites: 4.672; 90% de la meta; tendencia en alza` — the title alone without `spark`/`target`. */
  protected readonly ariaLabel = computed(() => {
    if (this.spark() === undefined && this.target() === undefined) return this.label() || null;
    const parts = [`${this.label()}: ${this.valueText()}`];
    const target = this.targetView();
    if (target) parts.push(target.text);
    const trend = this.trendView();
    if (trend) {
      const texts = this.config.texts;
      parts.push(
        trend.direction === 'up'
          ? texts.trendUp
          : trend.direction === 'down'
            ? texts.trendDown
            : texts.trendFlat,
      );
    }
    return parts.join('; ');
  });
}
