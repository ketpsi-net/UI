# filter-bar.ts / filter-values.ts / filter-bar.css
[Source (ts)](../../src/filter-bar/filter-bar.ts) · [Source (values)](../../src/filter-bar/filter-values.ts) · [Source (css)](../../src/filter-bar/filter-bar.css) · Package: @ketpsi/ui

## Purpose
`<div kp-filter-bar>` (`KpFilterBar`): a filter bar for a list (an inbox). It wraps a `<form>` of filter fields and adds Apply and Clear buttons, a "Save filter" button, and a row of saved filters (chips) that apply on a click. On narrow screens it collapses to one "Filters" button with a count badge that opens the form as a panel.

```html
<div kp-filter-bar for="inbox" storage-key="inbox-filters">
  <form>
    <div kp-field><label>Title</label><input name="title"></div>
    <div kp-field><label>Amount</label><input kp-number name="amount"></div>
    <div kp-field><label>Status</label><select kp-lookup="status" name="status"></select></div>
  </form>
</div>
<table kp-data-table="inbox-table" id="inbox"></table>
```
```ts
const bar = getBehavior(host, KpFilterBar)!;
bar.filters = await loadFromServer();                 // chips, no event, no storage
host.addEventListener('kp-filter-change', event => load((event as CustomEvent<KpFilterChangeDetail>).detail.values));
host.addEventListener('kp-filter-saved', event => post((event as CustomEvent<KpFilterListDetail>).detail.filter));
host.addEventListener('kp-filter-removed', event => del((event as CustomEvent<KpFilterListDetail>).detail.filter));
```

## Attributes
- `for`: the id of a `kp-data-table`. After every `kp-filter-change` the values are set on it (see below).
- `storage-key`: keep the saved filters in `localStorage` under this key (a JSON array of `{ name, values }`). Malformed entries are skipped; unreadable storage gives no filters. Without it nothing is stored: use the property and the events to keep them on a server.

## Markup the behavior adds
- A `button[kp-filter-toggle]` first in the bar (label "Filters" and a `kp-badge` count of the fields that have a value in the last applied filter). It has `aria-controls` (the form) and `aria-expanded`.
- In the form, after your fields, `div[kp-filter-actions]`: Apply (`type="submit"`), Clear, "Save filter" and a hidden inline editor (`span[kp-filter-name]`: a text input, Save, Cancel).
- After the form, `div[kp-filter-saved][role="group"]` with one `span[kp-filter-chip]` per saved filter: `button[kp-filter-chip-apply][aria-pressed]` and `button[kp-filter-chip-remove]` (`×`, named "Remove filter {name}"). The row is `hidden` while there are no filters.
Texts come from the locale: `filters`, `applyFilter`, `clearFilter`, `saveFilter`, `filterName`, `save`, `cancel`, `savedFilters`, `removeSavedFilter`.

## Behavior
`KpFilterBar`: `attribute = 'kp-filter-bar'`, `hosts = ['div', 'section']`. It needs a `<form>` inside; without one it does nothing.

- **Apply:** the form's submit (the Apply button, or Enter in a field) reads `getFormValue(form)` and fires `kp-filter-change` with `source: 'apply'`. Disabled and unnamed controls are skipped, as in a submit.
- **Clear:** writes an empty value into every named field and fires `kp-filter-change` with `source: 'clear'`.
- **Save filter:** the button shows an inline name input (no dialog: the message box has no prompt). Enter or Save stores the form's current values (applied or not) under the trimmed name, adds the chip and fires `kp-filter-saved`; Escape or Cancel closes it. An empty name does nothing. A name that exists is replaced.
- **Chip:** a click writes the filter's values into the controls (fields the filter does not mention are emptied), then fires `kp-filter-change` with `source: 'saved'` and `filter`. A click on the pressed chip clears instead (`source: 'clear'`). A chip is pressed (`aria-pressed="true"`) while the last applied values equal its values; editing fields does not change it until the next apply.
- **Remove:** the `×` removes the filter and fires `kp-filter-removed`; the applied values stay as they are.
- **Values written back:** each control is written through its component (`writeValue` in `filter-values.ts`, copied from `@ketpsi/ui-forms`, which `ui` must not import): `kp-number` `setNumber`, `kp-lookup` `setValue`, `kp-date`, `kp-time`, `kp-mask`, `kp-tags`, tri-state checkbox, radio and checkbox groups, `<select multiple>`, plain inputs. It fires `input` and `change` for fields that change. Saved values are plain JSON data (files are dropped), so a saved filter survives storage and a server.
- **Property and methods:** `filters` (get a copy; set renders the chips and fires nothing, writes no storage), `values` (the form now), `applied` (the last applied values), `apply(values?)`, `clear()`, `applySaved(name)`, `save(name)`, `remove(name)`. The methods fire the same events as the buttons.
- **Events** (bubble): `kp-filter-change` (`detail: { values, source: 'apply' | 'clear' | 'saved', filter? }`), `kp-filter-saved` and `kp-filter-removed` (`detail: { filter, filters }`).

## With a data table (`for`)
The table is changed only through its public API. After each `kp-filter-change` the bar compares, per field name, the table's `filters` with the values and calls `setFilter(column, text)` for each column that differs; columns that have a table filter but are not in the values are cleared with `setFilter(column, '')`.
- **A field's `name` must be the column id.**
- Text is `String(value)`: numbers as typed digits, dates as `YYYY-MM-DD`, a one-item array as its item. `false` (from a plain checkbox), empty, `null` and longer arrays mean "no filter" (`''`); a `kp-tristate`'s `false` is "no" and gives `'false'`, its either (`null`) gives `''`. The badge count and a chip's pressed state follow the same rule. A checked checkbox gives `true`, which a boolean column reads.
- A lookup field gives the item's id, but the table filters lookup columns by their display text, so a lookup field does not filter a lookup column. Use `kp-filter-change` and filter by the id on the server (`query` mode) instead.
- Each `setFilter` reloads in query mode (a newer query aborts the older); several changed fields mean several quick queries.
- An id that is not a `kp-data-table` is ignored.

## Layout
The bar is a container (`kp-filter-bar`). Below `40rem` of its own width the form is hidden and appears as a panel under the toggle (`data-open` on the bar); the toggle closes it, so do Escape (focus goes back to the toggle) and every apply, clear or chip. From `40rem` the toggle is hidden and the form is a wrapping row, the saved row below it. The bar uses only `--kp-*` tokens and logical properties.

## Decisions and why
- **Plain-data values, name = form field name.** The same `getFormValue` shape the app already uses; a saved filter is just that object.
- **"Active" is derived from the applied values, not stored.** A chip stays correct after a reload, a server load or a manual edit followed by an apply.
- **No dialog for the name.** A small inline input keeps focus in the bar; `messageBox` has no prompt.
- **A table is filtered only through `setFilter`.** There is no public way to set many filters at once or to set a lookup filter by id.

## Pitfalls
- Saved values must match the form's field names; a value for a missing field is ignored.
- The Apply button is a submit button, so the browser validates the fields first (`required`, `min`…); `apply()` from code skips validation.
- A chip is identified by its name, so names are unique (saving replaces).
- Moving the `<form>` out of the bar after connection is not supported.

## Related
[data-table](../data-table/data-table.md) · [field](../field/field.md) · [number](../number/number.md) · [lookup](../lookup/lookup.md) · [message-box](../message-box/message-box.md) · [app-shell](../app-shell/app-shell.md) · [index](../index.md)
