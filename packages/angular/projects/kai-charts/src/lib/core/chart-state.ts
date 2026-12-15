import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  ViewEncapsulation,
  input,
  numberAttribute,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { KcEmptyContext } from './templates';

/** Loading skeleton or empty placeholder, sized like the chart it replaces. */
@Component({
  selector: 'kc-chart-state',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (kind() === 'loading') {
      <div
        class="kc-state kc-state--loading"
        data-kc-part="loading"
        role="status"
        aria-busy="true"
        [style.height.px]="height()"
      >
        <span class="kc-state__shimmer"></span>
        <span class="kc-sr-only">{{ text() }}</span>
      </div>
    } @else {
      <div
        class="kc-state kc-state--empty"
        data-kc-part="empty"
        role="status"
        [style.height.px]="height()"
      >
        @if (emptyTemplate(); as tpl) {
          <ng-container *ngTemplateOutlet="tpl; context: { $implicit: text() }" />
        } @else {
          {{ text() }}
        }
      </div>
    }
  `,
  styles: `
    @import 'kai-charts-core/styles/chart-state.css';
    kc-chart-state {
      display: block;
    }
  `,
})
export class KcChartState {
  readonly kind = input.required<'loading' | 'empty'>();
  readonly height = input(240, { transform: numberAttribute });
  readonly text = input('');
  /** `kcEmpty` template of the host chart (replaces the text, keeps the box and role). */
  readonly emptyTemplate = input<TemplateRef<KcEmptyContext> | undefined>(undefined);
}
