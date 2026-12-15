import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { KC_DEFAULT_PALETTE, KcIcon, KcKpiCard } from 'kai-charts';
import { KPIS } from '../../sample-data';
import { KpiIcon } from '../../showcase/kpi-icon';
import { CodeBox } from '../editors/code-box';
import { ColorField } from '../editors/color-field';
import { inputValue, setOptionalNumber } from '../editors/dom';
import { EventStatus } from '../editors/event-status';
import { FormatFields } from '../editors/format-fields';
import {
  DEFAULT_LOCALE,
  FORMATS,
  FormatKey,
  formatLiteral,
  valueFormatFor,
} from '../editors/formats';
import { RangeField } from '../editors/range-field';
import { attr, bind } from '../editors/snippet';

const SAMPLE = KPIS[0];

type KpiVariant = 'plain' | 'card' | 'compact';
/** «Recortar en una línea»: automatic (only `compact` truncates), always or never. */
type TruncateMode = 'auto' | 'true' | 'false';

/** `hex` at `ratio` over white: what the default icon circle (accent at 12 %) looks like. */
function tint(hex: string, ratio: number): string {
  const rgb = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x2563eb;
  const channel = (shift: number) =>
    Math.round(((rgb >> shift) & 255) * ratio + 255 * (1 - ratio))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/**
 * Sandbox of `kc-kpi-card`: the four texts are plain fields (no rows), the card renders inside a
 * 320 px box with the showcase calendar icon projected through `kcIcon`. The card has no events.
 */
@Component({
  selector: 'app-kpi-sandbox',
  imports: [KcKpiCard, KcIcon, KpiIcon, CodeBox, ColorField, EventStatus, FormatFields, RangeField],
  templateUrl: './kpi-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiSandbox {
  // Data
  protected readonly label = signal(SAMPLE.label);
  protected readonly value = signal<number | undefined>(
    typeof SAMPLE.value === 'number' ? SAMPLE.value : undefined,
  );
  protected readonly subtext = signal(SAMPLE.subtext ?? '');
  protected readonly trend = signal<number | undefined>(SAMPLE.trend);

  // Options
  protected readonly invertTrend = signal(false);
  protected readonly color = signal('');
  protected readonly loading = signal(false);
  protected readonly variant = signal<KpiVariant>('plain');
  /** 0.18: mini trend (last seven days, one gap) and the goal of the period. */
  protected readonly showSpark = signal(false);
  protected readonly sparkPartialLast = signal(true);
  protected readonly target = signal(0);
  protected readonly sparkValues: (number | null)[] = [3100, 3350, null, 3900, 4100, 4400, 4672];
  protected readonly locale = signal(DEFAULT_LOCALE);
  protected readonly format = signal<FormatKey>('number');
  /** Sizes in px; `0` leaves the option unset (the default of the variant). */
  protected readonly iconCircleSize = signal(0);
  protected readonly iconSize = signal(0);
  protected readonly labelSize = signal(0);
  protected readonly valueSize = signal(0);
  protected readonly metaSize = signal(0);
  protected readonly accentSurface = signal('');
  protected readonly truncateMode = signal<TruncateMode>('auto');

  /** `undefined` = automatic: the card truncates only in the compact variant. */
  protected readonly truncate = computed(() =>
    this.truncateMode() === 'auto' ? undefined : this.truncateMode() === 'true',
  );
  protected readonly valueFormat = computed(() => valueFormatFor(this.format()));
  protected readonly code = computed(() => this.buildSnippet());
  /** Swatch shown while `color` is empty (the card falls back to `--kc-color-1`). */
  protected readonly defaultColor = KC_DEFAULT_PALETTE[0];
  /** Swatch shown while `accentSurface` is empty: the accent at 12 %. */
  protected readonly defaultSurface = computed(() => tint(this.color() || this.defaultColor, 0.12));

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected readonly setOptionalNumber = setOptionalNumber;

  private buildSnippet(): string {
    const attrs = [attr('label', this.label())];
    if (this.value() !== undefined) attrs.push(bind('value', this.value()!));
    if (this.subtext()) attrs.push(attr('subtext', this.subtext()));
    if (this.trend() !== undefined) attrs.push(bind('trend', this.trend()!));
    if (this.invertTrend()) attrs.push('invertTrend');
    if (this.color()) attrs.push(attr('color', this.color()));
    if (this.locale() !== DEFAULT_LOCALE) attrs.push(attr('locale', this.locale()));
    if (this.format() !== 'number')
      attrs.push(bind('valueFormat', formatLiteral(FORMATS[this.format()])));
    if (this.loading()) attrs.push(bind('loading', true));
    if (this.variant() !== 'plain') attrs.push(attr('variant', this.variant()));
    if (this.showSpark()) {
      attrs.push(bind('spark', `[${this.sparkValues.join(', ')}]`));
      if (this.sparkPartialLast()) attrs.push('sparkPartialLast');
    }
    if (this.target() > 0) attrs.push(bind('target', this.target()));
    const sizes: [string, number][] = [
      ['iconCircleSize', this.iconCircleSize()],
      ['iconSize', this.iconSize()],
      ['labelSize', this.labelSize()],
      ['valueSize', this.valueSize()],
      ['metaSize', this.metaSize()],
    ];
    for (const [name, px] of sizes) if (px > 0) attrs.push(attr(name, String(px)));
    if (this.accentSurface()) attrs.push(attr('accentSurface', this.accentSurface()));
    if (this.truncate() === true) attrs.push('truncate');
    if (this.truncate() === false) attrs.push(bind('truncate', false));
    return [
      `<kc-kpi-card\n  ${attrs.join('\n  ')}\n>`,
      '  <!-- Optional icon: any element with the kcIcon attribute -->',
      '  <svg kcIcon viewBox="0 0 24 24" aria-hidden="true">…</svg>',
      '</kc-kpi-card>',
    ].join('\n');
  }
}
