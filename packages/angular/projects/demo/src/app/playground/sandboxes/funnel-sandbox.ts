import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FunnelAlign, FunnelStep, ItemClickEvent, KcFunnelChart } from 'kai-charts';
import { PROCESS_STEPS } from '../../sample-data';
import { CodeBox } from '../editors/code-box';
import { inputValue } from '../editors/dom';
import { EventStatus, SandboxEvent } from '../editors/event-status';
import { EditorRow, RowsColumn, RowsEditor, cellNumber, cellString } from '../editors/rows-editor';
import { attr, bind, element, tsLiteral } from '../editors/snippet';

const COLUMNS: readonly RowsColumn[] = [
  { key: 'label', header: 'Paso', type: 'text' },
  {
    key: 'value',
    header: 'Valor',
    type: 'number',
    step: 'any',
    placeholder: '—',
    random: { min: 0, max: 100000 },
  },
];

/**
 * Sandbox of `kc-funnel-chart`: editable steps (an empty value is `null`, read «sin dato»),
 * alignment, conversions, bar thickness and `stepClick` status.
 */
@Component({
  selector: 'app-funnel-sandbox',
  imports: [KcFunnelChart, RowsEditor, CodeBox, EventStatus],
  templateUrl: './funnel-sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FunnelSandbox {
  protected readonly columns = COLUMNS;
  protected readonly rows = signal<EditorRow[]>(
    PROCESS_STEPS.map((step) => ({ label: step.label, value: step.value })),
  );

  // Options
  protected readonly align = signal<FunnelAlign>('center');
  protected readonly showConversion = signal(true);
  protected readonly showTable = signal(false);
  protected readonly barHeight = signal(30);
  protected readonly loading = signal(false);
  protected readonly label = signal('Actas por etapa');

  protected readonly lastEvent = signal<SandboxEvent | null>(null);

  protected readonly steps = computed<FunnelStep[]>(() =>
    this.rows().map((r, i) => ({
      label: cellString(r['label']) || `Paso ${i + 1}`,
      value: cellNumber(r['value']) ?? null,
    })),
  );
  protected readonly code = computed(() => this.buildSnippet());

  protected text(event: Event): string {
    return inputValue(event);
  }

  protected onStepClick({ item, index }: ItemClickEvent<FunnelStep>): void {
    this.lastEvent.set({
      name: 'stepClick',
      summary: `${item.label} = ${item.value ?? 'sin dato'} (paso ${index + 1})`,
    });
  }

  private buildSnippet(): string {
    const attrs = ['[steps]="steps"'];
    if (this.align() !== 'center') attrs.push(attr('align', this.align()));
    if (!this.showConversion()) attrs.push(bind('showConversion', false));
    if (this.barHeight() !== 30) attrs.push(attr('barHeight', String(this.barHeight())));
    if (this.showTable()) attrs.push(bind('showTable', true));
    if (this.label()) attrs.push(attr('label', this.label()));
    if (this.loading()) attrs.push(bind('loading', true));
    attrs.push('(stepClick)="onStepClick($event)"');
    return [
      element('kc-funnel-chart', attrs),
      '',
      `const steps: FunnelStep[] = ${tsLiteral(this.steps())};`,
    ].join('\n');
  }
}
