import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
} from '@angular/core';
import { CHARTS, normalizeChartId } from './chart-ids';
import { BarSandbox } from './sandboxes/bar-sandbox';
import { CalendarSandbox } from './sandboxes/calendar-sandbox';
import { DataTableSandbox } from './sandboxes/datatable-sandbox';
import { KpiSandbox } from './sandboxes/kpi-sandbox';
import { LineSandbox } from './sandboxes/line-sandbox';
import { MapSandbox } from './sandboxes/map-sandbox';
import { PeriodSandbox } from './sandboxes/period-sandbox';
import { ProgressSandbox } from './sandboxes/progress-sandbox';
import { RankingSandbox } from './sandboxes/ranking-sandbox';
import { RingSandbox } from './sandboxes/ring-sandbox';
import { StateSandbox } from './sandboxes/state-sandbox';
import { TableSandbox } from './sandboxes/table-sandbox';
import { WaterfallSandbox } from './sandboxes/waterfall-sandbox';
import { FunnelSandbox } from './sandboxes/funnel-sandbox';
import { GaugeSandbox } from './sandboxes/gauge-sandbox';
import { ScatterSandbox } from './sandboxes/scatter-sandbox';
import { HeatmapSandbox } from './sandboxes/heatmap-sandbox';
import { CustomSandbox } from './sandboxes/custom-sandbox';
import { ThemePanel } from './sandboxes/theme-panel';

/**
 * Playground shell: a chip picker (`#/playground/<chart>`) above one sandbox per component.
 * Every sandbox edits its data and options on the left, renders the chart live on the right and
 * generates the template to copy into a real app.
 *
 * The stylesheet is not encapsulated (every rule is scoped under `.playground`) so the shared
 * form/panel/stage classes reach the sandboxes and editors without duplicating the CSS per
 * component.
 */
@Component({
  selector: 'app-playground',
  imports: [
    BarSandbox,
    LineSandbox,
    RingSandbox,
    KpiSandbox,
    ProgressSandbox,
    RankingSandbox,
    TableSandbox,
    CalendarSandbox,
    MapSandbox,
    StateSandbox,
    DataTableSandbox,
    WaterfallSandbox,
    PeriodSandbox,
    FunnelSandbox,
    GaugeSandbox,
    ScatterSandbox,
    HeatmapSandbox,
    CustomSandbox,
    ThemePanel,
  ],
  templateUrl: './playground.html',
  styleUrl: './playground.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'playground' },
})
export class Playground {
  /** Route param (`playground/:chart`, bound by `withComponentInputBinding()`). */
  readonly chart = input<string>('bar');

  protected readonly charts = CHARTS;
  protected readonly active = computed(() => normalizeChartId(this.chart()));
}
