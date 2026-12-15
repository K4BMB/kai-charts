import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  model,
  numberAttribute,
} from '@angular/core';
import { inputValue } from './dom';

/**
 * Range slider whose label prints the current value (`Grosor: 12 px`), applied to the `<label>`
 * itself so the DOM stays `label.field > input[type="range"]` like the inline ranges. With `auto`,
 * `0` reads `auto`: the sandbox leaves that option unset (the component default).
 *
 * ```html
 * <label appRange text="Alto de la pista (trackHeight)" max="20" auto [(value)]="trackHeight"></label>
 * ```
 */
@Component({
  selector: 'label[appRange]',
  host: { class: 'field' },
  template: `
    {{ text() }}: {{ shown() }}
    <input
      type="range"
      [attr.min]="min()"
      [attr.max]="max()"
      [attr.step]="step()"
      [value]="value()"
      [disabled]="disabled()"
      (input)="value.set(+read($event))"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RangeField {
  /** Text before the value. */
  readonly text = input.required<string>();
  readonly value = model.required<number>();
  readonly min = input(0, { transform: numberAttribute });
  readonly max = input(100, { transform: numberAttribute });
  readonly step = input(1, { transform: numberAttribute });
  /** Unit printed after the value. */
  readonly unit = input('px');
  /** `0` means «not set» and prints `auto`. */
  readonly auto = input(false, { transform: booleanAttribute });
  /** Printed instead of the value when given. */
  readonly valueText = input<string | undefined>(undefined);
  readonly disabled = input(false, { transform: booleanAttribute });

  protected readonly shown = computed(() => {
    const custom = this.valueText();
    if (custom !== undefined) return custom;
    const value = this.value();
    if (this.auto() && value === 0) return 'auto';
    return this.unit() ? `${value} ${this.unit()}` : String(value);
  });

  protected read(event: Event): string {
    return inputValue(event);
  }
}
