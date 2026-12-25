# table.ts
[Source](../../src/tables/table.ts) · Package: @ketpsi/ui-core

## Purpose
The **table definition**: one object per entity that says what its columns are and where its rows come from. It replaces the grid config, column, toolbar, shortcut and data-manager helpers of a screen in the old app ([roadmap](../../../../docs/roadmap.md)). The file has the types, `defineTable`, the registry (`registerTable`, `getTable`, `onTableRegistered`) and two helpers (`columnId`, `columnValue`). The component that shows a definition is `<table kp-data-table="name">` ([data-table](../../../ui/doc/data-table/data-table.md)).

```ts
import { defineTable, KetPsiUI } from '@ketpsi/ui-core';

interface Cash { code: number; name: string; amount: number | null; active: boolean }

KetPsiUI.table('cash', defineTable<Cash>({
  key: row => row.code,
  load: (_params, { signal }) => fetch('/api/cash', { signal }).then(r => r.json()),
  columns: [
    { field: 'code', title: 'Code', type: 'number', width: 90, locked: true, frozen: true, editable: false, number: { grouping: false } },
    { field: 'name', title: 'Name', width: 200, required: true, sortable: true, filter: true },
    { field: 'amount', title: 'Balance', type: 'number', width: 150, total: 'sum', number: { precision: 2 }, sortable: true },
    { field: 'active', title: 'Active', type: 'boolean', width: 80 },
  ],
  selection: 'multiple',
  editable: true,
  persist: 'cash',
}));
```
```html
<table kp-data-table="cash"></table>
```

## How it works
### Columns: `KpColumn<T>`
The value comes from `field` (a key of the row), or from `value(row)` for a computed column; a computed column without `field` cannot be edited. `id` names the column in sort, filter, totals, saved layouts and events and defaults to `field`.

