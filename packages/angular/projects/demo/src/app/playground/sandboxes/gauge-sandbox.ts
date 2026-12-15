import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  GaugeBand,
  GaugeClickEvent,
  GaugeSweep,
  GaugeTarget,
  KC_DEFAULT_PALETTE,
  KcGaugeChart,
  Tone,
  gaugeBandOf,
} from 'kai-charts';
import { GAUGE_BANDS, GAUGE_TARGET } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { ColorField } from '../editors/color-field';
import { inputValue, setOptionalNumber } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { FormatFields } from '../editors/format-fields';
import { DEFAULT_LOCALE } from '../editors/formats';
import { RangeField } from '../editors/range-field';
import {
  EditorRow,
  RowsColumn,
  RowsEditor,
  SelectOption,
  cellNumber,
  cellString,
} from '../editors/rows-editor';
import { attr, bind, element, tsConst, tsLiteral } from '../editors/snippet';

/** Default text of `target.label` (`KcTexts.targetLabel`). */
const TARGET_LABEL = 'Meta';

/** Tone of a band; `''` leaves it out (the band takes the palette color of its index). */
const TONES: readonly SelectOption[] = [
  { value: '', label: '(paleta)' },
  ...(['success', 'warning', 'danger', 'info', 'neutral'] as const).map((tone) => ({
    value: tone,
    label: tone,
  })),
];

/** Fallbacks of the tone tokens (`--kc-success` …): the swatch of a band without its own color. */
const TONE_SWATCH: Record<string, string> = {
  success: '#16a34a',
  warning: '#f59e0b',
  danger: '#dc2626',
  info: '#0ea5e9',
  neutral: KC_DEFAULT_PALETTE[0],
};

/** Swatch of a band: its color, else its tone, else the palette color of its index. */
function bandColor(band: GaugeBand | undefined, index: number): string {
  return (
    band?.color ??
    TONE_SWATCH[band?.tone ?? ''] ??
    KC_DEFAULT_PALETTE[index % KC_DEFAULT_PALETTE.length]
  );
}

/**
 * Sandbox of `kc-gauge-chart`: the value (or `null`), range and shape, editable traffic-light
 * bands, the goal, texts, sizes, colors and `gaugeClick`. The number keeps the default format (a
 * percent of 0–100), so only the locale is offered.
 */
