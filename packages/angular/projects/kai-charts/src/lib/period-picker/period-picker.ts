import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  CalendarDayView,
  PERIOD_PRESETS,
  periodPresetLabel,
  PeriodChange,
  PeriodOptions,
  PeriodPreset,
  PeriodValue,
  currentPeriod,
  detectPeriodPreset,
  parseIsoDate,
  periodError,
  periodLabel,
  isRollingPreset,
  periodRange,
  shiftPeriod,
  toIsoDate,
} from 'kai-charts-core';
import { KC_CONFIG } from '../core/config';
import { KcMonthCalendar, MonthChangeEvent } from '../month-calendar/month-calendar';
import { KcThemed } from '../core/themed';

/** `maxRangeDays` accepts a number, `null` (no limit) or a numeric attribute. */
function maxRangeAttribute(value: unknown): number | null {
  if (value === null || value === 'null' || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 366;
}

/** Month shown by a calendar for an ISO day (today's month when the day is invalid). */
function monthOf(iso: string, fallback: string): MonthChangeEvent {
  const date = parseIsoDate(iso) ?? parseIsoDate(fallback) ?? new Date();
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

/**
 * Period selector of a report: preset chips (week, fortnight, month, quarter, year, custom),
 * ‹ › navigation and a human label (`Oct 2026`, `1–15 oct 2026`, `Sem 42`). `Personalizado`
 * opens two `kc-month-calendar` (from / to) that draw the range as a band. The periods come
 * from `periodRange` / `shiftPeriod` of `kai-charts-core`.
 *
 * The picker keeps its own range, initialised from `value` and reset whenever `value`
 * changes, and emits `valueChange({ from, to, preset })` for every valid change — so it
 * works whether or not the host writes `value` back. Invalid custom ranges (end before
 * start, longer than `maxRangeDays`) show an error and are never emitted.
 *
 * ```html
 * <kc-period-picker [value]="period()" (valueChange)="period.set($event)" />
 * ```
 */
@Component({
  selector: 'kc-period-picker',
  hostDirectives: [KcThemed],
  imports: [KcMonthCalendar],
  templateUrl: './period-picker.html',
  styles: `
    @import 'kai-charts-core/styles/period-picker.css';
    kc-period-picker {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'kc-period' },
})
export class KcPeriodPicker {
  private readonly config = inject(KC_CONFIG);
  /** Chips, buttons, fields and errors (from the global dictionary). */
  protected readonly texts = this.config.texts;
  /** Real local date at creation, used when `today` is not provided. */
  private readonly now = toIsoDate(new Date());

  /** Selected range, ISO `YYYY-MM-DD` ends included (default: the current month). */
  readonly value = input<PeriodValue | undefined>(undefined);
  /** Preset chips, in this order. */
  readonly presets = input<readonly PeriodPreset[]>(PERIOD_PRESETS);
  /** First day of each fortnight: `[1, 16]` = 1–15 and 16–end of month. */
  readonly fortnightStartDays = input<readonly [number, number]>([1, 16]);
  /** Longest custom range in days; `null` = no limit. */
  readonly maxRangeDays = input<number | null, unknown>(366, { transform: maxRangeAttribute });
  /** First day of the week: 0 = Sunday … 6 = Saturday. Default Monday. */
  readonly weekStartsOn = input(1, { transform: numberAttribute });
  /** Locale of the label and the calendars (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** Accessible name of the chip group. */
  readonly label = input(inject(KC_CONFIG).texts.periodLabel);
  /** ISO day considered today (defaults to the real local date; override in tests). */
  readonly today = input<string | undefined>(undefined);

  /** Every applied change: the range and the preset that produced it. */
  readonly valueChange = output<PeriodChange>();

  protected readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  protected readonly todayIso = computed(() => this.today() ?? this.now);
  private readonly options = computed<PeriodOptions>(() => ({
    fortnightStartDays: this.fortnightStartDays() as [number, number],
    weekStartsOn: this.weekStartsOn(),
  }));

  /** `value` as a string, so a new object with the same days does not reset the picker. */
  private readonly valueKey = computed(() => {
    const value = this.value();
    return value ? `${value.from}|${value.to}` : '';
  });

  /** Applied range: follows `value`, then every chip, arrow and valid custom pick. */
  protected readonly range = linkedSignal<string, PeriodValue>({
    source: this.valueKey,
    computation: (key) => {
      if (key) {
        const [from, to] = key.split('|');
        return { from, to };
      }
      return untracked(() =>
        currentPeriod('month', parseIsoDate(this.todayIso()) ?? new Date(), this.options()),
      );
    },
  });

  /** Active preset: detected from `value`, then the chip in use. */
  protected readonly preset = linkedSignal<string, PeriodPreset>({
    source: this.valueKey,
    computation: () => untracked(() => detectPeriodPreset(this.range(), this.options())),
  });

  /** Custom range being edited (may be invalid); reset to the applied range when it changes. */
  protected readonly draft = linkedSignal<PeriodValue>(() => this.range());

  /** Why the last chip or arrow change was rejected (longer than `maxRangeDays`). */
  private readonly blocked = signal<string | null>(null);

  private readonly draftFrom = computed(() => this.draft().from);
  private readonly draftTo = computed(() => this.draft().to);

  /** Month of the "Desde" calendar: follows `draft.from`, navigable on its own. */
  protected readonly fromMonth = linkedSignal<string, MonthChangeEvent>({
    source: this.draftFrom,
    computation: (iso) => monthOf(iso, untracked(this.todayIso)),
  });
  /** Month of the "Hasta" calendar: follows `draft.to`, navigable on its own. */
  protected readonly toMonth = linkedSignal<string, MonthChangeEvent>({
    source: this.draftTo,
    computation: (iso) => monthOf(iso, untracked(this.todayIso)),
  });

  protected readonly chips = computed(() =>
    this.presets().map((preset) => ({ preset, label: periodPresetLabel(preset, this.texts) })),
  );
  protected readonly text = computed(() =>
    periodLabel(this.range(), this.preset(), this.resolvedLocale(), this.texts),
  );
  protected readonly title = computed(() => `${this.range().from} – ${this.range().to}`);
  protected readonly error = computed(
    () =>
      this.blocked() ??
      (this.preset() === 'custom'
        ? periodError(this.draft(), this.maxRangeDays(), this.texts)
        : null),
  );

  protected choose(preset: PeriodPreset): void {
    if (preset === 'custom') {
      // Opens the calendars on the applied range; nothing changes until a day is picked.
      this.preset.set('custom');
      this.draft.set(this.range());
      this.blocked.set(null);
      return;
    }
    const range = this.range();
    const today = this.todayIso();
    // Rolling presets (last 30/90 days) always end today; the others keep today when it is
    // inside the current range.
    const anchor =
      isRollingPreset(preset) || (today >= range.from && today <= range.to) ? today : range.from;
    this.apply(periodRange(preset, anchor, this.options()), preset);
  }

  protected step(delta: -1 | 1): void {
    const preset = this.preset();
    this.apply(shiftPeriod(this.range(), preset, delta, this.options()), preset);
  }

  protected pick(end: 'from' | 'to', day: CalendarDayView): void {
    const draft = { ...this.draft(), [end]: day.iso };
    this.blocked.set(null);
    this.draft.set(draft);
    if (periodError(draft, this.maxRangeDays(), this.texts) === null) this.apply(draft, 'custom');
  }

  /** Applies and emits a valid range; an invalid one only shows why. */
  private apply(range: PeriodValue, preset: PeriodPreset): void {
    const error = periodError(range, this.maxRangeDays(), this.texts);
    if (error !== null) {
      this.blocked.set(error);
      return;
    }
    this.blocked.set(null);
    this.preset.set(preset);
    this.range.set(range);
    this.valueChange.emit({ from: range.from, to: range.to, preset });
  }
}
