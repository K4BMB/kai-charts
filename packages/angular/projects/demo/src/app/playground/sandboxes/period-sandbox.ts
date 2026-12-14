import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  KcBarChart,
  KcPeriodPicker,
  PERIOD_PRESETS,
  PERIOD_PRESET_LABELS,
  PERIOD_ROLLING_PRESETS,
  PeriodChange,
  PeriodPreset,
  PeriodValue,
} from 'kai-charts';
import { DEMO_TODAY, REPORT_PERIOD_START, kmByPeriod } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { inputNumber, inputValue } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { DEFAULT_LOCALE, LOCALES } from '../editors/formats';
import { attr, bind, element, tsLiteral } from '../editors/snippet';

/** Every preset the picker knows: the default chips plus the rolling ones (off by default). */
const ALL_PRESETS: PeriodPreset[] = [
  ...PERIOD_PRESETS.filter((p) => p !== 'custom'),
  ...PERIOD_ROLLING_PRESETS,
  'custom',
];
const isDefaultPresets = (presets: readonly PeriodPreset[]) =>
  presets.length === PERIOD_PRESETS.length && presets.every((p) => PERIOD_PRESETS.includes(p));

/**
 * Sandbox of `kc-period-picker`: which presets show, the longest custom range, the first day of
 * the week and of each fortnight, locale; a bar chart of what the period filters (km of the demo
 * trips), the applied value as JSON and `valueChange` status. "Today" is fixed inside the demo
 * data (`DEMO_TODAY`) so every preset lands on days with trips.
 */
@Component({
  selector: 'app-period-sandbox',
  imports: [KcPeriodPicker, KcBarChart, CodeBox, EventStatus],
  templateUrl: './period-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeriodSandbox {
  protected readonly allPresets = ALL_PRESETS.map((preset) => ({
    preset,
    label: PERIOD_PRESET_LABELS[preset],
  }));
  protected readonly locales = LOCALES;
  protected readonly demoToday = DEMO_TODAY;

  protected readonly value = signal<PeriodValue>(REPORT_PERIOD_START);
  protected readonly preset = signal<PeriodPreset>('month');

  // Options
  protected readonly enabled = signal<ReadonlySet<PeriodPreset>>(new Set(PERIOD_PRESETS));
  protected readonly maxRangeDays = signal<number | null>(366);
  protected readonly weekStartsOn = signal(1);
  protected readonly fortnightStart = signal(1);
  protected readonly fortnightMiddle = signal(16);
  protected readonly locale = signal(DEFAULT_LOCALE);

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  protected readonly presets = computed(() =>
    ALL_PRESETS.filter((preset) => this.enabled().has(preset)),
  );
  protected readonly fortnightStartDays = computed<[number, number]>(() => [
    this.fortnightStart(),
    this.fortnightMiddle(),
  ]);
  /** What the period filters: km of the demo trips per day, week or month. */
  protected readonly preview = computed(() => kmByPeriod(this.value()));
  protected readonly kmText = computed(() =>
    new Intl.NumberFormat('es-VE').format(this.preview().km),
  );
  protected readonly json = computed(() =>
    JSON.stringify({ ...this.value(), preset: this.preset() }, null, 2),
  );
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected toggle(preset: PeriodPreset): void {
    this.enabled.update((set) => {
      const next = new Set(set);
      if (next.has(preset)) next.delete(preset);
      else next.add(preset);
      return next;
    });
  }

  protected setMaxRange(event: Event): void {
    const value = inputNumber(event);
    this.maxRangeDays.set(value === undefined || value <= 0 ? null : value);
  }

  /** Fortnight days stay between 1 and 28 so every month has them. */
  protected setFortnight(target: 'start' | 'middle', event: Event): void {
    const value = inputNumber(event);
    if (value === undefined || value < 1 || value > 28) return;
    (target === 'start' ? this.fortnightStart : this.fortnightMiddle).set(Math.round(value));
  }

  protected onValueChange(change: PeriodChange): void {
    this.value.set({ from: change.from, to: change.to });
    this.preset.set(change.preset);
    this.lastEvent.set({
      name: 'valueChange',
      summary: `${change.from} → ${change.to} (${change.preset})`,
    });
  }

  private buildSnippet(): string {
    const attrs = ['[value]="period"'];
    if (!isDefaultPresets(this.presets())) attrs.push(bind('presets', tsLiteral(this.presets())));
    if (this.maxRangeDays() !== 366)
      attrs.push(
        this.maxRangeDays() === null
          ? bind('maxRangeDays', 'null')
          : attr('maxRangeDays', String(this.maxRangeDays())),
      );
    if (this.weekStartsOn() !== 1) attrs.push(attr('weekStartsOn', String(this.weekStartsOn())));
    if (this.fortnightStart() !== 1 || this.fortnightMiddle() !== 16)
      attrs.push(bind('fortnightStartDays', tsLiteral(this.fortnightStartDays())));
    if (this.locale() !== DEFAULT_LOCALE) attrs.push(attr('locale', this.locale()));
    attrs.push('(valueChange)="period = $event"');
    return [
      element('kc-period-picker', attrs),
      '',
      `period: PeriodValue = ${tsLiteral(this.value())};`,
      '// Filtra tus datos con el rango emitido (fechas ISO: se comparan como texto):',
      '// trips.filter((t) => t.date >= period.from && t.date <= period.to)',
    ].join('\n');
  }
}