| Member | Meaning |
|---|---|
| `title` | Header text |
| `type` | `'text'` (default), `'number'`, `'date'`, `'boolean'`, `'lookup'`. Dates are ISO `YYYY-MM-DD` strings (or `Date`s) shown in the locale's calendar |
| `lookup` | For a `lookup` column: the registered lookup ([lookup](../lookups/lookup.md)) whose `display` is shown and whose items the cell editor offers |
| `number` | `{ precision?, grouping? }`: digits after the decimal mark (default: as many as the value has), thousands grouping (default `true`) |
| `digits` | The digits of the column's cells, total and editor, over the table's: `'latn'` keeps 0-9 in every language, for IP addresses, codes and keys |
| `dir` | `'ltr'` for values that read left to right in every language (IP addresses, codes, URLs); such a column lines up on the left unless `align` is set. Dates are always `ltr` |
| `format(value, row)` | Text for the cell instead of the default for the type |
| `render(value, row, { signal, text })` | What the cell holds instead of plain text: a `Node` (a button, a badge, a fragment of several) or text (never read as HTML). Sorting, filtering, totals and the Excel export still use the value and `format`. `text` is what the cell would show without `render`; `signal` aborts when the cell is drawn again or leaves the table (`KpCellRenderContext`). See [custom cells](../../../ui/doc/data-table/data-table.md#custom-cells-render) |
| `width` | CSS pixels; without it the browser sizes the column |
| `align` | Where the values sit: `start`, `center`, `end`. Default: left for numbers and dates in every language (they read left to right), `center` for booleans, `start` otherwise. Titles are text and follow the page direction (`start`), also over numbers and dates; a boolean column's title stays centered. A set `align` is used for the title too |
| `sortable` | `true`: the user can sort by this column. Default `false` |
| `filter` | A filter box for this column: `true` uses the type's operator (`contains` for text and lookups, `equal` for the other types), or name a `KpFilterOperator`. Default `false`: no filter box |
| `merge` | Neighbouring rows that belong together show the value once, as one merged cell (an order number over its lines). `true` merges equal, non-empty values; a function `(previous, row) => boolean` decides, for example `(a, b) => a.orderId === b.orderId` so equal amounts of two orders don't merge. Default `false`. See [data-table](../../../ui/doc/data-table/data-table.md) |
| `hidden` | Starts hidden; the column chooser can show it |
| `locked` | The user cannot hide, move or resize it (like a code column) |
| `frozen` | Stays at the start edge while the rows scroll sideways (freeze panes). Frozen columns come first, after the selection and row-number columns, which are always frozen. Give a frozen column a `width` |
| `total`, `totalText` | A footer total: `'sum'`, `'average'`, `'count'`, `'min'`, `'max'` or a function of the rows (all filtered rows, not one page). `totalText` formats it, `{value}` being the formatted total |
| `rollup` | A tree table's parent rows show this total of the leaves under them instead of their own value (same choices as `total`). Sorting and filtering still use the row's own value |
| `editable` | Cells can be edited when the table is editable. Default `true` for columns with a `field` |
| `required` | In an editable table an empty cell gets the localized `required` message |
| `editor` | A `KpCellEditor` of the column's own, instead of the built-in editor for its `type`, so an editable cell can use any control (see Cell editors). Needs a `field` |

Filter operators (`KpFilterOperator`): `contains`, `startsWith`, `endsWith`, `equal`, `notEqual`, `greaterThan`, `greaterThanOrEqual`, `lessThan`, `lessThanOrEqual`. How they are applied is in [query](query.md).

### The definition: `KpTableDefinition<T, P>`
`T` is the row type and `P` the type of the `params` of the element.

| Member | Meaning |
|---|---|
| `columns` | The columns |
| `key(row)` | Identifies a row across reloads, to keep the selection. Default: the row object itself |
| `load(params, { signal })` | **Load mode**: all rows at once. The table filters, sorts, totals and pages them |
| `query(query)` | **Query (server) mode**: one page at a time; the server filters, sorts and totals. Takes `KpTableQuery`, returns a `KpTablePage` |
| neither | The app assigns the rows to the table |
| `rowNumber` | Show a row-number column first. Default `true` |
| `selection` | `'none'`, `'single'` (default) or `'multiple'` (adds a checkbox column) |
| `virtual`, `virtualThreshold` | Windowing: render only the rows on screen. Default: on when a page has more than `virtualThreshold` (200) rows, so with `pageSize: 0` or a large page; `true` forces it on, `false` off. Off while a row detail is open |
| `pageSize`, `pageSizes` | Rows per page (default 20; `0` shows all) and the choices of the page-size box (default `[10, 20, 50, 100]`; include `0` for "all") |
| `filters` | `false` hides the filter row. The row is shown only when at least one column has a `filter`. Default `true` |
| `reorder` | Adds a drag-handle column at the start: the user moves rows by dragging the handle or with Alt+Shift+Up / Down (Home / End). Client tables with no sort active only; a sorted or server (`query`) table shows disabled handles, a tree table none. The new order is the table's row order and is reported by `changes.order` / `changes.moved` and the cancelable `kp-row-reorder` event ([data-table](../../../ui/doc/data-table/data-table.md#row-reorder-reorder-true)). Default `false` |
| `editable` | Cells can be edited, rows added and removed. Default `false` |
| `newRow()` | A new row for `addRow()`. Default: an object with every column `field` set to `null` |
| `confirmRemove` | Ask before removing rows that came from the server or were changed. Default `true` |
| `shortcuts` | `KpTableShortcuts<T>`: a record from a key description (`Insert`, `Delete`, `Ctrl+E`, `Alt+Shift+N`) to a function that gets the table handle |
| `contextMenu` | The id of a `kp-menu` used as the rows' context menu ([menu](../../../ui/doc/menu/menu.md)) |
| `persist` | Keep the user's column order, widths and visibility in `localStorage` under this key |
| `exportName` | The sheet name and default file name of the Excel export |
| `detail(row, { signal })` | The content of a row's detail: a `Node`, text, nothing, or a promise of one. Adds an expand column ([data-table](../../../ui/doc/data-table/data-table.md)). The `signal` aborts when the detail closes, the row's data changes or the table goes away (`KpTableDetailContext`; the return type is `KpTableDetailContent`) |
| `hasDetail(row)` | Which rows have a detail (default: every row) |
| `detailMode` | `'multiple'` (default) or `'single'`: opening a detail closes the open one |
| `parent(row)` | Makes a tree table from flat rows: the key of the row's parent row (what `key` returns for it), or `null` / `undefined` for a top row. Needs `key` ([data-table](../../../ui/doc/data-table/data-table.md#tree-tables-parent-or-children)) |
| `children(row)` | Makes a tree table from nested rows: the row's child rows; `load` gives the top rows |
| `expandAll` | A tree table starts with every parent open. Default `false` |
| `treeColumn` | The id of the column with the tree's indent and button. Default: the first data column shown |

Methods use method syntax so that definitions of different row types fit one registry.

### Cell editors: `KpCellEditor<T>`
A column's `editor` gives its editable cell any control, such as a masked input, a lookup with server search, a date range or a tags input. The types are plain TypeScript, with no DOM structure and no framework; the library's `controlEditor(markup)` in `@ketpsi/ui` ([control-editor](../../../ui/doc/data-table/control-editor.md)) builds one from native markup with `kp-*` attributes.

| Type | Members |
|---|---|
| `KpCellEditor<T>` | `create(context): KpCellEditorInstance`, called each time the user starts editing the cell |
| `KpCellEditorContext<T>` | `row`, `column`, `value` (the cell's current value, `null` when it starts empty), `signal` (aborts when editing ends or the table goes away) |
| `KpCellEditorInstance` | `element` (goes into the cell and counts as the editor; popups of its controls count as inside the cell), `value()` (read when the user saves: Enter, Tab, or leaving the cell), optional `focus()` (default: the first control) and optional `attached()` (called once `element` is in the document: kp controls attach only there, so write the initial value then) |

Enter saves and moves on, Escape cancels and Tab saves, as for built-in editors. A custom editor's `value()` is always saved when editing ends (the table does not wait for an input event); an equal value changes nothing. `create` uses method syntax, like the rest of a definition.

```ts
{ field: 'card', title: 'Card', editor: controlEditor('<input kp-mask="9999 9999 9999 9999">') }
{ field: 'grade', title: 'Grade', editor: { create: ({ value }) => { const select = gradeSelect(value); return { element: select, value: () => Number(select.value) }; } } }
```

### Query types
- `KpTableQuery<P>`: `page` (from 1), `pageSize` (`0` means all), `sort: KpSort[]` (`{ column, direction }`), `filters: KpFilter[]` (`{ column, operator, text, value }`: the text as typed with Latin digits, and the value read for the column type), `params` (the element's `params`, for example the parent row of a detail table) and `signal` (aborted when a newer query starts or the table goes away).
- `KpTablePage<T>`: `rows`, `total` (all rows matching the filters, for the pager) and optional `totals` (column totals over all matching rows, by column id). Without `totals` the footer totals the rows of the current page.

### `KpTableHandle<T>`
What a shortcut or code can do with a table; `KpDataTable` implements it: `element`, `rows` (after filtering and sorting, all pages; in the order the user gave them in a `reorder` table), `selectedRows`, `currentRow`, `addRow(row?)`, `removeRows(rows?)` (resolves `false` when the user declined), `reload()`, `exportExcel(fileName?)` and `chooseColumns()`.

### Registry and helpers
- `defineTable(definition)`: returns the definition unchanged; it only infers the row and params types.
- `registerTable(name, definition)`: stores it under a name and notifies listeners. Registering a name again replaces it, and tables already showing that name switch to the new definition (see Pitfalls). `KetPsiUI.table(name, definition)` calls it ([ketpsi-ui](../plugins/ketpsi-ui.md)).
- `getTable(name)`, `onTableRegistered(name, listener, signal)`: a table element created before its definition is registered shows it as soon as it arrives.
- `KpAnyTable` is `KpTableDefinition<any, any>`, the type held by the registry.
- `columnId(column, index)`: `id`, else `field`, else `column-<index>`.
- `columnValue(column, row)`: `value(row)`, else the `field`, else `undefined`.

## Decisions and why
- **One definition object per entity.** The roadmap says the old app's grid needed `DataManagerHelper` plus 13 helper files; a definition replaces them ([roadmap](../../../../docs/roadmap.md)).
- **Load mode and query mode are two members, not a flag.** `load` fetches everything and the table does the work; `query` leaves filtering, sorting, totals and paging to the server. The type tells which one a table uses ([data-table](../../../ui/doc/data-table/data-table.md)).
- **A registry by name, like lookups.** Markup says `kp-data-table="cash"` and the app registers the definition anywhere, also later ([lookup](../lookups/lookup.md)).
- **Methods in the definition use method syntax.** The source says so: definitions of different row types then share one registry. `KpAnyTable` uses `any` for the same reason (rows are both read and written by a definition); the file has an eslint exception for it.
- **Cell editors are a factory in core and a markup helper in ui.** `KpCellEditor` only describes `{ element, value() }`, so core stays free of DOM structure and frameworks; `controlEditor` (which needs the library's behaviors) is in `@ketpsi/ui`.
- **`render` returns a `Node`, like `detail`.** Any framework can give one, and the `signal` tells it when to destroy what it made. Text is not parsed as HTML, so row data can't inject markup.
- **`reorder` is a definition option and the order is the row order.** The handle column is part of the grid, and the stored order is what `rows`, `changes.order` and the cancelable `kp-row-reorder` event report; sorted and server tables cannot own an order, so they refuse ([data-table](../../../ui/doc/data-table/data-table.md#row-reorder-reorder-true)).
- **Dates are ISO strings in rows.** A value never depends on the display calendar ([date](../../../ui/doc/date/date.md)).
- **`frozen` columns need a `width`.** The pinned columns are offset by the widths of those before them ([data-table](../../../ui/doc/data-table/data-table.md)).
- **Totals cover all filtered rows, not the page** (or all rows the server reports in `totals`).

## Pitfalls
- Registering a name again while a table shows it re-applies the definition there: `KpDataTable` subscribes with `onTableRegistered`, and its page, sort, filters and selection start over and the data loads again, unless a definition was assigned to the element directly ([data-table](../../../ui/doc/data-table/data-table.md)).
- A `query` page without `totals` shows totals of the visible page only.
- `KpFilter.value` depends on the column type: a number, a day number for dates, a boolean, or the text. Dates are day numbers, not ISO strings ([query](query.md)).

## Related
[query](query.md) · [xlsx](xlsx.md) · [control-editor](../../../ui/doc/data-table/control-editor.md) · [lookup](../lookups/lookup.md) · [ketpsi-ui](../plugins/ketpsi-ui.md) · [data-table](../../../ui/doc/data-table/data-table.md) · [index](../index.md)
