# values.ts
[Source](../src/values.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Reading a form's values with their types, and writing a value into a field the way the user would, through the field's component.

## API
| Function | Meaning |
|---|---|
| `readValues(form)` | The form's typed values (numbers, lookup values, booleans), as `getFormValue` from the core reads them |
| `writeValue(form, name, value)` | Writes the field, radio group or checkbox group called `name`; returns whether a field was found |
| `writeValues(form, values)` | `writeValue` for each property; names that are not fields are left alone |

`controlsNamed` (the controls with a name, disabled ones included) and `sameValue` are used by the runtime and not exported from the package.

## Behavior of `writeValue`
- Goes through the component when the control has one: `kp-number` (`setNumber`), `kp-lookup`, `kp-date`, `kp-mask`, `kp-time` (`setValue`), `kp-tags` (`tags`), `kp-tristate` (`state`). A lookup so shows its item and a number its grouping.
- Plain controls: a radio group checks the radio whose value matches; a single checkbox takes a boolean, a group a list of values; a multiple `select` selects the options; a file input can only be cleared (with `null`); everything else gets `value` as text (a `Date` as `YYYY-MM-DD`).
- Then fires `input` and `change` (bubbling), as typing would, so other listeners, Angular's forms among them, see the change.
- A value equal to the current one does nothing and fires nothing.

## Decisions and why
- **Through the component, not `control.value`.** The value shown and the value kept differ for lookups, numbers and dates; writing the control directly would leave them out of step.
- **Events fire so other listeners see the change.** The code comment names Angular's forms.
- **No change, no events** ("a field the user hasn't touched stays untouched" in the code): writing a computed value that is already there must not mark the field edited.
- **Disabled controls are found too**, because a field hidden by `data-show-if` is disabled and can still be written.
- **`sameValue` compares as the user sees it**: empty is empty (`null`, `''`, an empty list), numbers by value, other values by their JSON.

## Related
[form-runtime](form-runtime.md) · [Package README](README.md)
