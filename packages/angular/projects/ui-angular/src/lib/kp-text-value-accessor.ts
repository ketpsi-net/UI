import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { LOCAL_DIGITS_ATTRIBUTE, toLatinDigits } from '@ketpsi-net/ui-core';

/**
 * `ControlValueAccessor` for plain text inputs (`text`, `search`, `tel`, no type) and textareas bound with
 * `formControlName`, `formControl` or `ngModel`. In a `kp-field` these show their digits in the digits of the page
 * (Persian in a Persian locale); this accessor gives Angular the text with **Latin** digits, so the form value is the
 * same whatever the user typed or sees. Elsewhere it behaves like Angular's `DefaultValueAccessor`, which it replaces.
 * `kp-number`, `kp-date`, `kp-mask` and `kp-time` inputs have their own accessor (`KpValueAccessor`).
 */
@Directive({
  selector: `
    input:not([type]):not([kp-number]):not([kp-date]):not([kp-mask]):not([kp-time])[formControlName],
    input:not([type]):not([kp-number]):not([kp-date]):not([kp-mask]):not([kp-time])[formControl],
    input:not([type]):not([kp-number]):not([kp-date]):not([kp-mask]):not([kp-time])[ngModel],
    input[type=text]:not([kp-number]):not([kp-date]):not([kp-mask]):not([kp-time])[formControlName],
    input[type=text]:not([kp-number]):not([kp-date]):not([kp-mask]):not([kp-time])[formControl],
    input[type=text]:not([kp-number]):not([kp-date]):not([kp-mask]):not([kp-time])[ngModel],
    input[type=search]:not([kp-mask]):not([kp-time])[formControlName], input[type=search]:not([kp-mask]):not([kp-time])[formControl], input[type=search]:not([kp-mask]):not([kp-time])[ngModel],
    input[type=tel]:not([kp-mask]):not([kp-time])[formControlName], input[type=tel]:not([kp-mask]):not([kp-time])[formControl], input[type=tel]:not([kp-mask]):not([kp-time])[ngModel],
    textarea[formControlName], textarea[formControl], textarea[ngModel]`,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpTextValueAccessor), multi: true }],
  host: {
    '(input)': 'notifyChange()',
    '(blur)': 'notifyTouched()',
  },
})
export class KpTextValueAccessor implements ControlValueAccessor {
  readonly #element: HTMLInputElement | HTMLTextAreaElement = inject(ElementRef).nativeElement;
  #onChange: (value: string) => void = () => {};
  #onTouched: () => void = () => {};

  writeValue(value: unknown): void {
    // Through the value setter, so kp-field sees the new text and shows its digits.
    this.#element.value = value === null || value === undefined ? '' : String(value);
  }

  registerOnChange(onChange: (value: string) => void): void {
    this.#onChange = onChange;
  }

  registerOnTouched(onTouched: () => void): void {
    this.#onTouched = onTouched;
  }

  setDisabledState(disabled: boolean): void {
    this.#element.disabled = disabled;
  }

  protected notifyChange(): void {
    const text = this.#element.value;
    this.#onChange(this.#element.hasAttribute(LOCAL_DIGITS_ATTRIBUTE) ? toLatinDigits(text) : text);
  }

  protected notifyTouched(): void {
    this.#onTouched();
  }
}
