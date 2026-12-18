# kp-segmented-value-accessor.ts
[Source](../../src/lib/kp-segmented-value-accessor.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpSegmentedValueAccessor` binds `formControlName`, `formControl` and `ngModel` to a whole `kp-segmented` group ([segmented](../../../../../ui/doc/segmented/segmented.md)), the way PrimeNG's `p-selectButton` is bound. The value is the chosen value (`string | null`) for radios, a `string[]` for checkboxes, and a `boolean` for one checkbox (a toggle button). Part of `KpForms`.

```html
<fieldset kp-field kp-segmented formControlName="penaltyType" required>
  <legend>نوع جریمه</legend>
  @for (option of penaltyTypeOptions; track option.code) {
    <label><input type="radio" name="penaltyType" [value]="option.code"> {{ option.name }}</label>
  }
</fieldset>
```

## How it works
- **Selector:** `[kp-segmented]` with `formControlName`, `formControl` or `ngModel`. The inputs inside need no binding of their own.
- `writeValue(value)`: keeps the value and applies it through `KpSegmented.value`. A `MutationObserver` applies it again when inputs are added later, such as options rendered by `@for` after the first write.
- `(change)` on the group: sends `KpSegmented.value` to Angular.
- `(focusout)` leaving the group: marks the control touched.
- `setDisabledState`: sets `disabled` on a fieldset (which disables every input natively), or on each input of a `div` host.
- The behavior is attached right away (`upgrade`), because Angular writes the first value before the registry's observer would run.

## Decisions and why
- **One binding for the group.** Angular's own radio accessor needs `formControlName` on every radio and has nothing for an array of checkboxes; one binding on the group covers both.
- **Values as text**, like `KpListValueAccessor` ([kp-list-value-accessor](kp-list-value-accessor.md)): an input's `value` is text, so `[value]="2"` reads back as `'2'`.

## Pitfalls
- Don't also put `formControlName` on the inputs; two accessors would fight over them.

## Related
[kp-forms](kp-forms.md) · Back to the [adapter docs](../README.md)
