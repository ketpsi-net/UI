# kp-value-accessor.ts
[Source](../../src/lib/kp-value-accessor.ts) · Package: @ketpsi-net/ui-angular

## Purpose
A `ControlValueAccessor` directive that binds `formControlName`, `formControl` and `ngModel` to `<input kp-number>`, `<select kp-lookup>` and `<input kp-date>` with **typed values**: a `number | null` for the number input, the lookup's value type (for example a numeric id) for the select, and an ISO date string (`YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm` with `time`) or `null` for the date input. Angular's built-in accessors would give strings (for a date, the typed, possibly Jalali, text).

```html
<form [formGroup]="form">
  <input type="text" kp-number formControlName="amount" group-separator=",">
  <select kp-lookup="currency" formControlName="currency"></select>
  <input type="text" kp-date formControlName="issueDate">
</form>
```
Import `KpValueAccessor` in the component's `imports`.

## How it works
Selector: `input[kp-number]`, `input[kp-date]`, `input[kp-mask]`, `input[kp-time]` or `select[kp-lookup]`, each with `[formControlName]`, `[formControl]` or `[ngModel]`. It provides `NG_VALUE_ACCESSOR`. Host events: `input` and `change` call `notifyChange()`, `blur` calls `onTouched()`.

- `writeValue(value)`: gets the behavior (see below). For `KpNumber` it calls `setNumber(toNumberOrNull(value))` ([number](../../../../../ui/doc/number/number.md)); for `KpLookup` it calls `setValue(value)` ([lookup](../../../../../ui/doc/lookup/lookup.md)); for `KpDate` it calls `setValue(value)` with an ISO string or a `Date` (anything else becomes `null`) ([date](../../../../../ui/doc/date/date.md)), so the control can be set with `'2024-08-02'` or `new Date(...)` and the input shows it in the locale's calendar.
- `notifyChange()`: sends `behavior.formValue ?? null` to Angular.
- `registerOnChange`, `registerOnTouched`: store the callbacks.
- `setDisabledState(disabled)`: sets `element.disabled`. A lookup picker mirrors it to its button.
- `toNumberOrNull`: `null`, `undefined` and `''` become `null`; other values go through `Number`, and non-finite results become `null`.

`#behavior()` calls `upgrade(element)` ([registry](../../../../../core/doc/behaviors/registry.md)) and then `getBehavior` for `KpNumber`, `KpLookup` or `KpDate`.

## Decisions and why
- **`upgrade()` on every access.** Angular writes the first value to the accessor before the `MutationObserver` of the registry has run, so the behavior would not exist yet. `upgrade` attaches it right away; it does nothing when the behavior is already there.
- **Typed values come from `formValue`.** The behaviors already know the number or the lookup item's value ([form-value](../../../../../core/doc/forms/form-value.md)); the accessor only forwards them.
- **A lookup value written before the items load is applied later.** `setValue` assigns `select.value`, which `KpLookup` keeps pending until the items are loaded ([lookup](../../../../../ui/doc/lookup/lookup.md)). That is why a form with a saved currency id works with an asynchronous lookup.
- **Touched comes from `blur`.** The searchable lookup dispatches `blur` on its select when focus leaves its button and popup, so the same host listener works for both controls.
- **A date control holds an ISO string, whatever the display calendar.** `formValue` of `KpDate` is `YYYY-MM-DD`, so a form model and the server never see Jalali ([date](../../../../../ui/doc/date/date.md)). `writeValue` also takes a `Date`.
- **A `multiple` lookup binds an array.** `formValue` of a `select[multiple][kp-lookup]` is an array of typed values and `setValue` takes an array, so the same accessor code gives `number[]` (or the lookup's value type) with no change; a spec covers it ([lookup](../../../../../ui/doc/lookup/lookup.md)).
- **`kp-mask`** gets `setValue(String(value))` (or `null`) and gives back the typed characters with Latin digits, without the literals unless the mask keeps them.
- **`kp-time`** gets `setValue` with text, seconds since midnight or a `Date` (or `null`) and gives back `HH:mm` (`HH:mm:ss` with `seconds`) with Latin digits ([time](../../../../../ui/doc/time/time.md)).
- **It only covers `kp-number`, `kp-date`, `kp-mask`, `kp-time` and `kp-lookup`.** Other `kp-*` components use Angular's built-in accessors on their native control (text, checkbox, radio).

## Pitfalls
- `KpDate` fires `input` while the user types, so the control value is the ISO date when the typed text is a valid date and `null` otherwise.
- A choice in the searchable lookup dispatches both `input` and `change`, so Angular is notified twice with the same value (harmless).
- `KpValueAccessor` must be in the component's `imports`; without it Angular uses its default accessor and gives strings.
- A `select[kp-lookup]` bound with `formControlName` and a `kp-lookup` name that is registered late loads when the lookup is registered; `writeValue` before that is kept pending.

## Related
[provide-ketpsi-ui](provide-ketpsi-ui.md) · [number](../../../../../ui/doc/number/number.md) · [date](../../../../../ui/doc/date/date.md) · [lookup](../../../../../ui/doc/lookup/lookup.md) · [Package README](../README.md)
