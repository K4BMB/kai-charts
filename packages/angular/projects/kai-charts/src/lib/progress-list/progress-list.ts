import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  contentChild,
} from '@angular/core';
import {
  BarFill,
  BarGradient,
  ProgressItem,
  ValueFormat,
  buildProgressRows,
  createValueFormatter,
  type ListValueColor,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { ItemClickEvent } from '../core/events';
import { KcThemed } from '../core/themed';
import { KcEmptyTpl } from '../core/templates';

/**
 * Progress list: one row per item with a label, a value and a proportional bar colored by a
 * traffic-light tone (decided by the presenter) or a custom color. Widths, colors and texts
 * are resolved by `buildProgressRows` from `kai-charts-core`.
 *
 * The host element plays the `<ul>` role (`role="list"`, `aria-label`) so the DOM below it
 * matches the React renderer 1:1. Rows are always focusable and emit `itemClick`.
 *
 * ```html
 * <kc-progress-list [items]="density" label="Densidad de atención" (itemClick)="open($event.item)" />
 * ```
 */
@Component({
  selector: 'kc-progress-list',
  hostDirectives: [KcThemed],
  imports: [KcChartState],
  templateUrl: './progress-list.html',
  styles: `
    @import 'kai-charts-core/styles/progress-list.css';
    kc-progress-list {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-progress',
    '[class.kc-progress--gradient]': "barFill() === 'gradient'",
    '[style.--kc-gradient-from-opacity]': 'gradientFromToken()',
    '[style.--kc-gradient-to-opacity]': 'gradientToToken()',
    '[class.kc-progress--value-text]': "valueColor() === 'text'",
    '[class.kc-progress--no-dividers]': '!dividers()',
    '[style.--kc-list-track-height]': "token('--kc-list-track-height', trackHeight(), 'px')",
    '[style.--kc-list-track-radius]': "token('--kc-list-track-radius', trackRadius(), 'px')",
    '[style.--kc-list-label-size]': "token('--kc-list-label-size', labelSize(), 'px')",
    '[style.--kc-list-value-size]': "token('--kc-list-value-size', valueSize(), 'px')",
    '[style.--kc-list-sublabel-size]': "token('--kc-list-sublabel-size', sublabelSize(), 'px')",
    '[style.--kc-list-row-gap]': "token('--kc-list-row-gap', rowGapPx(), 'px')",
    '[attr.role]': 'showList() ? "list" : null',
    '[attr.aria-label]': 'label() || null',
  },
})
export class KcProgressList {
  private readonly config = inject(KC_CONFIG);

  /** Rows of the list. */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  readonly items = input<readonly ProgressItem[]>([]);
  /** Maximum shared by every row (defaults to the largest value in the list). */
  readonly max = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Print the formatted value at the right of each label. */
  readonly showValues = input(true, { transform: booleanAttribute });
  /** `gradient`: each bar from light (its start) to its full color (its end). */
  readonly barFill = input<BarFill>(inject(KC_CONFIG).theme.barFill ?? 'solid');
  /** Opacities of the gradient start and end (default `0.35` → `1`). */
  readonly gradient = input<Pick<BarGradient, 'from' | 'to'> | undefined>(undefined);

  private readonly themed = inject(KcThemed);
  /** Gradient opacities: the input or the theme's (never cleared by a null input). */
  protected readonly gradientFromToken = computed(() =>
    this.themed.token('--kc-gradient-from-opacity', this.gradient()?.from),
  );
  protected readonly gradientToToken = computed(() =>
    this.themed.token('--kc-gradient-to-opacity', this.gradient()?.to),
  );

  /** `row` (default): the value in the color of its row; `text`: the text color. */
  readonly valueColor = input<ListValueColor>('row');

  /** Height of the bar track, px (`--kc-list-track-height`; 6). */
  readonly trackHeight = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Corner radius of the bar track, px (`--kc-list-track-radius`; fully round). */
  readonly trackRadius = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the label, px (`--kc-list-label-size`). */
  readonly labelSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the value, px (`--kc-list-value-size`). */
  readonly valueSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the second line (`sublabel` / `caption`), px (`--kc-list-sublabel-size`). */
  readonly sublabelSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Lines between rows (default `true`). */
  readonly dividers = input(true, { transform: booleanAttribute });
  /** Vertical space between two rows, px (`--kc-list-row-gap`; 16). */
  readonly rowGapPx = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });

  /** Value of a token bound from an input (input → the element's own style → theme). */
  protected token(token: string, value: number | string | undefined, unit = ''): string | null {
    return this.themed.token(token, value, unit);
  }
  /** Name of the row goals (`target`) in aria labels and the mark's title. */
  readonly targetLabel = input(inject(KC_CONFIG).texts.targetLabel);
  /** Name of the projection at the close (`projected`). */
  readonly projectedLabel = input(inject(KC_CONFIG).texts.projectedLabel);
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** Accessible name of the list. */
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  /** Empty-state text (defaults to the global config). */
  readonly emptyText = input<string | undefined>(undefined);

  /** Emitted on click, Enter or Space over a row with the original item and its index. */
  readonly itemClick = output<ItemClickEvent<ProgressItem>>();

  private readonly formatter = computed(() =>
    createValueFormatter(this.locale() ?? this.config.locale, this.valueFormat()),
  );
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly loadingText = this.config.loadingText;

  protected readonly isEmpty = computed(() => this.items().length === 0);
  protected readonly showList = computed(() => !this.loading() && !this.isEmpty());
  protected readonly skeletonHeight = computed(() => this.items().length * 56 || 160);
  protected readonly rows = computed(() =>
    buildProgressRows(this.items(), this.formatter(), this.max(), {
      targetLabel: this.targetLabel(),
      projectedLabel: this.projectedLabel(),
    }),
  );

  protected activate(index: number, event?: Event): void {
    event?.preventDefault();
    const item = this.items()[index];
    if (item !== undefined) this.itemClick.emit({ item, index });
  }
}
