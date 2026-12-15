import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  KC_DEFAULT_PALETTE,
  KcWaterfallChart,
  WaterfallColors,
  WaterfallStepEvent,
} from 'kai-charts';
import { BALANCE_DATA, BALANCE_STEPS, WATERFALL_PENDING } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { inputValue } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { EditorRow, RowsColumn, RowsEditor, cellNumber, cellString } from '../editors/rows-editor';
import { attr, bind, element, tsLiteral } from '../editors/snippet';

type CurrencyKey = 'none' | 'USD' | 'VES';
type ColorKey = keyof WaterfallColors;

const COLUMNS: readonly RowsColumn[] = [
  { key: 'step', header: 'Paso', type: 'text' },
  {
    key: 'value',
    header: 'Valor',
    type: 'number',
    step: 'any',
    placeholder: '—',
    random: { min: -400, max: 1200 },
  },
];

/** Swatches shown while a color is not set (the token fallbacks). */
const DEFAULT_COLORS: Required<WaterfallColors> = {
  up: '#16a34a',
  down: '#dc2626',
  total: KC_DEFAULT_PALETTE[0],
};

/**
 * Sandbox of `kc-waterfall-chart`: editable steps (an empty value is `null`, drawn as
 * «sin dato»), total indexes, currency, colors per kind and `stepClick` status.
 */
@Component({
  selector: 'app-waterfall-sandbox',
  imports: [KcWaterfallChart, RowsEditor, CodeBox, EventStatus],
  templateUrl: './waterfall-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaterfallSandbox {
  protected readonly columns = COLUMNS;
  protected readonly rows = signal<EditorRow[]>(
    WATERFALL_PENDING.categories.map((step, i) => ({
      step,
      value: WATERFALL_PENDING.data[i] ?? null,
    })),
  );

  // Options
  protected readonly totalIndexesText = signal('');

  /** Loads the balance example: long step names and a step that arrives as `-0`. */
  protected loadBalance(): void {
    this.rows.set(BALANCE_STEPS.map((step, i) => ({ step, value: BALANCE_DATA[i] ?? null })));
    this.totalIndexesText.set('0,4');
    this.currency.set('none');
  }
  protected readonly currency = signal<CurrencyKey>('USD');
  protected readonly showValues = signal(true);
  /** Compact value axis (`axisFormat`), keeping the currency symbol. */
  protected readonly compactAxis = signal(false);
  protected readonly showTable = signal(false);
  protected readonly height = signal(280);
  /** Steps as columns or as rows (long step names). */
  protected readonly orientation = signal<'vertical' | 'horizontal'>('vertical');
  protected readonly colors = signal<WaterfallColors>({});
  protected readonly loading = signal(false);
  protected readonly label = signal('Resultado del viaje');

  protected readonly lastEvent = signal<SandboxEvent | null>(null);
  protected readonly colorKeys: readonly { key: ColorKey; label: string }[] = [
    { key: 'up', label: 'Sube (up)' },
    { key: 'down', label: 'Baja (down)' },
    { key: 'total', label: 'Total (total)' },
  ];
  protected readonly defaults = DEFAULT_COLORS;

  protected readonly categories = computed(() =>
    this.rows().map((r, i) => cellString(r['step']) || `Paso ${i + 1}`),
  );
  protected readonly data = computed(() => this.rows().map((r) => cellNumber(r['value']) ?? null));
  /** `0,4` → `[0, 4]`; blank → undefined (the first and the last step). */
  protected readonly totalIndexes = computed(() => {
    const text = this.totalIndexesText().trim();
    if (!text) return undefined;
    return text
      .split(/[\s,;]+/)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0);
  });
  protected readonly currencyCode = computed(() =>
    this.currency() === 'none' ? null : this.currency(),
  );
  protected readonly customColors = computed(() =>
    Object.keys(this.colors()).length ? this.colors() : undefined,
  );
  protected readonly axisFormat = computed<Intl.NumberFormatOptions | undefined>(() => {
    if (!this.compactAxis()) return undefined;
    const currency = this.currencyCode();
    return {
      ...(currency ? { style: 'currency' as const, currency } : {}),
      notation: 'compact',
      maximumFractionDigits: 1,
    };
  });
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected setColor(key: ColorKey, event: Event): void {
    this.colors.update((colors) => ({ ...colors, [key]: inputValue(event) }));
  }

  protected onStepClick(step: WaterfallStepEvent): void {
    const value = step.value === null ? 'sin dato' : step.value;
    const cumulative = step.cumulative === null ? '' : ` · acumulado ${step.cumulative}`;
    this.lastEvent.set({
      name: 'stepClick',
      summary: `${step.category} = ${value} (${step.kind})${cumulative}`,
    });
  }

  private buildSnippet(): string {
    const attrs = ['[categories]="categories"', '[data]="data"'];
    const indexes = this.totalIndexes();
    if (indexes) attrs.push(bind('totalIndexes', tsLiteral(indexes)));
    if (this.currencyCode()) attrs.push(attr('currency', this.currencyCode()!));
    if (!this.showValues()) attrs.push(bind('showValues', false));
    if (this.axisFormat()) attrs.push(bind('axisFormat', tsLiteral(this.axisFormat())));
    if (this.showTable()) attrs.push(bind('showTable', true));
    if (this.orientation() === 'horizontal') attrs.push(attr('orientation', 'horizontal'));
    if (this.height() !== 280) attrs.push(attr('height', String(this.height())));
    if (this.customColors()) attrs.push(bind('colors', tsLiteral(this.customColors())));
    if (this.label()) attrs.push(attr('label', this.label()));
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push('(stepClick)="onStepClick($event)"');
    return [
      element('kc-waterfall-chart', attrs),
      '',
      `const categories = ${tsLiteral(this.categories())};`,
      `const data = ${tsLiteral(this.data())};`,
    ].join('\n');
  }
}
