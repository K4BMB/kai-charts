import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
} from '@angular/core';
import {
  DEFAULT_TIMETABLE_DAYS,
  TimetableColorBy,
  TimetableEvent,
  TimetableEventView,
  TimetableLayout,
  TimetableRange,
  TooltipState,
  computeTimetable,
  defaultTimetableDay,
  edgeTooltipPlacement,
  localHHmm,
  timetableCsv,
  type TooltipRowsFn,
  type TooltipTheme,
} from 'kai-charts-core';
import { KcChartState } from '../core/chart-state';
import { KC_CONFIG } from '../core/config';
import { observeFontSizes } from '../core/fonts';
import { observePrinting } from '../core/printing';
import { observeWidth } from '../core/resize';
import { KcEmptyTpl, KcTooltipTpl } from '../core/templates';
import { KcThemed } from '../core/themed';
import { KcTooltip } from '../core/tooltip';

/** `eventClick` of `kc-timetable`: the original event and its position in `events`. */
export interface TimetableEventClick {
  datum: TimetableEvent;
  index: number;
}

/** `density` input: `auto` turns compact (one day + switcher) under 640 px of host width. */
export type TimetableDensityInput = 'comfortable' | 'compact' | 'auto';

/** Default headers of the mirror table. */
export const TIMETABLE_TABLE_HEADERS: readonly string[] = [
  'Día',
  'Inicio',
  'Fin',
  'Título',
  'Subtítulo',
  'Grupo',
];

let nextUid = 0;

/** Host width under which `density="auto"` switches to the single-day layout. */
export const TIMETABLE_COMPACT_WIDTH = 640;

/**
 * Weekly schedule grid (SCA §2): columns = days, rows = time; every event is a block spanning its
 * real start–end. Overlapping events of a day share the column in lanes and are flagged as
 * conflicts (2 px outline in `--kc-critical`, «Choque con …» in the tooltip and the `<title>`).
 * Under 640 px (or `density="compact"`) only one day is drawn, with a switcher of day buttons
 * (← → move between days); printing always draws the whole week. Model from `computeTimetable`
 * of `kai-charts-core`.
 *
 * ```html
 * <kc-timetable [events]="classes" colorBy="group" nowLine csv showTable
 *   (eventClick)="open($event.datum)" />
 * ```
 */
