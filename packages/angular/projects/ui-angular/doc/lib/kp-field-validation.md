# kp-field-validation.ts
[Source](../../src/lib/kp-field-validation.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpFieldValidation` shows the errors of Angular validators in `kp-field`. `kp-field` reads the browser's validity, so a validator set only in code (`Validators.required`, `Validators.min(1)`, a custom validator) made the control invalid in Angular but showed nothing. Validation attributes in the template (`required`, `maxlength`) worked already, because Angular keeps them on the element.

## How it works
- **Selector:** `input`, `select`, `textarea` and `ul[kp-list]` with `formControlName`, `formControl` or `ngModel`. Outside a `kp-field` it does nothing. For a `kp-list` the error goes on the hidden select that stands in for the list ([list-form-control](../../../../../ui/doc/list/list-form-control.md)), which `kp-field` checks and which copies `aria-invalid` to the list.
- **Following the control:** `ngDoCheck` notices when `NgControl.control` is set (after `formControlName` resolves it) or replaced (a new `[formControl]`), and subscribes to its `events`.
- **Status changes:** the first error's message goes into the control's custom validity with `setCustomError(element, 'angular', message)` ([custom-error](../../../../../core/doc/forms/custom-error.md)), and is cleared when the control is valid or disabled. If the control is touched, the field's `validate()` runs, because `kp-field` may have checked before Angular ran the validators.
- **Touched changes:** touched (`markAsTouched`, `markAllAsTouched`, blur) calls the field's `validate()`, which shows the error; untouched (`markAsUntouched`, `reset()`) calls `reset()`, which hides it.
- **Locale changes** rewrite the message. On destroy the `angular` error is cleared.

`messageFor(errors)` uses the first error key:

| Angular error | Locale text |
|---|---|
| `required`, `requiredTrue` | `required` |
| `minlength`, `maxlength` | `tooShort` `{min}`, `tooLong` `{max}` (from `requiredLength`) |
| `min`, `max` | `rangeUnderflow` `{min}`, `rangeOverflow` `{max}` |
| `pattern` | `patternMismatch` |
| `email` | `typeMismatch` |
| any other | the error value if it's a string, else its `message` if that's a string, else `invalid` |

## Decisions and why
- **Custom validity, not a second error element.** `kp-field` already shows custom validity messages, links them with `aria-describedby` and marks the control `aria-invalid`; and `kp-form` blocks submitting while the control is invalid, so Angular-invalid forms are blocked too.
- **Its own source in `setCustomError`.** `kp-number` and `kp-date` clear their own error whenever their check passes; with plain `setCustomValidity` that would also clear the Angular error.
- **Shown when Angular says touched.** The field already shows errors after the user leaves it; following Angular's touched state makes `markAllAsTouched()` on submit work as Angular developers expect.

## Pitfalls
- A validator that only runs on submit (`updateOn: 'submit'`) updates the message only then.
- On a radio group every radio gets the message; `kp-field` reads the first.

## Related
[kp-forms](kp-forms.md) · [kp-value-accessor](kp-value-accessor.md) · [field](../../../../../ui/doc/field/field.md) · Back to the [adapter docs](../README.md)
