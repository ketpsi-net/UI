# cells.ts
[Source](../../src/data-table/cells.ts) · Package: @ketpsi/ui

## Purpose
Helpers of the [data table](data-table.md) for one cell: the text a cell shows, the value written to Excel, how a body cell is filled, and the editor input of an editable cell. Internal to the package.

## How it works
- `LookupTexts`: `ReadonlyMap<lookup name, ReadonlyMap<String(value), display text>>`, filled by the table from the lookups' items.
- `renderCell(…, digits)` writes the cell text with every digit in `digits` (the table passes `digitsFor(table)`); `cellText` itself, also used for the Excel export, is unchanged.
- `cellText(column, value, row, lookups, locale = current)`: `column.format(value, row)` when there is one; otherwise `''` for `null`, `undefined` and `''`; then by type: a `number` with `formatColumnNumber` ([query](../../../core/doc/tables/query.md)), a `date` with `formatDayForDisplay` in the locale's calendar and digits, a `boolean` as the locale's `yes`/`no`, a `lookup` as the lookup item's display text (the raw value when the item is not loaded), anything else `String(value)`. Values that cannot be read as the column type are shown as `String(value)`.
- `sheetValue(column, value, row, lookups)`: for the Excel export. Without a `format`, `number` and `boolean` columns give a number or a boolean (`null` when empty); everything else gives the cell text, `null` when empty.
- `renderCell(cell, column, value, row, lookups, editable)`: a `boolean` column without `format` gets a checkbox (`kp-checkbox`, `tabindex="-1"`, `aria-label` = the column title, disabled unless the cell is editable); other columns get `textContent` from `cellText`.
- `createEditor(column, title)`: the input for editing, by type: `number` is `<input type="text" kp-number>` with `group-separator=","` (unless `grouping: false`), `precision` and `negative`; `date` is `<input type="text" kp-date>`; `lookup` is `<select kp-lookup="name">`; otherwise a text input. It has `kp-data-table-editor`, an `aria-label` and `required` when the column is required. Booleans are toggled in place and have no editor.
- `fillEditor(editor, column, value)`: attaches the kp control with `upgrade` and writes the value through its `setNumber` or `setValue` (a date given as a day number becomes ISO), else sets the plain input's value.
- `readEditor(editor)`: the typed value of the kp control (`formValue`), or the trimmed text, `null` when empty.
- A column with `render` skips `renderCell`: the table fills the cell itself and passes `cellText` as the context's `text` ([data-table](data-table.md#custom-cells-render)).
- These are the **built-in** editors. A column with its own `editor` (`KpCellEditor`) skips them: see [control-editor](control-editor.md).

## Decisions and why
- **Put the editor in the document, then call `fillEditor`.** The doc comment says kp controls attach only there; `fillEditor` calls `upgrade` ([registry](../../../core/doc/behaviors/registry.md)).
- **Booleans render as a checkbox, not text.** The comment: "so its state is read out" (by assistive technology).
- **The checkbox is not disabled when the cell is editable.** The cell toggles it, and a disabled box would look unavailable (code comment).
- **Numbers and booleans stay typed in Excel; dates become text in the locale's calendar** (comment on `sheetValue`), so a sum works in Excel and a Persian date reads as typed.
- **Values from `kp-*` controls come through `formValue`.** The editors give typed values (a number, an ISO date, a lookup's value) rather than strings ([form-value](../../../core/doc/forms/form-value.md)).

## Pitfalls
- A lookup cell shows the raw value until the lookup's items are loaded ([data-table](data-table.md)).
- `renderCell` for a boolean column with `format` shows the formatted text, not a checkbox.
- `createEditor` for a lookup column with no `lookup` name creates `kp-lookup=""`.

## Related
[data-table](data-table.md) · [control-editor](control-editor.md) · [query](../../../core/doc/tables/query.md) · [number](../number/number.md) · [date](../date/date.md) · [lookup](../lookup/lookup.md) · [index](../index.md)