@Component({
  selector: 'kc-timetable',
  hostDirectives: [KcThemed],
  imports: [KcChartState, KcTooltip],
  templateUrl: './timetable.html',
  styles: `
    @import 'kai-charts-core/styles/timetable.css';
    kc-timetable {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-timetable',
    '[class.kc-timetable--compact]': 'compact()',
    '[class.kc-timetable--printable]': 'printable()',
  },
})
export class KcTimetable {
  protected readonly config = inject(KC_CONFIG);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip. */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  private readonly width = observeWidth();
  private readonly printing = observePrinting();
  private readonly fonts = observeFontSizes(() => this.layout());

  /** Column labels, one per day (`Lun … Sáb` by default); `event.day` indexes this list. */
  readonly days = input<readonly string[]>(DEFAULT_TIMETABLE_DAYS);
  /** Time axis: `start`, `end` (`HH:mm`) and `stepMinutes` (default 07:00–21:00 / 30). */
  readonly range = input<Partial<TimetableRange> | null | undefined>(undefined);
  readonly events = input<readonly TimetableEvent[]>([]);
  /** `group`: palette by group; `conflict`: muted fill, conflicts in red; `none`: one fill. */
  readonly colorBy = input<TimetableColorBy>('group');
  /** `comfortable` (whole week), `compact` (one day + switcher) or `auto` (compact < 640 px). */
  readonly density = input<TimetableDensityInput>('auto');
  /** Selected day in compact mode (two-way: `dayChange`); default today's weekday if in `days`. */
  readonly day = model<number | undefined>(undefined);
  /** Draws the «Ahora» line at the current local time (`now` overrides it, `HH:mm`). */
  readonly nowLine = input(false, { transform: booleanAttribute });
  readonly now = input<string | undefined>(undefined);
  /** Pixels per hour (48). */
  readonly hourHeight = input(48, { transform: numberAttribute });
  readonly emptyText = input<string | undefined>(undefined);
  /** Accessible name of the plot and caption of the mirror table. */
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  /** Mirror table: día, inicio, fin, título, subtítulo, grupo. */
  readonly showTable = input(false, { transform: booleanAttribute });
  /** «Descargar CSV» button (`day, start, end, title, subtitle, group, conflict`). */
  readonly csv = input(false, { transform: booleanAttribute });
  /** File name of the CSV download (`.csv` is added). */
  readonly csvFileName = input('horario');
  /** Column headers of the mirror table (día, inicio, fin, título, subtítulo, grupo). */
  readonly tableHeaders = input<readonly string[]>(TIMETABLE_TABLE_HEADERS);
  /** Adds a halo behind the block texts so a rasterised export stays legible on any fill. */
  readonly printable = input(false, { transform: booleanAttribute });
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows). */
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);

  /** Click, Enter or Space on a block. */
  readonly eventClick = output<TimetableEventClick>();

  protected readonly tooltip = signal<TooltipState | null>(null);
  /** Prefix of the per-block `clipPath` ids (unique per instance). */
  protected readonly uid = `kc-timetable-${nextUid++}`;
  protected readonly emptyLabel = computed(
    () => this.emptyText() ?? this.config.texts.timetableEmpty,
  );
  protected readonly loadingText = this.config.loadingText;
  protected readonly texts = this.config.texts;

  /** Days actually drawn (the default list when the input is empty). */
  protected readonly dayLabels = computed(() =>
    this.days().length ? this.days() : DEFAULT_TIMETABLE_DAYS,
  );
  /** Single-day layout: never while printing (the paper gets the whole week). */
  protected readonly compact = computed(() => {
    if (this.printing()) return false;
    const density = this.density();
    return density === 'compact' || (density === 'auto' && this.width() < TIMETABLE_COMPACT_WIDTH);
  });
  /** Day shown in compact mode: the input, else today's weekday when `days` has it, else 0. */
  protected readonly selectedDay = computed(() => {
    const days = this.dayLabels();
    const wanted = this.day() ?? defaultTimetableDay(days);
    return Math.min(days.length - 1, Math.max(0, Math.trunc(wanted)));
  });
  private readonly nowText = computed(() => (this.nowLine() ? (this.now() ?? localHHmm()) : null));

  protected readonly layout = computed<TimetableLayout>(() =>
    computeTimetable({
      days: this.dayLabels(),
      range: this.range(),
      events: this.events(),
      colorBy: this.colorBy(),
      width: this.width(),
      hourHeight: this.hourHeight(),
      now: this.nowText(),
      density: this.compact() ? 'compact' : 'comfortable',
      selectedDay: this.selectedDay(),
      fontSize: this.fonts().tick,
      texts: {
        timetableConflict: this.config.texts.timetableConflict,
        timetableDuration: this.config.texts.timetableDuration,
      },
    }),
  );
  protected readonly isEmpty = computed(() => this.layout().empty);
  /** Baselines of the title and the subtitle inside a block (from the measured tick size). */
  protected readonly titleBaseline = computed(() => Math.round(this.fonts().tick * 1.25) + 2);
  protected readonly subtitleBaseline = computed(() => Math.round(this.fonts().tick * 2.4) + 2);
  protected readonly viewBox = computed(() => {
    const l = this.layout();
    return `0 0 ${l.width} ${l.height}`;
  });
  /** Mirror table rows in the input order. */
  protected readonly tableRows = computed(() => {
    const days = this.dayLabels();
    return this.events().map((e) => ({
      day: days[e.day] ?? String(e.day),
      start: e.start,
      end: e.end,
      title: e.title,
      subtitle: e.subtitle ?? '',
      group: e.group ?? '',
    }));
  });

  // --- compact day switcher --------------------------------------------------------------------
  protected selectDay(index: number): void {
    const days = this.dayLabels();
    const next = ((index % days.length) + days.length) % days.length;
    if (next !== this.selectedDay()) this.day.set(next);
  }

  /** ← → move the selected day while a switcher button has focus. */
  protected onSwitchKeydown(event: KeyboardEvent): void {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    this.selectDay(this.selectedDay() + delta);
    const buttons = this.host.querySelectorAll<HTMLButtonElement>('[data-kc-part="day-button"]');
    buttons[this.selectedDay()]?.focus();
  }

  // --- events ----------------------------------------------------------------------------------
  protected activate(view: TimetableEventView): void {
    this.eventClick.emit({ datum: view.event, index: view.index });
  }

  protected onEventKeydown(event: KeyboardEvent, view: TimetableEventView): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.activate(view);
  }

  protected show(view: TimetableEventView, target: EventTarget | null): void {
    const el = target as Element | null;
    const plot = this.host.querySelector<HTMLElement>('.kc-plot');
    const svg = el?.closest ? el.closest('svg') : null;
    const base = plot?.getBoundingClientRect();
    const box = svg?.getBoundingClientRect();
    if (!base || !box) return;
    const l = this.layout();
    const k = box.width > 0 && l.width > 0 ? box.width / l.width : 1;
    const x = box.left - base.left + (view.x + view.width / 2) * k;
    const y = box.top - base.top + view.y * k;
    const rows = [
      ...(view.subtitle ? [{ name: view.subtitle, value: '' }] : []),
      {
        name: `${view.startText} – ${view.endText}`,
        value: view.durationText,
        color: view.color,
        active: true,
      },
      ...(view.group ? [{ name: view.group, value: '' }] : []),
      ...(view.conflictText ? [{ name: view.conflictText, value: '' }] : []),
    ];
    this.tooltip.set({
      x,
      y,
      placement: edgeTooltipPlacement(x, base.width),
      title: view.label,
      rows,
      index: view.index,
    });
  }

  protected hide(): void {
    this.tooltip.set(null);
  }

  /** `<title>` of a block: «título · 08:30–10:00 · 1 h 30 min» plus «Choque con …». */
  protected titleOf(view: TimetableEventView): string {
    return view.conflictText ? `${view.description} · ${view.conflictText}` : view.description;
  }

  /** Same download as the data table: BOM + CSV blob through a temporary link. */
  protected downloadCsv(): void {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const csv = timetableCsv(this.events(), this.dayLabels());
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const name = this.csvFileName() || 'horario';
    link.href = url;
    link.download = /\.csv$/i.test(name) ? name : `${name}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
