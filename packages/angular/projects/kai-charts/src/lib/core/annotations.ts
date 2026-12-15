import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  booleanAttribute,
  input,
  output,
} from '@angular/core';
import { AnnotationFlag, TooltipState, annotationListItems } from 'kai-charts-core';

/** Tooltip of a flag: the category as title, one row per note (`label = detail`). */
export function annotationTooltip(flag: AnnotationFlag): TooltipState {
  return {
    x: flag.x,
    y: flag.y - flag.r,
    placement: 'top',
    title: flag.category,
    rows: flag.items.map((a) => ({ name: a.label, value: a.detail ?? '', active: false })),
    index: flag.index,
  };
}

/**
 * Numbered flags above the plot with a thin line on their category (C3). Rendered inside the
 * chart svg as `<g kcAnnotations>`; the host chart owns the tooltip and the click output.
 */
@Component({
  selector: 'g[kcAnnotations]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @for (f of flags(); track f.key) {
      <svg:line
        data-kc-part="annotation-line"
        class="kc-annotation__line"
        [attr.x1]="f.line.x1"
        [attr.y1]="f.line.y1"
        [attr.x2]="f.line.x2"
        [attr.y2]="f.line.y2"
      />
    }
    @for (f of flags(); track f.key) {
      <svg:g
        data-kc-part="annotation"
        class="kc-annotation"
        [class.kc-annotation--clickable]="clickable()"
        [style.--kc-annotation-color]="f.color"
        role="img"
        tabindex="0"
        [attr.aria-label]="f.ariaLabel"
        [attr.data-category]="f.index"
        (mouseenter)="enter.emit(f)"
        (mouseleave)="leave.emit()"
        (focus)="enter.emit(f)"
        (blur)="leave.emit()"
        (click)="activate(f)"
        (keydown.enter)="activate(f, $event)"
        (keydown.space)="activate(f, $event)"
      >
        <svg:circle
          class="kc-annotation__hit"
          [attr.cx]="f.x"
          [attr.cy]="f.y"
          r="12"
          fill="transparent"
        />
        <svg:circle class="kc-annotation__flag" [attr.cx]="f.x" [attr.cy]="f.y" [attr.r]="f.r" />
        <svg:text class="kc-annotation__number" [attr.x]="f.x" [attr.y]="f.y">
          {{ f.text }}
        </svg:text>
        @if (f.items.length > 1) {
          <svg:text class="kc-annotation__count" [attr.x]="f.x + f.r + 2" [attr.y]="f.y">
            ×{{ f.items.length }}
          </svg:text>
        }
      </svg:g>
    }
  `,
  styles: `
    @import 'kai-charts-core/styles/annotations.css';
  `,
})
export class KcAnnotations {
  readonly flags = input<readonly AnnotationFlag[]>([]);
  readonly clickable = input(false, { transform: booleanAttribute });
  readonly enter = output<AnnotationFlag>();
  readonly leave = output<void>();
  readonly flagClick = output<AnnotationFlag>();

  protected activate(flag: AnnotationFlag, event?: Event): void {
    event?.preventDefault();
    this.flagClick.emit(flag);
  }
}

/** The notes under a chart (`showAnnotationList`): `① 9 dic · Falla del lector…`. */
@Component({
  selector: 'kc-annotation-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <ul data-kc-part="annotation-list" class="kc-annotation-list">
      @for (item of items(); track item.key) {
        <li class="kc-annotation-list__item" [style.--kc-annotation-color]="item.color">
          <span class="kc-annotation-list__number">{{ item.number }}</span>
          <span
            ><span class="kc-annotation-list__category">{{ item.category }}</span> ·
            {{ item.label }}
            @if (item.detail) {
              <span class="kc-annotation-list__detail"> — {{ item.detail }}</span>
            }
          </span>
        </li>
      }
    </ul>
  `,
  styles: `
    kc-annotation-list {
      display: block;
    }
  `,
})
export class KcAnnotationList {
  readonly flags = input<readonly AnnotationFlag[]>([]);
  protected items() {
    return annotationListItems(this.flags());
  }
}
