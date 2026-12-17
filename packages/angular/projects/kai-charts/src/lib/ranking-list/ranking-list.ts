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
  RankingItem,
  RankingRowView,
  RankingSort,
  ValueFormat,
  buildRankingRows,
  createValueFormatter,
  type ListValueColor,
  type RankStyle,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { ItemClickEvent } from '../core/events';
import { KcThemed } from '../core/themed';
import { KcEmptyTpl } from '../core/templates';

/**
 * Ranking list (Top N): rank badge, label, optional sublabel, formatted value and a bar
 * proportional to the first row. Sorting, limiting and widths come from `buildRankingRows`
 * of `kai-charts-core`.
 *
 * The host element plays the `<ol>` role (`role="list"`, `aria-label`) so the DOM below it
 * matches the React renderer 1:1. Rows are always focusable and emit `itemClick` with the
 * ORIGINAL item (matched by `id`, falling back to `label`) and its index in `items`.
 *
 * ```html
 * <kc-ranking-list [items]="byState" limit="5" label="Ciudadanos atendidos por estado" />
 * ```
 */
@Component({
  selector: 'kc-ranking-list',
  hostDirectives: [KcThemed],
  imports: [KcChartState],
  templateUrl: './ranking-list.html',
  styles: `
    @import 'kai-charts-core/styles/ranking-list.css';
    kc-ranking-list {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown.escape)': 'onEscape($event)',
    class: 'kc-chart kc-ranking',
    '[class.kc-ranking--gradient]': "barFill() === 'gradient'",
    '[style.--kc-gradient-from-opacity]': 'gradientFromToken()',
    '[style.--kc-gradient-to-opacity]': 'gradientToToken()',
    '[class.kc-ranking--rank-plain]': "rankStyle() === 'plain'",
    '[class.kc-ranking--value-row]': "valueColor() === 'row'",
    '[class.kc-ranking--no-dividers]': '!dividers()',
    '[style.--kc-list-track-height]': "token('--kc-list-track-height', trackHeight(), 'px')",
    '[style.--kc-list-track-radius]': "token('--kc-list-track-radius', trackRadius(), 'px')",
    '[style.--kc-list-label-size]': "token('--kc-list-label-size', labelSize(), 'px')",
    '[style.--kc-list-value-size]': "token('--kc-list-value-size', valueSize(), 'px')",
    '[style.--kc-list-sublabel-size]': "token('--kc-list-sublabel-size', sublabelSize(), 'px')",
    '[style.--kc-list-row-gap]': "token('--kc-list-row-gap', rowGapPx(), 'px')",
    '[style.--kc-rank-size]': "token('--kc-rank-size', rankSize(), 'px')",
    '[style.--kc-rank-first-bg]': "token('--kc-rank-first-bg', rankFirstColor())",
    '[style.--kc-rank-color]': "token('--kc-rank-color', rankColor())",
    '[style.--kc-rank-bg]': "token('--kc-rank-bg', rankSurface())",
    '[attr.role]': 'showList() ? "list" : null',
    '[attr.aria-label]': 'label() || null',
  },
})
export class KcRankingList {
  private readonly config = inject(KC_CONFIG);

  /** Entries of the ranking, in any order. */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  readonly items = input<readonly RankingItem[]>([]);
  /** Keep only the first N rows after sorting (Top N). */
  readonly limit = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** `desc` by default; `none` keeps the input order. */
  readonly sort = input<RankingSort>('desc');
  /** Draw the proportional bar under each row. */
  readonly showBars = input(true, { transform: booleanAttribute });
  /** Show the rank badge. */
  readonly showRank = input(true, { transform: booleanAttribute });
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

  /** `circle` (default): the rank in a circle, the first one filled; `plain`: the number alone; `none`: no rank. */
  readonly rankStyle = input<RankStyle>('circle');
  /** Side of the rank circle, px (`--kc-rank-size`; 24). */
  readonly rankSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Fill of the first rank (`--kc-rank-first-bg`; the row color). */
  readonly rankFirstColor = input<string | undefined>(undefined);
  /** Number and border of the other ranks (`--kc-rank-color`; the row color). */
  readonly rankColor = input<string | undefined>(undefined);
  /** Background of the other ranks (`--kc-rank-bg`; the row color at 10 %). */
  readonly rankSurface = input<string | undefined>(undefined);
  /** `row`: the value in the color of its row; `text` (default): the text color. */
  readonly valueColor = input<ListValueColor>('text');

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
  /** Name of the item goals (`target`) in aria labels and the mark's title. */
  readonly targetLabel = input(inject(KC_CONFIG).texts.targetLabel);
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
  readonly itemClick = output<ItemClickEvent<RankingItem>>();
  /** Item used as a filter (C18): the others fade (`kc-dim`). Emits the next value on click/Esc. */
  readonly selectedIndex = input<number | null | undefined>(null);
  readonly selectedIndexChange = output<number | null>();

  /** Input index of a row (`items` order, not the sorted one). */
  protected indexOf(row: RankingRowView): number {
    return this.items().findIndex((item) => (item.id ?? item.label) === row.id);
  }

  protected isDim(row: RankingRowView): boolean {
    const s = this.selectedIndex();
    return s !== null && s !== undefined && s !== this.indexOf(row);
  }

  protected onEscape(event: Event): void {
    const s = this.selectedIndex();
    if (s === null || s === undefined) return;
    event.preventDefault();
    this.selectedIndexChange.emit(null);
  }

  private readonly formatter = computed(() =>
    createValueFormatter(this.locale() ?? this.config.locale, this.valueFormat()),
  );
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly loadingText = this.config.loadingText;

  protected readonly isEmpty = computed(() => this.items().length === 0);
  protected readonly showList = computed(() => !this.loading() && !this.isEmpty());
  protected readonly skeletonHeight = computed(() => this.items().length * 52 || 160);
  protected readonly rows = computed(() =>
    buildRankingRows(this.items(), this.formatter(), {
      limit: this.limit(),
      sort: this.sort(),
      targetLabel: this.targetLabel(),
    }),
  );

  protected activate(row: RankingRowView, event?: Event): void {
    event?.preventDefault();
    const items = this.items();
    const index = items.findIndex((item) => (item.id ?? item.label) === row.id);
    if (index >= 0) {
      this.itemClick.emit({ item: items[index], index });
      this.selectedIndexChange.emit(this.selectedIndex() === index ? null : index);
    }
  }
}
