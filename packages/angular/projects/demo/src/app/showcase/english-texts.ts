import { ChangeDetectionStrategy, Component, booleanAttribute, input, signal } from '@angular/core';
import { KcDataTable, KcPeriodPicker, PeriodValue, provideKaiCharts } from 'kai-charts';
import { DEMO_TODAY, EN_OFFICE_COLUMNS, EN_TEXTS, OFFICE_ROWS } from '../sample-data';

/** A part of the app in English: its own `provideKaiCharts`, merged over the page's config. */
@Component({
  selector: 'app-english-texts',
  imports: [KcDataTable, KcPeriodPicker],
  providers: [provideKaiCharts({ locale: 'en-US', texts: EN_TEXTS })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <kc-period-picker
      [value]="period()"
      [today]="today"
      (valueChange)="period.set({ from: $event.from, to: $event.to })"
    />
    <kc-data-table
      [columns]="columns"
      [rows]="empty() ? [] : rows"
      [pageSize]="5"
      exportFileName="offices"
      stickyColumns="1"
      caption="Offices"
      [loading]="loading()"
    />
  `,
  // minmax(0, 1fr): the table scrolls inside the card instead of widening it.
  styles: ':host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }',
})
export class EnglishTexts {
  readonly loading = input(false, { transform: booleanAttribute });
  readonly empty = input(false, { transform: booleanAttribute });
  protected readonly today = DEMO_TODAY;
  protected readonly columns = EN_OFFICE_COLUMNS;
  protected readonly rows = OFFICE_ROWS;
  protected readonly period = signal<PeriodValue>({ from: '2026-11-16', to: '2026-11-22' });
}
