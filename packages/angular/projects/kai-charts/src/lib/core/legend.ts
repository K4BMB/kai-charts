import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  ViewEncapsulation,
  booleanAttribute,
  input,
  output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { KcLegendItemContext } from './templates';
import { LegendAlign, LegendItem, LegendMarker, type LegendFormatFn } from 'kai-charts-core';

/**
 * Series legend. Clicking an item emits its index so the chart can toggle the series.
 * Styles come from `kai-charts-core/styles/legend.css` (global, `.kc-` prefixed) so the
 * same stylesheet serves every framework.
 */
@Component({
  selector: 'kc-legend',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <ul
      data-kc-part="legend"
      class="kc-legend"
      [class.kc-legend--top]="position() === 'top'"
      [class.kc-legend--start]="align() === 'start'"
      [class.kc-legend--end]="align() === 'end'"
      [class.kc-legend--marker-circle]="marker() === 'circle'"
      [class.kc-legend--marker-line]="marker() === 'line'"
    >
      @for (item of items(); track $index) {
        <li>
          <button
            type="button"
            data-kc-part="legend-item"
            class="kc-legend__item"
            [class.kc-legend__item--hidden]="item.hidden"
            [attr.aria-pressed]="interactive() && !item.info ? !item.hidden : null"
            [disabled]="!interactive() || item.info"
            (click)="toggle.emit($index)"
          >
            <span
              data-kc-part="legend-marker"
              class="kc-legend__swatch"
              [class.kc-legend__swatch--tick]="item.shape === 'tick'"
              [class.kc-legend__swatch--diamond]="item.shape === 'diamond'"
              [class.kc-legend__swatch--hatch]="item.shape === 'hatch'"
              [class.kc-legend__swatch--dashed]="item.shape === 'dashed'"
              [class.kc-legend__swatch--dotted]="item.shape === 'dotted'"
              [class.kc-legend__swatch--dashed-hollow]="item.shape === 'dashed-hollow'"
              [class.kc-legend__swatch--dotted-hollow]="item.shape === 'dotted-hollow'"
              [style.background]="item.color"
              aria-hidden="true"
            ></span>
            @if (template(); as tpl) {
              <ng-container *ngTemplateOutlet="tpl; context: { $implicit: item, index: $index }" />
            } @else {
              <span>{{ format() ? format()!(item, $index) : item.name }}</span>
            }
          </button>
        </li>
      }
    </ul>
  `,
  styles: `
    @import 'kai-charts-core/styles/legend.css';
    kc-legend {
      display: block;
    }
  `,
})
export class KcLegend {
  readonly items = input.required<readonly LegendItem[]>();
  /** Consumer text of each item (`legendFormat` of the chart). */
  readonly format = input<LegendFormatFn | undefined>(undefined);
  /** `kcLegendItem` template of the host chart (swatch and toggle stay). */
  readonly template = input<TemplateRef<KcLegendItemContext> | undefined>(undefined);
  readonly interactive = input(true, { transform: booleanAttribute });
  /** `top` puts the margin under the legend (it sits above the plot). */
  readonly position = input<'top' | 'bottom'>('bottom');
  readonly align = input<LegendAlign>('center');
  readonly marker = input<LegendMarker>('square');
  readonly toggle = output<number>();
}
