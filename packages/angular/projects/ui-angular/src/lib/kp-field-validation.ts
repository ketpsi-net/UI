import { DestroyRef, Directive, ElementRef, inject, type DoCheck } from '@angular/core';
import { NgControl, StatusChangeEvent, TouchedChangeEvent, type AbstractControl, type ValidationErrors } from '@angular/forms';
import { KpField, listFormControl } from '@ketpsi-net/ui';
import { formatText, getBehavior, getLocale, onLocaleChange, setCustomError, upgrade } from '@ketpsi-net/ui-core';
import type { Subscription } from 'rxjs';

type Validatable = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The `source` of the custom error this directive sets, see `setCustomError`. */
const SOURCE = 'angular';

/**
 * Shows the errors of Angular validators in the surrounding `kp-field`, the same way as the browser's own checks.
 * `kp-field` reads the native validity, so a validator set only in code (`Validators.required`, `Validators.min(1)`,
 * a custom validator) would otherwise make the control invalid in Angular but show nothing. This directive puts the
 * first error's message in the control's custom validity, and shows the field's error when Angular marks the control
 * touched (`markAsTouched`, `markAllAsTouched`); `reset()` hides it again. As a result `kp-form` also refuses to
 * submit while Angular says the control is invalid.
 *
 * Messages come from the locale for Angular's built-in validators. A custom validator's message is its error value
 * when that is a string, or its `message` when that is a string; anything else shows the locale's general "invalid".
 *
 * ```ts
 * readonly form = new FormGroup({ amount: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]) });
 * ```
 * ```html
 * <div kp-field>
 *   <label>Amount</label>
 *   <input kp-number formControlName="amount">
 * </div>
 * ```
 *
 * On a `<ul kp-list>` the message goes on the hidden select that stands in for the list (`listFormControl`), which
 * is what `kp-field` checks.
 *
 * Outside a `kp-field` it does nothing. Import it with `KpForms`.
 */
@Directive({
  selector: `
    input[formControlName], input[formControl], input[ngModel],
    select[formControlName], select[formControl], select[ngModel],
    textarea[formControlName], textarea[formControl], textarea[ngModel],
    ul[kp-list][formControlName], ul[kp-list][formControl], ul[kp-list][ngModel]`,
})
export class KpFieldValidation implements DoCheck {
  readonly #element: Validatable = validatable(inject(ElementRef).nativeElement);
  readonly #ngControl = inject(NgControl, { self: true });
  #control: AbstractControl | null = null;
  #subscription: Subscription | undefined;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const controller = new AbortController();
    // Messages are in the locale's language, so a language switch rewrites them.
    onLocaleChange(() => this.#sync(), controller.signal);
    destroyRef.onDestroy(() => {
      controller.abort();
      this.#subscription?.unsubscribe();
      setCustomError(this.#element, SOURCE, '');
    });
  }

  /** The directive may run before `formControlName` has its control, and `[formControl]` can be given a new one. */
  ngDoCheck(): void {
    const control = this.#ngControl.control;
    if (control === this.#control) return;
    this.#subscription?.unsubscribe();
    this.#control = control;
    this.#subscription = control?.events.subscribe(event => {
      if (event instanceof StatusChangeEvent) this.#sync();
      else if (event instanceof TouchedChangeEvent) this.#showOrHide(event.touched);
    });
    this.#sync();
  }

  #sync(): void {
    const control = this.#control;
    if (!control) return;
    setCustomError(this.#element, SOURCE, control.enabled && control.errors ? messageFor(control.errors) : '');
    // kp-field may have checked the control before Angular ran the validators; check again once touched.
    if (control.touched) this.#field()?.validate();
  }

  #showOrHide(touched: boolean): void {
    const field = this.#field();
    if (touched) field?.validate();
    else field?.reset();
  }

  #field(): KpField | undefined {
    const host = this.#element.closest<HTMLElement>('[kp-field]');
    if (!host) return undefined;
    upgrade(host);
    return getBehavior(host, KpField);
  }
}

/** The element that carries the validity: the control itself, or for a `kp-list` its stand-in select. */
function validatable(element: HTMLElement): Validatable {
  return element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement
    ? element
    : listFormControl(element);
}

/** The message for the first of Angular's validation errors, in the current locale. */
export function messageFor(errors: ValidationErrors): string {
  const { text } = getLocale();
  const [key, value] = Object.entries(errors)[0] ?? ['', null];
  switch (key) {
    case 'required':
    case 'requiredTrue':
      return text.required;
    case 'minlength':
      return formatText(text.tooShort, { min: value.requiredLength });
    case 'maxlength':
      return formatText(text.tooLong, { max: value.requiredLength });
    case 'min':
      return formatText(text.rangeUnderflow, { min: value.min });
    case 'max':
      return formatText(text.rangeOverflow, { max: value.max });
    case 'pattern':
      return text.patternMismatch;
    case 'email':
      return text.typeMismatch;
  }
  if (typeof value === 'string' && value !== '') return value;
  if (typeof value?.message === 'string' && value.message !== '') return value.message;
  return text.invalid;
}
