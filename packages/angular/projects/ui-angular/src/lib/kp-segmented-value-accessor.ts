import { Directive, ElementRef, forwardRef, inject, type OnDestroy } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { KpSegmented, type KpSegmentedValue } from '@ketpsi-net/ui';
import { getBehavior, upgrade } from '@ketpsi-net/ui-core';

/**
 * Binds `formControl`, `formControlName` and `ngModel` to a whole `kp-segmented` group, like PrimeNG's
 * `p-selectButton`. Radios give the chosen value (`string | null`), checkboxes a `string[]`, one checkbox a `boolean`.
 * The inputs inside need no binding of their own; their `value` is what the form control gets.
 *
 * ```html
 * <fieldset kp-segmented formControlName="view">
 *   @for (option of viewOptions; track option.code) {
 *     <label><input type="radio" name="view" [value]="option.code"> {{ option.name }}</label>
 *   }
 * </fieldset>
 * ```
 */
@Directive({
  selector: '[kp-segmented][formControlName], [kp-segmented][formControl], [kp-segmented][ngModel]',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpSegmentedValueAccessor), multi: true }],
  host: {
    '(change)': 'notifyChange()',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class KpSegmentedValueAccessor implements ControlValueAccessor, OnDestroy {
  readonly #element: HTMLElement = inject(ElementRef).nativeElement;
  #onChange: (value: unknown) => void = () => {};
  #onTouched: () => void = () => {};
  /** The value Angular last wrote, applied again when inputs are added later (e.g. by `@for`). */
  #written: unknown = null;
  #disabled = false;
  #observer: MutationObserver | undefined;

  writeValue(value: unknown): void {
    this.#written = value;
    this.#apply();
    if (!this.#observer) {
      this.#observer = new MutationObserver(() => this.#apply());
      this.#observer.observe(this.#element, { childList: true, subtree: true });
    }
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.#onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.#disabled = disabled;
    if (this.#element instanceof HTMLFieldSetElement) this.#element.disabled = disabled;
    else for (const input of this.#segmented()?.inputs ?? []) input.disabled = disabled;
  }

  ngOnDestroy(): void {
    this.#observer?.disconnect();
  }

  protected notifyChange(): void {
    const segmented = this.#segmented();
    if (!segmented) return;
    this.#written = segmented.value;
    this.#onChange(segmented.value);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!this.#element.contains(event.relatedTarget as Node | null)) this.#onTouched();
  }

  #apply(): void {
    const segmented = this.#segmented();
    if (!segmented) return;
    segmented.value = this.#written as KpSegmentedValue;
    if (this.#disabled && !(this.#element instanceof HTMLFieldSetElement)) for (const input of segmented.inputs) input.disabled = true;
  }

  /** Attaches the behavior right away: Angular writes the first value before the DOM observer would run. */
  #segmented(): KpSegmented | undefined {
    upgrade(this.#element);
    return getBehavior(this.#element, KpSegmented);
  }
}
