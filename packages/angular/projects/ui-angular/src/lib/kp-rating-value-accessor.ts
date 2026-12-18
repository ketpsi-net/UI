import { Directive, ElementRef, forwardRef, inject, type OnDestroy } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { KpRating } from '@ketpsi-net/ui';
import { getBehavior, upgrade } from '@ketpsi-net/ui-core';

/**
 * Binds `formControl`, `formControlName` and `ngModel` to a whole `kp-rating` group. The control gets the chosen
 * star as a `number`, or `null` when the rating is cleared. The radios inside need no binding of their own.
 *
 * ```html
 * <fieldset kp-rating formControlName="score" max="5"><legend>Score</legend></fieldset>
 * ```
 */
@Directive({
  selector: '[kp-rating][formControlName], [kp-rating][formControl], [kp-rating][ngModel]',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpRatingValueAccessor), multi: true }],
  host: {
    '(change)': 'notifyChange()',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class KpRatingValueAccessor implements ControlValueAccessor, OnDestroy {
  readonly #element: HTMLElement = inject(ElementRef).nativeElement;
  #onChange: (value: unknown) => void = () => {};
  #onTouched: () => void = () => {};
  /** The value Angular last wrote, applied again when the radios are rebuilt (a changed `max`). */
  #written: number | null = null;
  #disabled = false;
  #observer: MutationObserver | undefined;

  writeValue(value: unknown): void {
    const number = value === null || value === undefined || value === '' ? null : Number(value);
    this.#written = number === null || Number.isNaN(number) ? null : number;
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
    else for (const input of this.#rating()?.inputs ?? []) input.disabled = disabled;
  }

  ngOnDestroy(): void {
    this.#observer?.disconnect();
  }

  protected notifyChange(): void {
    const rating = this.#rating();
    if (!rating) return;
    this.#written = rating.value;
    this.#onChange(rating.value);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!this.#element.contains(event.relatedTarget as Node | null)) this.#onTouched();
  }

  #apply(): void {
    const rating = this.#rating();
    if (!rating) return;
    if (rating.value !== this.#written) rating.value = this.#written;
    if (this.#disabled && !(this.#element instanceof HTMLFieldSetElement)) for (const input of rating.inputs) input.disabled = true;
  }

  /** Attaches the behavior right away: Angular writes the first value before the DOM observer would run. */
  #rating(): KpRating | undefined {
    upgrade(this.#element);
    return getBehavior(this.#element, KpRating);
  }
}
