import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  TemplateRef,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  severityColor,
  severityToken,
  AlertItem,
  AlertItemView,
  AlertSeverity,
  AlertSort,
  Severity,
  ValueFormat,
  alertListCsv,
  computeAlertList,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KC_CONFIG } from '../core/config';
import { fromInteractiveTemplate } from '../core/templates';
import { KcThemed } from '../core/themed';

/** `select` event of `kc-alert-list`: the original item and its position in `items`. */
export interface AlertSelectEvent {
  datum: AlertItem;
  index: number;
}

/** Context of the icon template (`iconTemplate` input or `<ng-template kcAlertIcon>`). */
export interface KcAlertIconContext {
  $implicit: AlertItem;
  severity: Severity;
  /** Severity token: `--kc-critical`. */
  token: string;
}

/**
 * Context of `linkTemplate`: the item, its `href` and `content`, the row body (icon, title, why,
 * who, count) the template must render inside its own link:
 *
 * ```html
 * <ng-template #link let-item let-content="content">
 *   <a [routerLink]="['/alertas', item.id]" class="kc-alerts__item kc-alerts__item--link">
 *     <ng-container *ngTemplateOutlet="content" />
 *   </a>
 * </ng-template>
 * ```
 */
export interface KcAlertLinkContext {
  $implicit: AlertItem;
  href: string;
  content: TemplateRef<unknown>;
}

/**
 * `<ng-template kcAlertIcon let-item>`: the icon of every row (the content slot of the contract).
 * `ng-content` cannot be stamped once per row, so the slot is a template; `$implicit` is the item.
 */
@Directive({ selector: 'ng-template[kcAlertIcon]' })
export class KcAlertIconTpl {
  readonly template = inject<TemplateRef<KcAlertIconContext>>(TemplateRef);
  static ngTemplateContextGuard(_dir: KcAlertIconTpl, ctx: unknown): ctx is KcAlertIconContext {
    return true;
  }
}

/** `limit`: `null`, `undefined`, `''` and `0` show every row. */
function limitAttribute(value: unknown): number | null {
  const parsed = optionalNumberAttribute(value);
  return parsed === undefined || parsed <= 0 ? null : parsed;
}

/**
 * Prioritised alert feed (SCA roadmap §1): one row per alert with a severity border, an icon, the
 * title, why it exists, who acts on it and a count badge. Sort, limit and labels come from
 * `computeAlertList` in `kai-charts-core`.
 *
 * Rows with `href` are links (`<a [href]>`, or whatever `linkTemplate` renders: router links).
 * Rows without `href` are buttons: click, Enter or Space emit `select` with `{ datum, index }`.
 * `limit` hides the rest behind a «Ver todas (M)» button (`showAll` / `showAllChange`); `csv`
 * adds a «Descargar CSV» button with every alert (`title,severity,count,who`).
 *
 * ```html
 * <kc-alert-list [items]="alerts" sort="severity" [limit]="3" csv (select)="open($event.datum)">
 *   <ng-template kcAlertIcon let-item><app-icon [name]="item.severity" /></ng-template>
 * </kc-alert-list>
 * ```
 */
