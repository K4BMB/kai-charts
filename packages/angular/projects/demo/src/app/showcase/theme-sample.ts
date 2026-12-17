import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { KcBarChart, KcLineChart, KcRankingList, KcRingChart, provideKaiCharts } from 'kai-charts';
import { CITIZENS_BY_STATE, LINE_SAMPLE, NO_DATA, PROCEDURES_BY_DAY, RINGS } from '../sample-data';

/** The same small dashboard, to compare themes («Temas» block). */
@Component({
  selector: 'app-theme-sample',
  imports: [KcBarChart, KcLineChart, KcRankingList, KcRingChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <kc-bar-chart
      [categories]="byDay.categories"
      [series]="empty() ? noData : byDay.series"
      [height]="200"
      label="Trámites por día"
      [loading]="loading()"
      [showTable]="showTable()"
    />
    <kc-line-chart
      [categories]="line.categories"
      [series]="empty() ? noData : line.series"
      [height]="200"
      label="Tendencia"
      [loading]="loading()"
      [showTable]="showTable()"
    />
    <kc-ranking-list
      [items]="empty() ? [] : ranking"
      [limit]="4"
      label="Ciudadanos por estado"
      [loading]="loading()"
    />
    <kc-ring-chart
      [items]="empty() ? [] : rings"
      centerLabel="Avance"
      centerValue="72%"
      [size]="150"
      [loading]="loading()"
    />
  `,
  styles: ':host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }',
})
export class ThemeSample {
  /** The showcase switches, passed down so the samples react like every other card. */
  readonly loading = input(false, { transform: booleanAttribute });
  readonly empty = input(false, { transform: booleanAttribute });
  readonly showTable = input(false, { transform: booleanAttribute });
  protected readonly noData = NO_DATA;
  protected readonly byDay = PROCEDURES_BY_DAY;
  protected readonly line = LINE_SAMPLE;
  protected readonly ranking = CITIZENS_BY_STATE;
  protected readonly rings = RINGS;
}

/** The same dashboard under `provideKaiCharts({ theme: 'soft' })`: one line for the whole look. */
@Component({
  selector: 'app-soft-theme-sample',
  imports: [ThemeSample],
  providers: [provideKaiCharts({ theme: 'soft' })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<app-theme-sample [loading]="loading()" [empty]="empty()" [showTable]="showTable()" />',
})
export class SoftThemeSample {
  readonly loading = input(false, { transform: booleanAttribute });
  readonly empty = input(false, { transform: booleanAttribute });
  readonly showTable = input(false, { transform: booleanAttribute });
}
