import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { KpDate, KpLookup, KpMask, KpNumber, KpTime } from '@ketpsi-net/ui';
import { getBehavior, upgrade } from '@ketpsi-net/ui-core';

/**
 * Binds `formControl`, `formControlName` and `ngModel` to `kp-*` controls with typed values:
 * `<input kp-number>` gives a `number | null`, `<select kp-lookup>` gives the lookup's value type (e.g. a number id),
 * `<input kp-date>` gives an ISO date string (`YYYY-MM-DD`) and accepts an ISO string or a `Date`, `<input kp-mask>`
 * gives the typed characters with Latin digits (no literals unless the mask keeps them), `<input kp-time>` gives
 * `HH:mm` (or `HH:mm:ss`) with Latin digits and accepts text, seconds since midnight or a `Date`, where Angular's
 * built-in accessors would give strings or the typed (possibly Jalali) text.
 *
 * ```html
 * <input type="text" kp-number formControlName="amount" group-separator=",">
 * <select kp-lookup="currency" formControlName="arzCode"></select>
 * <input type="text" kp-date formControlName="issueDate">
 * ```
 */
@Directive({
  selector: `
    input[kp-number][formControlName], input[kp-number][formControl], input[kp-number][ngModel],
    input[kp-date][formControlName], input[kp-date][formControl], input[kp-date][ngModel],
    input[kp-mask][formControlName], input[kp-mask][formControl], input[kp-mask][ngModel],
    input[kp-time][formControlName], input[kp-time][formControl], input[kp-time][ngModel],
    select[kp-lookup][formControlName], select[kp-lookup][formControl], select[kp-lookup][ngModel]`,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpValueAccessor), multi: true }],
  host: {
    '(input)': 'notifyChange()',
    '(change)': 'notifyChange()',
    '(blur)': 'onTouched()',
  },
})
export class KpValueAccessor implements ControlValueAccessor {
  readonly #element: HTMLInputElement | HTMLSelectElement = inject(ElementRef).nativeElement;
  #onChange: (value: unknown) => void = () => {};
  protected onTouched: () => void = () => {};

  writeValue(value: unknown): void {
    const behavior = this.#behavior();
    if (behavior instanceof KpNumber) {
      behavior.setNumber(toNumberOrNull(value));
    } else if (behavior instanceof KpLookup) {
      behavior.setValue(value);
    } else if (behavior instanceof KpDate) {
      behavior.setValue(value instanceof Date || typeof value === 'string' ? value : null);
    } else if (behavior instanceof KpMask) {
      behavior.setValue(value === null || value === undefined ? null : String(value));
    } else if (behavior instanceof KpTime) {
      behavior.setValue(value instanceof Date || typeof value === 'string' || typeof value === 'number' ? value : null);
    }
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.#element.disabled = disabled;
  }

  protected notifyChange(): void {
    this.#onChange(this.#behavior()?.formValue ?? null);
  }

  /** Attaches the behavior right away: Angular writes the first value before the DOM observer would run. */
  #behavior(): KpNumber | KpLookup | KpDate | KpMask | KpTime | undefined {
    upgrade(this.#element);
    return getBehavior(this.#element, KpNumber) ?? getBehavior(this.#element, KpLookup) ?? getBehavior(this.#element, KpDate) ?? getBehavior(this.#element, KpMask) ?? getBehavior(this.#element, KpTime);
  }
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}
