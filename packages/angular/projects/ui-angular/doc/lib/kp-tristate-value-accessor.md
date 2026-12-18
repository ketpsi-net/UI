# kp-tristate-value-accessor.ts
[Source](../../src/lib/kp-tristate-value-accessor.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpTriStateValueAccessor` binds `formControlName`, `formControl` and `ngModel` to a `kp-tristate` checkbox ([tristate](../../../../../ui/doc/tristate/tristate.md)) as `true`, `false` or `null` ("either"), the way PrimeNG's `p-triStateCheckbox` is bound. Part of [KpForms](kp-forms.md).

```html
<label><input type="checkbox" kp-checkbox kp-tristate formControlName="hasChange"> آیتم ایجاد کرده</label>
```

## How it works
- **Selector:** `input[type=checkbox][kp-tristate]` with `formControlName`, `formControl` or `ngModel`. Angular prefers it over its own checkbox accessor.
- **`writeValue(value)`** sets the behavior's `state`: `true` or `false` as given, anything else `null`. It attaches the behavior first with `upgrade`, because Angular writes the first value before the DOM observer would.
- **Changes:** on the checkbox's `change`, the control gets the new `state`.
- **Touched:** on `blur`.
- **`setDisabledState`** sets the checkbox's `disabled`.

## Decisions and why
- **Its own accessor.** Angular's `CheckboxControlValueAccessor` reads `checked`, so "either" and "no" would both be `false`.

## Related
[kp-forms](kp-forms.md) · [kp-tags-value-accessor](kp-tags-value-accessor.md) · [Package README](../README.md)
