# form-value.ts
[Source](../../src/forms/form-value.ts) · Package: @ketpsi/ui-core

## Purpose
Reads the values of a form with their types. A native form gives only strings; with `kp-number` and `kp-lookup` the app wants a number, or the lookup's value (for example a numeric id). `getFormValue` is used by `kp-form` ([form](../../../ui/doc/form/form.md)) and can be called on any `<form>`; `getControlValue` reads one control.

## How it works
`KpFormValueProvider`: `{ readonly formValue: unknown }`. A behavior that implements it says "my typed value is `formValue`" (`KpNumber`, `KpLookup`, `KpFile`, `KpForm`).

`getControlValue(control)`:
1. The first attached behavior ([getBehaviors](../behaviors/registry.md)) that has a `formValue` property wins.
2. `<select multiple>`: array of the selected option values.
3. `<input type="file">`: the chosen `File` or `null`; with `multiple`, an array of files.
4. `<input type="number">`: `null` when empty, otherwise `valueAsNumber`.
5. Otherwise `control.value`, with Latin digits (`toLatinDigits`) when the control is marked `data-kp-local-digits` (a plain text input in a `kp-field` showing local digits, [local-digits](../../../ui/doc/field/local-digits.md)).

`getFormValue(form)` returns `Record<string, unknown>` keyed by control `name`:
- Disabled controls and controls without a name are skipped, like native submission. `submit`, `reset`, `button` and `image` inputs are skipped.
- Controls are grouped by name with `Map.groupBy`.
- A radio group gives the checked value or `null`.
- One checkbox gives `true` or `false`, or its behavior's `formValue` when it has one (a `kp-tristate` gives `null` for either); several checkboxes with one name give an array of the checked values.
- One control of any other kind gives `getControlValue`; several controls with the same name give an array of their values.

## Decisions and why
- **Types come from behaviors, not from parsing the string.** The text `"1,250"` cannot be told from a code; the behavior that formatted it knows the number. The `KpFormValueProvider` interface keeps the core free of imports from `@ketpsi/ui`.
- **A lone checkbox is a boolean, a named group is an array.** Apps bind a flag or a multi-select, and this matches both.
- **A file input gives `File` objects, not its value.** The native value is a made-up path (`C:akepath\…`); the files are what an app sends (in a `FormData`, or read with `FileReader`).
- **Disabled and unnamed controls are skipped.** Same rule as `FormData`, so both views of the form agree.
- **`Map.groupBy` needs ES2024.** `tsconfig.base.json` now sets target and lib to `ES2024` ([root README](../../../../README.MD)). The reason for choosing `groupBy` over a manual loop is not stated in the code.

## Pitfalls
- The provider check is structural (`'formValue' in behavior`): any behavior with a `formValue` member counts.
- Controls follow `form.elements`, as in native forms.

## Related
[registry](../behaviors/registry.md) · [form](../../../ui/doc/form/form.md) · [number](../../../ui/doc/number/number.md) · [lookup (ui)](../../../ui/doc/lookup/lookup.md) · [index](../index.md)
