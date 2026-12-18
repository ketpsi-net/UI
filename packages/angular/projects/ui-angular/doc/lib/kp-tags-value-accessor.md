# kp-tags-value-accessor.ts
[Source](../../src/lib/kp-tags-value-accessor.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpTagsValueAccessor` binds `formControlName`, `formControl` and `ngModel` to a `kp-tags` select ([tags](../../../../../ui/doc/tags/tags.md)) as a `string[]`, the way PrimeNG's `p-chips` is bound. Part of `KpForms`.

```html
<div kp-field>
  <label>PNR</label>
  <select multiple kp-tags formControlName="pnrs" transform="upper" separator="," placeholder="PNR را بنویسید و Enter بزنید"></select>
</div>
```

## How it works
- **Selector:** `select[kp-tags]` with `formControlName`, `formControl` or `ngModel`. Angular prefers it over its own multiple-select accessor.
- **`writeValue(value)`** sets the behavior's `tags` (an array; anything else clears them). It attaches the behavior first with `upgrade`, because Angular writes the first value before the DOM observer would.
- **Changes:** on the select's `change`, the control gets `tags` (a new `string[]`).
- **Touched:** when focus leaves the tag box (the select itself never takes focus).
- **`setDisabledState`** sets the select's `disabled`; the behavior disables the text box and the remove buttons.

## Decisions and why
- **Its own accessor.** Angular's `SelectMultipleControlValueAccessor` only selects the options it rendered from the template (`<option [ngValue]>`), so typed tags, which are options the behavior makes, would be lost on `setValue`.

## Related
[kp-forms](kp-forms.md) · [kp-segmented-value-accessor](kp-segmented-value-accessor.md) · [Package README](../README.md)
