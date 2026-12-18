# control-editor.ts
[Source](../../src/data-table/control-editor.ts) · Package: @ketpsi-net/ui

## Purpose
`controlEditor(markup, options?)`: builds a column's cell editor (`KpCellEditor`, [table](../../../core/doc/tables/table.md)) from native markup with `kp-*` attributes, so an editable cell of the [data table](data-table.md) can use any control of the library: a masked input, a lookup with server search, a date range, a tags input. Without it a column has only the built-in editors for its `type` ([cells](cells.md)).

```ts
import { controlEditor } from '@ketpsi-net/ui';

columns: [
  { field: 'card', title: 'Card', editor: controlEditor('<input kp-mask="9999 9999 9999 9999">') },
  { field: 'bank', title: 'Bank', editor: controlEditor('<select kp-lookup="banks" server-search></select>') },
  { field: 'tags', title: 'Tags', editor: controlEditor('<select kp-tags multiple></select>') },
  { field: 'range', title: 'Period', editor: controlEditor(() => makePeriodEditor()) },
]
```

## How it works
- `markup` is a string (parsed again for every edit; it must have one root element) or a function that makes a new element each time. `options.control` is a CSS selector for the control when the markup is a wrapper with several fields; by default the control is the root when it is an `input`, `select` or `textarea`, else the first one inside it. No control is an error.
- `create(context)` makes the element, names the control after the column title (`options.label` overrides it; a name in the markup is kept) and applies the column's `required`.
- `attached()` (called by the table once the element is in the document, because kp controls attach only there) runs `upgrade` on the element and **writes the cell's value through the control's component**: a `setNumber` (a number control: grouping shows), a `setValue` (lookup, date, mask, time: a lookup shows its item; a day number in a `date` column becomes an ISO string), `tags` (a tags input), the `state` of a tri-state checkbox, a checkbox's `checked`, the selected options of a `select multiple`, else the plain `value`. It copies the approach of `writeValue` in `@ketpsi-net/ui-forms` and does not import from it; it fires no events.
- `value()` reads the control back with core's `getControlValue` (a behavior's `formValue`: a lookup's value, a number, a mask's typed text; a checkbox gives `checked`) and trims text, empty text being `null`. While the control still holds what it was given (nothing typed, or a lookup whose items never finished loading) it returns the cell's own value instead of what the control made of it, so an untouched editor changes nothing.
- `focus()` focuses a lookup's button, else the control, and selects the text of a text input. A tags input forwards focus to its own text box.
- The table does the rest: Enter saves and moves on, Escape cancels, Tab saves; popups of the control (a lookup list sits in the cell, a calendar in a `[popover]` in the body) count as inside the cell; `required` and `aria-invalid` work as for any cell.

## Decisions and why
- **Written through the component, read with `getControlValue`.** A masked or grouped control shows a formatted text that is not the value; only the component knows both ([form-value](../../../core/doc/forms/form-value.md)).
- **It does not import `@ketpsi-net/ui-forms`.** The forms package depends on this one; the few lines are copied instead.
- **Behaviors are found by what they offer (`setNumber`, `setValue`, `tags`, `state`), not by class.** It keeps the data table from importing every control class; the control's behavior still has to be defined (`KetPsiUI` defines the whole library).
- **The untouched value is returned as given,** like the built-in editors' "an untouched editor saves nothing", but decided from the control's value (a custom editor is always read) rather than from input events, which not every control fires.

## Pitfalls
- The control's behavior must be defined, or the markup is a plain input and the typed value is plain text.
- A popup that is neither inside the cell nor a `[popover]` ends editing when focus moves into it.
- `markup` as a string is parsed on every edit; use a function when the element needs listeners or children made in code.
- The helper is exported by `@ketpsi-net/ui` as `controlEditor` (with the options type `KpControlEditorOptions`).

## Related
[data-table](data-table.md) · [cells](cells.md) · [table](../../../core/doc/tables/table.md) · [lookup](../lookup/lookup.md) · [mask](../mask/mask.md) · [tags](../tags/tags.md) · [index](../index.md)