@Component({
  selector: 'app-gauge-sandbox',
  imports: [KcGaugeChart, RowsEditor, CodeBox, ColorField, EventStatus, FormatFields, RangeField],
  templateUrl: './gauge-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GaugeSandbox {
  protected readonly rows = signal<EditorRow[]>(
    GAUGE_BANDS.map((band) => ({
      from: band.from,
      to: band.to,
      label: band.label ?? '',
      tone: band.tone ?? '',
      color: band.color ?? '',
    })),
  );
  protected readonly columns: readonly RowsColumn[] = [
    { key: 'from', header: 'Desde', type: 'number', random: false },
    { key: 'to', header: 'Hasta', type: 'number', random: false },
    { key: 'label', header: 'Etiqueta', type: 'text' },
    { key: 'tone', header: 'Tono', type: 'select', options: TONES },
    {
      key: 'color',
      header: 'Color',
      type: 'color',
      fallbackColor: (index) => bandColor(this.bands()[index], index),
    },
  ];
  /** «+ Fila» continues where the last band ends. */
  protected readonly newBand = (index: number): EditorRow => {
    const from = cellNumber(this.rows()[index - 1]?.['to']) ?? this.minValue();
    return { from, to: from + 10, label: '', tone: '', color: '' };
  };

  // Options
  protected readonly value = signal<number | undefined>(72.5);
  protected readonly noData = signal(false);
  protected readonly min = signal<number | undefined>(0);
  protected readonly max = signal<number | undefined>(100);
  protected readonly sweep = signal<GaugeSweep>(180);
  protected readonly hasTarget = signal(true);
  protected readonly targetValue = signal<number | undefined>(GAUGE_TARGET.value);
  protected readonly targetLabel = signal(GAUGE_TARGET.label ?? TARGET_LABEL);
  protected readonly caption = signal('terminan sin ir a la Sala');
  protected readonly valueText = signal('');
  /** Stroke of the arc in px; `0` = automatic (10 % of the side). */
  protected readonly thickness = signal(0);
  protected readonly maxSizePx = signal(280);
  protected readonly color = signal('');
  protected readonly trackColor = signal('');
  protected readonly showTable = signal(false);
  protected readonly loading = signal(false);
  protected readonly label = signal('Precisión de la carga');
  protected readonly locale = signal(DEFAULT_LOCALE);

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  /** Blank range fields fall back to the defaults (0–100). */
  protected readonly minValue = computed(() => this.min() ?? 0);
  protected readonly maxValue = computed(() => this.max() ?? 100);
  /** `null` draws only the track with «Sin datos». */
  protected readonly chartValue = computed(() => (this.noData() ? null : (this.value() ?? null)));
  protected readonly bands = computed<GaugeBand[]>(() =>
    this.rows().map((r) => {
      const tone = cellString(r['tone']) as Tone | '';
      return {
        from: cellNumber(r['from']) ?? 0,
        to: cellNumber(r['to']) ?? 0,
        label: cellString(r['label']) || undefined,
        tone: tone || undefined,
        color: cellString(r['color']) || undefined,
      };
    }),
  );
  protected readonly target = computed<GaugeTarget | null>(() => {
    const value = this.targetValue();
    if (!this.hasTarget() || value === undefined) return null;
    return { value, label: this.targetLabel() || undefined };
  });
  /** Swatch of «Color del arco» while unset: the color of the band of the value. */
  protected readonly arcSwatch = computed(() => {
    const value = this.chartValue();
    const bands = this.bands();
    if (value === null) return KC_DEFAULT_PALETTE[0];
    const band = gaugeBandOf(bands, Math.min(this.maxValue(), Math.max(this.minValue(), value)));
    return band ? bandColor(band, bands.indexOf(band)) : KC_DEFAULT_PALETTE[0];
  });
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected readonly setOptionalNumber = setOptionalNumber;

  protected onGaugeClick({ value, band }: GaugeClickEvent): void {
    const number = value === null ? 'null' : new Intl.NumberFormat(this.locale()).format(value);
    const bandText = band ? (band.label ?? `${band.from}–${band.to}`) : 'sin banda';
    this.lastEvent.set({ name: 'gaugeClick', summary: `${number} · ${bandText}` });
  }

  private buildSnippet(): string {
    const value = this.chartValue();
    const attrs = [bind('value', value === null ? 'null' : value)];
    if (this.minValue() !== 0) attrs.push(bind('min', this.minValue()));
    if (this.maxValue() !== 100) attrs.push(bind('max', this.maxValue()));
    if (this.sweep() !== 180) attrs.push(bind('sweep', this.sweep()));
    const bands = this.bands();
    if (bands.length > 0) attrs.push('[bands]="bands"');
    const target = this.target();
    if (target) {
      const literal = target.label === TARGET_LABEL ? { value: target.value } : target;
      attrs.push(bind('target', tsLiteral(literal)));
    }
    if (this.caption()) attrs.push(attr('caption', this.caption()));
    if (this.valueText()) attrs.push(attr('valueText', this.valueText()));
    if (this.thickness() > 0) attrs.push(attr('thickness', String(this.thickness())));
    if (this.maxSizePx() !== 280) attrs.push(attr('maxSizePx', String(this.maxSizePx())));
    if (this.color()) attrs.push(attr('color', this.color()));
    if (this.trackColor()) attrs.push(attr('trackColor', this.trackColor()));
    if (this.label()) attrs.push(attr('label', this.label()));
    if (this.locale() !== DEFAULT_LOCALE) attrs.push(attr('locale', this.locale()));
    if (this.showTable()) attrs.push('showTable');
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push('(gaugeClick)="onGaugeClick($event)"');
    const parts = [element('kc-gauge-chart', attrs)];
    if (bands.length > 0) parts.push('', tsConst('bands', 'GaugeBand', bands));
    return parts.join('\n');
  }
}
