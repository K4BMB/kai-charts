import { NgTemplateOutlet } from '@angular/common';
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
} from '@angular/core';
import {
  CalendarDayView,
  CalendarEvent,
  CalendarKind,
  buildMonthGrid,
  monthNavigation,
  shiftMonth,
  type CalendarLegendPosition,
  type CalendarNavStyle,
  type CalendarTodayStyle,
  createValueFormatter,
  type ValueFormat,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { KcThemed } from '../core/themed';

/** Payload of `monthChange`: the month the host should navigate to (`month` is 1–12). */
export interface MonthChangeEvent {
  year: number;
  month: number;
}

/** Footer text split at its first colon: `Cumplimiento:` + `89,3 %` (bold). */
interface FooterParts {
  text: string;
  strong: string;
}

/** Reference week used by the core for the weekday labels: 2023-01-01 was a Sunday. */
const REFERENCE_SUNDAY = { year: 2023, month: 0, day: 1 };

/**
 * Month calendar with event dots per day and kind, a legend with totals and a navigable
 * month. The grid comes from `buildMonthGrid` of `kai-charts-core`; this component only
 * binds signals to the template.
 *
 * The month is controlled: the previous/next buttons emit `monthChange` with the target
 * `{ year, month }` and the host updates `year`/`month`. Day buttons always emit `dayClick`
 * with the `CalendarDayView` (ISO date, events, dots…).
 *
 * ```html
 * <kc-month-calendar [year]="year()" [month]="month()" [events]="events" [kinds]="kinds"
 *   selected="2026-10-09" footer="Cumplimiento: 89,3 %" (monthChange)="go($event)" />
 * ```
 */
@Component({
  selector: 'kc-month-calendar',
  hostDirectives: [KcThemed],
  imports: [KcChartState, NgTemplateOutlet],
  templateUrl: './month-calendar.html',
  styles: `
    @import 'kai-charts-core/styles/month-calendar.css';
    kc-month-calendar {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-calendar',
    '[class.kc-calendar--today-filled]': "todayStyle() === 'filled'",
    '[class.kc-calendar--nav-ghost]': "navStyle() === 'ghost'",
    '[class.kc-calendar--legend-top]': "legendPosition() === 'top'",
    '[style.--kc-calendar-cell-size]': "token('--kc-calendar-cell-size', cellSize(), 'px')",
    '[style.--kc-calendar-day-radius]': "token('--kc-calendar-day-radius', dayRadius(), 'px')",
    '[style.--kc-calendar-nav-size]': "token('--kc-calendar-nav-size', navSize(), 'px')",
    '[style.--kc-calendar-dot-size]': "token('--kc-calendar-dot-size', dotSize(), 'px')",
    '[style.--kc-calendar-title-size]': "token('--kc-calendar-title-size', titleSize(), 'px')",
    '[style.--kc-calendar-weekday-size]':
      "token('--kc-calendar-weekday-size', weekdaySize(), 'px')",
  },
})
export class KcMonthCalendar {
  private readonly config = inject(KC_CONFIG);
  private readonly themed = inject(KcThemed);
  /** Value of a token bound from an input (input → the element's own style → theme). */
  protected token(token: string, value: number | string | undefined, unit = ''): string | null {
    return this.themed.token(token, value, unit);
  }
  /** Accessible names of the month buttons (from the global dictionary). */
  protected readonly texts = this.config.texts;
  /** Fallback period when `year`/`month` are not provided: the month at creation time. */
  private readonly now = new Date();

  /** Year shown; defaults to the current local year. */
  readonly year = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Month shown, 1–12; defaults to the current local month. */
  readonly month = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Events placed on the days (`date` is ISO `YYYY-MM-DD`). */
  readonly events = input<readonly CalendarEvent[]>([]);
  /** Declared event kinds: legend entries and dot colors. */
  readonly kinds = input<readonly CalendarKind[]>([]);
  /** ISO date highlighted as selected. */
  readonly selected = input<string | undefined>(undefined);
  /** ISO range drawn as a band (`from` and `to` included), e.g. a period being picked. */
  readonly range = input<{ from: string; to: string } | undefined>(undefined);
  /** ISO date considered today (defaults to the real local date; override in tests). */
  readonly today = input<string | undefined>(undefined);
  /** First ISO day that can be picked: the days before are disabled and ‹ stops there. */
  readonly min = input<string | undefined>(undefined);
  /** Last ISO day that can be picked: the days after are disabled and › stops there. */
  readonly max = input<string | undefined>(undefined);
  /** First day of the week: 0 = Sunday … 6 = Saturday. Default Monday. */
  readonly weekStartsOn = input(1, { transform: numberAttribute });
  /** Show the legend with one total per kind. */
  readonly showLegend = input(true, { transform: booleanAttribute });
  /** Show the previous/next month buttons. */
  readonly showNav = input(true, { transform: booleanAttribute });
  /** Legend under the grid (default), above it, or none (same as `showLegend=false`). */
  readonly legendPosition = input<CalendarLegendPosition>('bottom');
  /** Show the total per kind in the legend. */
  readonly showTotals = input(true, { transform: booleanAttribute });
  /** Today's number: a ring (default) or filled like a selected day. */
  readonly todayStyle = input<CalendarTodayStyle>('ring');
  /** Month buttons: filled (default) or without background (`ghost`). */
  readonly navStyle = input<CalendarNavStyle>('filled');
  /** Minimum height of a day, px (`--kc-calendar-cell-size`; 44). */
  readonly cellSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Corner radius of a day, px (`--kc-calendar-day-radius`; `--kc-radius`). */
  readonly dayRadius = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Side of the month buttons, px (`--kc-calendar-nav-size`; 32). */
  readonly navSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Diameter of the event dots, px (`--kc-calendar-dot-size`; 6). */
  readonly dotSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the month title, px (`--kc-calendar-title-size`; 1.05em). */
  readonly titleSize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Font size of the weekday headers, px (`--kc-calendar-weekday-size`; 0.85em). */
  readonly weekdaySize = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Free text under the legend; the part after the first `:` is rendered in bold. */
  readonly footer = input('');
  /** Accessible name of the grid table. */
  readonly label = input('');
  /** Locale for the month title and weekday names (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** Format of the totals in the legend (`Intl` options or a function; default: locale number). */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  protected readonly formatter = computed(() =>
    createValueFormatter(this.locale() ?? this.config.locale, this.valueFormat()),
  );
  readonly loading = input(false, { transform: booleanAttribute });

  /** Emitted on click, Enter or Space over a day with its view (`iso`, `events`, `dots`…). */
  readonly dayClick = output<CalendarDayView>();
  /** Emitted by the nav buttons with the target month; the host must update `year`/`month`. */
  readonly monthChange = output<MonthChangeEvent>();

  protected readonly loadingText = this.config.loadingText;

  private readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  /** Period actually rendered (inputs or the current month). */
  private readonly period = computed(() => ({
    year: this.year() ?? this.now.getFullYear(),
    month: this.month() ?? this.now.getMonth() + 1,
  }));

  protected readonly grid = computed(() => {
    const { year, month } = this.period();
    return buildMonthGrid(year, month, this.events(), this.kinds(), {
      weekStartsOn: this.weekStartsOn(),
      today: this.today(),
      selected: this.selected(),
      range: this.range(),
      min: this.min(),
      max: this.max(),
      locale: this.resolvedLocale(),
    });
  });

  /** Whether ‹ / › may move: `false` when that month has no day between `min` and `max`. */
  protected readonly nav = computed(() => {
    const { year, month } = this.period();
    return monthNavigation(year, month, { min: this.min(), max: this.max() });
  });

  /** Long weekday names (`lunes`) for the `abbr` of the headers, in column order. */
  protected readonly weekdayNames = computed(() => {
    const names = new Intl.DateTimeFormat(this.resolvedLocale(), { weekday: 'long' });
    const start = (((this.weekStartsOn() % 7) + 7) % 7) as number;
    return Array.from({ length: 7 }, (_, i) =>
      names.format(
        new Date(
          REFERENCE_SUNDAY.year,
          REFERENCE_SUNDAY.month,
          REFERENCE_SUNDAY.day + ((start + i) % 7),
        ),
      ),
    );
  });

  protected readonly showLegendList = computed(
    () => this.showLegend() && this.legendPosition() !== 'none' && this.kinds().length > 0,
  );

  protected readonly footerParts = computed<FooterParts>(() => {
    const footer = this.footer();
    const colon = footer.indexOf(':');
    if (colon < 0) return { text: footer, strong: '' };
    return { text: footer.slice(0, colon + 1), strong: footer.slice(colon + 1).trim() };
  });

  protected activate(day: CalendarDayView, event?: Event): void {
    event?.preventDefault();
    if (day.disabled) return;
    this.dayClick.emit(day);
  }

  protected navigate(delta: -1 | 1): void {
    const allowed = this.nav();
    if (!(delta < 0 ? allowed.previous : allowed.next)) return;
    const { year, month } = this.period();
    this.monthChange.emit(shiftMonth(year, month, delta));
  }
}
