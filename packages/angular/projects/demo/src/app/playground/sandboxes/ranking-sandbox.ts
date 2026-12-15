import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  ItemClickEvent,
  KC_DEFAULT_PALETTE,
  KcRankingList,
  ListValueColor,
  RankStyle,
  RankingItem,
  RankingSort,
} from 'kai-charts';
import { CITIZENS_BY_STATE, JOURNEY_PERFORMANCE } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { ColorField } from '../editors/color-field';
import { inputValue, setOptionalNumber } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { FormatFields } from '../editors/format-fields';
import {
  DEFAULT_LOCALE,
  FORMATS,
  FormatKey,
  formatLiteral,
  valueFormatFor,
} from '../editors/formats';
import { RangeField } from '../editors/range-field';
import { EditorRow, RowsColumn, RowsEditor, cellNumber, cellString } from '../editors/rows-editor';
import { attr, bind, element, tsConst } from '../editors/snippet';

const COLUMNS: readonly RowsColumn[] = [
  { key: 'label', header: 'Etiqueta', type: 'text' },
  { key: 'sublabel', header: 'Subetiqueta', type: 'text' },
  { key: 'value', header: 'Valor', type: 'number', random: { min: 0, max: 6000 } },
  { key: 'target', header: 'Meta (target)', type: 'number', random: { min: 0, max: 6000 } },
  // Every bar uses the first palette color unless the row sets its own.
  { key: 'color', header: 'Color', type: 'color', fallbackColor: () => KC_DEFAULT_PALETTE[0] },
];

/** Sandbox of `kc-ranking-list`: editable rows, Top N / sort options, `itemClick`. */
@Component({
  selector: 'app-ranking-sandbox',
  imports: [KcRankingList, RowsEditor, CodeBox, ColorField, EventStatus, FormatFields, RangeField],
  templateUrl: './ranking-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankingSandbox {
  protected readonly columns = COLUMNS;
  protected readonly rows = signal<EditorRow[]>(
    CITIZENS_BY_STATE.map((item) => ({
      id: item.id ?? '',
      label: item.label,
      sublabel: item.sublabel ?? '',
      value: item.value,
      target: null,
      color: item.color ?? '',
    })),
  );

  /** Loads the goal example: procedures per service point and day against a goal of 38. */
  protected loadJourneys(): void {
    this.rows.set(
      JOURNEY_PERFORMANCE.map((item) => ({
        label: item.label,
        sublabel: item.sublabel ?? '',
        value: item.value,
        target: item.target ?? null,
        color: '',
      })),
    );
    this.sort.set('none');
    this.label.set('Trámites por estación y día');
  }

  // Options
  protected readonly limit = signal<number | undefined>(undefined);
  protected readonly sort = signal<RankingSort>('desc');
  protected readonly showBars = signal(true);
  protected readonly showRank = signal(true);
  /** Bars from light to full color (`barFill: 'gradient'`). */
  protected readonly gradient = signal(false);
  protected readonly loading = signal(false);
  protected readonly empty = signal(false);
  protected readonly label = signal('Ciudadanos atendidos por estado');
  protected readonly locale = signal(DEFAULT_LOCALE);
  protected readonly format = signal<FormatKey>('number');
  protected readonly rankStyle = signal<RankStyle>('circle');
  protected readonly rankFirstColor = signal('');
  protected readonly rankColor = signal('');
  protected readonly rankSurface = signal('');
  protected readonly valueColor = signal<ListValueColor>('text');
  protected readonly dividers = signal(true);
  /** Sizes in px; `0` leaves the option unset (the stylesheet default). */
  protected readonly rankSize = signal(0);
  protected readonly trackHeight = signal(0);
  protected readonly labelSize = signal(0);
  protected readonly valueSize = signal(0);
  protected readonly sublabelSize = signal(0);
  /** `0` is a valid radius and gap: blank leaves them unset. */
  protected readonly trackRadius = signal<number | undefined>(undefined);
  protected readonly rowGapPx = signal<number | undefined>(undefined);
  /** Swatch of the rank colors while unset (the row color). */
  protected readonly rowColor = KC_DEFAULT_PALETTE[0];
  /** Swatch of `rankSurface` while unset (the row color at 10 %). */
  protected readonly rowSurface = '#e9effd';

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  protected readonly items = computed<RankingItem[]>(() =>
    this.rows().map((r) => ({
      id: cellString(r['id']) || undefined,
      label: cellString(r['label']) || 'Fila',
      sublabel: cellString(r['sublabel']) || undefined,
      value: cellNumber(r['value']) ?? 0,
      target: cellNumber(r['target']) ?? undefined,
      color: cellString(r['color']) || undefined,
    })),
  );
  protected readonly chartItems = computed<RankingItem[]>(() => (this.empty() ? [] : this.items()));
  protected readonly valueFormat = computed(() => valueFormatFor(this.format()));
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected readonly setOptionalNumber = setOptionalNumber;

  protected onItemClick({ item }: ItemClickEvent<RankingItem>): void {
    this.lastEvent.set({ name: 'itemClick', summary: `${item.label} = ${item.value}` });
  }

  private buildSnippet(): string {
    const attrs = ['[items]="items"'];
    if (this.limit() !== undefined) attrs.push(attr('limit', String(this.limit())));
    if (this.sort() !== 'desc') attrs.push(attr('sort', this.sort()));
    if (!this.showBars()) attrs.push(bind('showBars', false));
    if (this.gradient()) attrs.push(attr('barFill', 'gradient'));
    if (!this.showRank()) attrs.push(bind('showRank', false));
    if (this.rankStyle() !== 'circle') attrs.push(attr('rankStyle', this.rankStyle()));
    if (this.rankSize() > 0) attrs.push(attr('rankSize', String(this.rankSize())));
    if (this.rankFirstColor()) attrs.push(attr('rankFirstColor', this.rankFirstColor()));
    if (this.rankColor()) attrs.push(attr('rankColor', this.rankColor()));
    if (this.rankSurface()) attrs.push(attr('rankSurface', this.rankSurface()));
    if (this.valueColor() !== 'text') attrs.push(attr('valueColor', this.valueColor()));
    if (this.trackHeight() > 0) attrs.push(attr('trackHeight', String(this.trackHeight())));
    if (this.trackRadius() !== undefined)
      attrs.push(attr('trackRadius', String(this.trackRadius())));
    if (this.labelSize() > 0) attrs.push(attr('labelSize', String(this.labelSize())));
    if (this.valueSize() > 0) attrs.push(attr('valueSize', String(this.valueSize())));
    if (this.sublabelSize() > 0) attrs.push(attr('sublabelSize', String(this.sublabelSize())));
    if (!this.dividers()) attrs.push(bind('dividers', false));
    if (this.rowGapPx() !== undefined) attrs.push(attr('rowGapPx', String(this.rowGapPx())));
    if (this.label()) attrs.push(attr('label', this.label()));
    if (this.locale() !== DEFAULT_LOCALE) attrs.push(attr('locale', this.locale()));
    if (this.format() !== 'number')
      attrs.push(bind('valueFormat', formatLiteral(FORMATS[this.format()])));
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push('(itemClick)="onItemClick($event)"');
    return [
      element('kc-ranking-list', attrs),
      '',
      tsConst('items', 'RankingItem', this.items()),
    ].join('\n');
  }
}
