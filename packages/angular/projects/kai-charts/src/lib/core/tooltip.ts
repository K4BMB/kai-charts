import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  ViewEncapsulation,
  computed,
  input,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { KcTooltipContext } from './templates';
import { TooltipState, TooltipTheme, TooltipRowsFn, applyTooltipRows } from 'kai-charts-core';

/**
 * Visual tooltip positioned inside the chart plot. It is `aria-hidden`: the data point that
 * opens it already carries the same information in its `aria-label`.
 */
@Component({
  selector: 'kc-tooltip',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (shown(); as s) {
      <div
        data-kc-part="tooltip"
        class="kc-tooltip"
        [class.kc-tooltip--right]="s.placement === 'right'"
        [class.kc-tooltip--left]="s.placement === 'left'"
        [class.kc-tooltip--light]="theme() === 'light'"
        [style.left.px]="s.x"
        [style.top.px]="s.y"
        aria-hidden="true"
      >
        @if (template(); as tpl) {
          <ng-container *ngTemplateOutlet="tpl; context: { $implicit: s }" />
        } @else {
          <div class="kc-tooltip__title">{{ s.title }}</div>
          @for (row of s.rows; track $index) {
            <div
              data-kc-part="tooltip-row"
              class="kc-tooltip__row"
              [class.kc-tooltip__row--active]="row.active"
            >
              @if (row.color) {
                <span class="kc-tooltip__swatch" [style.background]="row.color"></span>
              }
              <span class="kc-tooltip__name">{{ row.name }}</span>
              <span class="kc-tooltip__value">{{ row.value }}</span>
            </div>
          }
        }
      </div>
    }
  `,
  styles: `
    @import 'kai-charts-core/styles/tooltip.css';
    kc-tooltip {
      display: contents;
    }
  `,
})
export class KcTooltip {
  readonly state = input<TooltipState | null>(null);
  /** `dark` (default) or `light` (surface color with a hairline). */
  readonly theme = input<TooltipTheme>('dark');
  /** Consumer hook over the rows (`tooltipRows` of the chart). */
  readonly rows = input<TooltipRowsFn | undefined>(undefined);
  /** `kcTooltip` template of the host chart: replaces title and rows, keeps the box. */
  readonly template = input<TemplateRef<KcTooltipContext> | undefined>(undefined);
  protected readonly shown = computed(() => {
    const s = this.state();
    return s ? applyTooltipRows(s, this.rows()) : null;
  });
}
