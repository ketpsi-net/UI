# kp-rating-value-accessor.ts
[Source](../../src/lib/kp-rating-value-accessor.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpRatingValueAccessor` binds `formControlName`, `formControl` and `ngModel` to a whole `kp-rating` group ([rating](../../../../../ui/doc/rating/rating.md)). The control gets the chosen star as a `number`, or `null` when the rating is cleared. Part of `KpForms`.

```html
<fieldset kp-field kp-rating formControlName="score" name="score" max="5">
  <legend>Score</legend>
</fieldset>
```

## How it works
- **Selector:** `[kp-rating]` with `formControlName`, `formControl` or `ngModel`.
- `writeValue(value)`: keeps the value as a number (or `null`) and applies it through `KpRating.value`. A `MutationObserver` applies it again when the radios are rebuilt (a changed `max`).
- `(change)` on the group: sends `KpRating.value` to Angular. Clearing a star fires `change` too, so the control becomes `null`.
- `(focusout)` leaving the group: marks the control touched.
- `setDisabledState`: sets `disabled` on a fieldset, or on each radio of a `div` host.
- The behavior is attached right away (`upgrade`), because Angular writes the first value before the registry's observer would run.

## Decisions and why
- **A number, not text.** A rating is a number in a model; the radios' text values are converted by `KpRating.value`.

## Pitfalls
- Don't put `formControlName` on the generated radios; the group is the control.

## Related
[kp-forms](kp-forms.md) · [kp-segmented-value-accessor](kp-segmented-value-accessor.md) · Back to the [adapter docs](../README.md)
