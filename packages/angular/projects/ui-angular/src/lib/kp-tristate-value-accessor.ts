import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { KpTriStateCheckbox, type KpTriState } from '@ketpsi-net/ui';
import { getBehavior, upgrade } from '@ketpsi-net/ui-core';

/**
 * Binds `formControl`, `formControlName` and `ngModel` to a `kp-tristate` checkbox as `true`, `false` or `null`
 * (either), like PrimeNG's `p-triStateCheckbox`. It takes the place of Angular's own checkbox binding, which only
 * knows `true` and `false`.
 *
 * ```html
 * <label><input type="checkbox" kp-checkbox kp-tristate formControlName="hasChange"> Created an item</label>
 * ```
 */
@Directive({
  selector:
    'input[type=checkbox][kp-tristate][formControlName], input[type=checkbox][kp-tristate][formControl], input[type=checkbox][kp-tristate][ngModel]',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpTriStateValueAccessor), multi: true }],
  host: {
    '(change)': 'notifyChange()',
    '(blur)': 'notifyTouched()',
  },
})
export class KpTriStateValueAccessor implements ControlValueAccessor {
  readonly #element: HTMLInputElement = inject(ElementRef).nativeElement;
  #onChange: (value: KpTriState) => void = () => {};
  #onTouched: () => void = () => {};

  writeValue(value: unknown): void {
    const tri = this.#tri();
    if (tri) tri.state = value === true || value === false ? value : null;
  }

  registerOnChange(fn: (value: KpTriState) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.#onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.#element.disabled = disabled;
  }

  protected notifyChange(): void {
    const tri = this.#tri();
    if (tri) this.#onChange(tri.state);
  }

  protected notifyTouched(): void {
    this.#onTouched();
  }

  /** Attaches the behavior right away: Angular writes the first value before the DOM observer would run. */
  #tri(): KpTriStateCheckbox | undefined {
    upgrade(this.#element);
    return getBehavior(this.#element, KpTriStateCheckbox);
  }
}
