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
  PeriodChip,
  PeriodPickerContext,
  PeriodPreset,
  PeriodSelection,
  PeriodShortcut,
  PeriodValue,
  activePeriodChip,
  clampPeriod,
  currentPeriod,
  parseIsoDate,
  periodChipRange,
  periodChips,
  periodError,
  periodLabel,
  periodSelection,
  periodStep,
  toIsoDate,
  type PeriodChange,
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
 * Period selector of a report: preset chips (today, yesterday, last 7 days, week, fortnight,
 * month, quarter, year…), the app's own shortcuts (`customPresets`), ‹ › navigation and a human
 * label (`Oct 2026`, `1–15 oct 2026`, `Sem 42`). `Personalizado` opens two `kc-month-calendar`
 * (from / to) that draw the range as a band. `min` / `max` keep chips, arrows and calendar days
 * inside the data. Every decision (chips, ranges, steps, pressed chip) comes from
 * `kai-charts-core`; this component only binds it.
 *
 * The picker keeps its own range, initialised from `value` and re-synced only when `value`
 * differs from the last range it emitted, and emits `valueChange({ from, to, preset, shortcut? })`
 * for every valid change — so it works whether or not the host writes `value` back. Invalid
 * custom ranges (end before start, longer than `maxRangeDays`) show an error and are never
 * emitted.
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
  /** Chips of the app (e.g. «Toda la jornada»), shown before «Personalizado». */
  readonly customPresets = input<readonly PeriodShortcut[]>([]);
  /** First ISO day that can be chosen: chips, arrows and calendar days never go before it. */
  readonly min = input<string | undefined>(undefined);
  /** Last ISO day that can be chosen: chips, arrows and calendar days never go after it. */
  readonly max = input<string | undefined>(undefined);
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

  /** Every applied change: the range, the preset and the shortcut that produced it. */
  readonly valueChange = output<PeriodChange>();

  protected readonly resolvedLocale = computed(() => this.locale() ?? this.config.locale);
  protected readonly todayIso = computed(() => this.today() ?? this.now);
  /** Everything the core decides with: today, chips, shortcuts, bounds and period options. */
  private readonly context = computed<PeriodPickerContext>(() => ({
    today: this.todayIso(),
    presets: this.presets(),
    shortcuts: this.customPresets(),
    min: this.min(),
    max: this.max(),
    fortnightStartDays: this.fortnightStartDays() as [number, number],
    weekStartsOn: this.weekStartsOn(),
  }));

  /** Key (`from|to`) of the last range emitted: a `value` written back with it keeps the chip. */
  private lastEmitted: string | null = null;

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
      return untracked(() => this.defaultRange());
    },
  });

  /**
   * Preset and shortcut of the applied range: from `value` (`periodSelection`), then the chip in
   * use. A `value` equal to the last emitted range keeps the selection (the host wrote it back).
   */
  protected readonly selection = linkedSignal<string, PeriodSelection>({
    source: this.valueKey,
    computation: (key, previous) => {
      if (previous && key === this.lastEmitted) return previous.value;
      // A range the picker did not emit: forget the last emission, so that handing it back later
      // re-syncs too (React's sync resets `emitted` the same way).
      this.lastEmitted = null;
      return untracked(() => periodSelection(this.value() ?? this.defaultRange(), this.context()));
    },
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

  /** Presets, then the shortcuts, then «Personalizado»; `disabled` outside `min` / `max`. */
  protected readonly chips = computed(() => periodChips(this.range(), this.context(), this.texts));
  /** Key of the pressed chip (`null`: none, e.g. «Últimos 7 días» moved with ‹ ›). */
  protected readonly activeChip = computed(() =>
    activePeriodChip(this.range(), this.selection(), this.context()),
  );
  /** The calendars are open: «Personalizado», a day pick or a range that matches nothing. */
  protected readonly customOpen = computed(() => {
    const selection = this.selection();
    return selection.preset === 'custom' && selection.shortcut === null;
  });
  protected readonly canPrevious = computed(
    () => periodStep(this.range(), this.selection().preset, -1, this.context()) !== null,
  );
  protected readonly canNext = computed(
    () => periodStep(this.range(), this.selection().preset, 1, this.context()) !== null,
  );
  protected readonly text = computed(() =>
    periodLabel(this.range(), this.selection().preset, this.resolvedLocale(), this.texts),
  );
  protected readonly title = computed(() => `${this.range().from} – ${this.range().to}`);
  protected readonly error = computed(
    () =>
      this.blocked() ??
      (this.customOpen() ? periodError(this.draft(), this.maxRangeDays(), this.texts) : null),
  );

  protected choose(chip: PeriodChip): void {
    if (chip.disabled) return;
    if (chip.preset === 'custom' && chip.shortcut === null) {
      // Opens the calendars on the applied range; nothing changes until a day is picked.
      this.selection.set({ preset: 'custom', shortcut: null });
      this.draft.set(this.range());
      this.blocked.set(null);
      return;
    }
    const range = periodChipRange(chip, this.range(), this.context());
    if (range) this.apply(range, { preset: chip.preset, shortcut: chip.shortcut });
  }

  protected step(delta: -1 | 1): void {
    const selection = this.selection();
    const range = periodStep(this.range(), selection.preset, delta, this.context());
    if (range) this.apply(range, selection);
  }

  protected pick(end: 'from' | 'to', day: CalendarDayView): void {
    const draft = { ...this.draft(), [end]: day.iso };
    this.blocked.set(null);
    this.draft.set(draft);
    if (periodError(draft, this.maxRangeDays(), this.texts) === null) {
      this.apply(draft, { preset: 'custom', shortcut: null });
    }
  }

  /** The month of today cut to `min` / `max` (the whole month when the cut leaves nothing). */
  private defaultRange(): PeriodValue {
    const context = this.context();
    const month = currentPeriod('month', parseIsoDate(context.today) ?? new Date(), context);
    return clampPeriod(month, context) ?? month;
  }

  /** Applies and emits a valid range; an invalid one only shows why. */
  private apply(range: PeriodValue, selection: PeriodSelection): void {
    const error = periodError(range, this.maxRangeDays(), this.texts);
    if (error !== null) {
      this.blocked.set(error);
      return;
    }
    this.blocked.set(null);
    this.selection.set(selection);
    this.range.set(range);
    this.lastEmitted = `${range.from}|${range.to}`;
    const change: PeriodChange = { from: range.from, to: range.to, preset: selection.preset };
    if (selection.shortcut !== null) change.shortcut = selection.shortcut;
    this.valueChange.emit(change);
  }
}
