import { ChangeDetectionStrategy, Component } from '@angular/core';
import { KcBarChart, KcLineChart, KcRankingList, KcRingChart, provideKaiCharts } from 'kai-charts';
import { CITIZENS_BY_STATE, LINE_SAMPLE, PROCEDURES_BY_DAY, RINGS } from '../sample-data';

/** The same small dashboard, to compare themes («Temas» block). */
@Component({
  selector: 'app-theme-sample',
  imports: [KcBarChart, KcLineChart, KcRankingList, KcRingChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <kc-bar-chart
      [categories]="byDay.categories"
      [series]="byDay.series"
      [height]="200"
      label="Trámites por día"
    />
    <kc-line-chart
      [categories]="line.categories"
      [series]="line.series"
      [height]="200"
      label="Tendencia"
    />
    <kc-ranking-list [items]="ranking" [limit]="4" label="Ciudadanos por estado" />
    <kc-ring-chart [items]="rings" centerLabel="Avance" centerValue="72%" [size]="150" />
  `,
  styles: ':host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }',
})
export class ThemeSample {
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
  template: '<app-theme-sample />',
})
export class SoftThemeSample {}
