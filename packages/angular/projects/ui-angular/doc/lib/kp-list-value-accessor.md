# kp-list-value-accessor.ts
[Source](../../src/lib/kp-list-value-accessor.ts) · Package: @ketpsi/ui-angular

## Purpose
A `ControlValueAccessor` directive that binds `formControlName`, `formControl` and `ngModel` to `<ul kp-list>` ([list](../../../../../ui/doc/list/list.md)). A single-choice list gives the selected value (`string | null`); a `multiple` list gives a `string[]`. It also binds `<ul kp-tree checkboxes>` ([tree](../../../../../ui/doc/tree/tree.md)), whose value is the `string[]` of its checked leaves. Values are the items' `data-value`, else their text.

```html
<ul kp-list multiple formControlName="branches" aria-label="Branches">
  <li data-value="10">Central</li>
  <li data-value="20">Vanak</li>
</ul>
```
Import `KpListValueAccessor` in the component's `imports`.

## How it works
Selector: `ul[kp-list]` or `ul[kp-tree][checkboxes]` with `[formControlName]`, `[formControl]` or `[ngModel]`. It provides `NG_VALUE_ACCESSOR`. Host events: `kp-list-change` and `kp-tree-select` call `notifyChange()`, `focusout` calls the touched callback when focus leaves the list.

- `writeValue(value)`: remembers the value as a list of strings (`null` and `undefined` give an empty list, a single value becomes a one-item list, everything is converted with `String`), applies it with `KpList.values = …` and, the first time, starts a `MutationObserver` on the items, nested ones too.
- The observer applies the remembered value again whenever items are added or removed, so a list rendered with `@for` after the form value was written still shows its selection.
- `notifyChange()`: remembers the list's current values and sends `list.values` for a `multiple` list or `list.value` (`string | null`) for a single one.
- `registerOnChange`, `registerOnTouched`: store the callbacks.
- `setDisabledState(disabled)`: sets or removes `aria-disabled="true"` on the list, which blocks the user's changes in `KpList`.
- `ngOnDestroy()`: disconnects the observer.
- The behavior is reached with `upgrade(element)` and `getBehavior` ([registry](../../../../../core/doc/behaviors/registry.md)).

## Decisions and why
- **`upgrade()` before reading the behavior.** Angular writes the first value before the registry's observer has attached `KpList`; the comment says "Angular writes the first value before the DOM observer would run" (same reason as [kp-value-accessor](kp-value-accessor.md)).
- **The written value is kept and applied again when items arrive.** The comment: "applied again when items are added later (e.g. by `@for`)".
- **A disabled control becomes `aria-disabled="true"` on the list.** `KpList` treats that as locked ([list](../../../../../ui/doc/list/list.md)); the items' own state is not changed.
- **Single gives `string | null`, multiple gives `string[]`.** The shape follows the list's `multiple` attribute at the time of the change.
- **A separate directive from `KpValueAccessor`.** The selector and the value type differ; the code gives no further reason.

## Pitfalls
- The directive must be in the component's `imports`; without it Angular finds no accessor for the `ul`.
- A written value that matches no item selects nothing, and no error is reported; it is kept and matched again when items change.
- `KpList.values` selects only the first value when the list is not `multiple`, so writing an array to a single list keeps one value.
- The values are strings: a control that holds numbers gets strings back.
- `checkboxes` must be a plain attribute in the template, not a binding, for the selector to match.

## Related
[list](../../../../../ui/doc/list/list.md) · [kp-value-accessor](kp-value-accessor.md) · [public-api](../public-api.md) · [Package README](../README.md)