@Component({
  selector: 'kc-alert-list',
  hostDirectives: [KcThemed],
  imports: [NgTemplateOutlet],
  templateUrl: './alert-list.html',
  styles: `
    @import 'kai-charts-core/styles/alert-list.css';
    kc-alert-list {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-alert-list',
  },
})
export class KcAlertList {
  private readonly config = inject(KC_CONFIG);

  /** Alerts in the presenter's order. */
  readonly items = input<readonly AlertItem[]>([]);
  /** `'none'` (default) keeps the order; `'severity'` is a stable critical → attention → notice. */
  readonly sort = input<AlertSort | null | undefined>('none');
  /** Partial override of the severity labels and tokens. */
  readonly severities = input<Partial<Record<Severity, Partial<AlertSeverity>>> | null | undefined>(
    undefined,
  );
  /** Rows shown before «Ver todas (M)»; `null` or `0` shows every row. */
  readonly limit = input<number | null, unknown>(null, { transform: limitAttribute });
  /** Every row visible although `limit` is set (two-way: `[(showAll)]`). */
  readonly showAll = input(false, { transform: booleanAttribute });
  /** «Descargar CSV» button with every alert (`title,severity,count,who`). */
  readonly csv = input(false, { transform: booleanAttribute });
  /** File name of the CSV download (`.csv` is added). */
  readonly csvFileName = input('alertas');
  /** Empty-state text (defaults to `texts.alertsEmpty`, «Sin alertas»). */
  readonly emptyText = input<string | undefined>(undefined);
  /** Accessible name of the list. */
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  /** `Intl.NumberFormat` options or a custom `(value) => string` for the count badge. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** Per-row icon (wins over `<ng-template kcAlertIcon>`). Default: a dot in the severity colour. */
  readonly iconTemplate = input<TemplateRef<KcAlertIconContext> | undefined>(undefined);
  /** Renders the link of rows with `href` (router links); see `KcAlertLinkContext`. */
  readonly linkTemplate = input<TemplateRef<KcAlertLinkContext> | undefined>(undefined);

  /** Click, Enter or Space on a row without `href`. */
  readonly select = output<AlertSelectEvent>();
  /** The «Ver todas» / «Ver menos» button was pressed. */
  readonly showAllChange = output<boolean>();

  /** `<ng-template kcAlertIcon>` of the consumer. */
  protected readonly iconTpl = contentChild(KcAlertIconTpl);
  protected readonly icon = computed(() => this.iconTemplate() ?? this.iconTpl()?.template);

  /** Follows the `showAll` input and the button; the output reports every change. */
  protected readonly expanded = linkedSignal(() => this.showAll());

  protected readonly texts = this.config.texts;
  protected readonly loadingText = this.config.loadingText;
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.texts.alertsEmpty);
  protected readonly isEmpty = computed(() => this.items().length === 0);

  protected readonly view = computed(() =>
    computeAlertList(this.items(), {
      sort: this.sort(),
      limit: this.expanded() ? null : this.limit(),
      severities: this.severities(),
      locale: this.locale() ?? this.config.locale,
      format: this.valueFormat(),
      texts: this.texts,
    }),
  );
  /** Rows cut by `limit` when collapsed; what «Ver todas (M)» would reveal. */
  protected readonly hidden = computed(() =>
    this.expanded()
      ? computeAlertList(this.items(), { limit: this.limit() }).hidden
      : this.view().hidden,
  );
  protected readonly showMore = computed(() => this.hidden() > 0);
  protected readonly moreLabel = computed(() =>
    this.expanded() ? this.texts.alertsShowLess : this.texts.alertsShowAll(this.hidden()),
  );

  /** Inline severity colour of a row: the token with the same fallback as `tokens.css`. */
  protected colorOf(row: AlertItemView): string {
    return severityColor(
      row.severity,
      row.token === severityToken(row.severity)
        ? undefined
        : `var(${row.token}, ${severityColor(row.severity)})`,
    );
  }

  protected toggleShowAll(): void {
    const next = !this.expanded();
    this.expanded.set(next);
    this.showAllChange.emit(next);
  }

  protected activate(row: AlertItemView, event: Event): void {
    if (row.href || fromInteractiveTemplate(event)) return;
    event.preventDefault();
    this.select.emit({ datum: row.item, index: row.index });
  }

  /** Same download as the data table: BOM + CSV blob through a temporary link. */
  protected downloadCsv(): void {
    if (typeof document === 'undefined') return;
    const csv = alertListCsv(this.items(), { sort: this.sort(), severities: this.severities() });
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const name = this.csvFileName() || 'alertas';
    link.href = url;
    link.download = /\.csv$/i.test(name) ? name : `${name}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
