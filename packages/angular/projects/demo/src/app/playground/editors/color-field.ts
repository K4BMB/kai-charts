import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { KC_DEFAULT_PALETTE } from 'kai-charts';
import { inputValue } from './dom';

/**
 * Optional color: a picker plus «Por defecto», which clears it (empty = the component default,
 * `fallback` shown in the picker meanwhile). Applied to the `<label>` itself so the DOM stays
 * `label.field > .color-row`, like the inline color option of the KPI and map sandboxes.
 *
 * ```html
 * <label appColor text="Color de la pista (trackColor)" [(value)]="trackColor"></label>
 * ```
 */
@Component({
  selector: 'label[appColor]',
  host: { class: 'field' },
  template: `
    {{ text() }}
    <span class="color-row">
      <input
        type="color"
        [value]="value() || fallback()"
        (input)="value.set(read($event))"
        [attr.aria-label]="text()"
      />
      <button type="button" class="secondary" (click)="value.set('')" [disabled]="!value()">
        Por defecto
      </button>
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorField {
  /** Text of the label (also the picker's accessible name). */
  readonly text = input.required<string>();
  /** The color, `''` while unset. */
  readonly value = model.required<string>();
  /** Swatch shown while unset. */
  readonly fallback = input<string>(KC_DEFAULT_PALETTE[0]);

  protected read(event: Event): string {
    return inputValue(event);
  }
}
