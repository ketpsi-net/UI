# layout.ts
[Source](../../src/data-table/layout.ts) · Package: @ketpsi-net/ui

## Purpose
`ColumnLayout<T>`: the user's column order, visibility and widths for a [data table](data-table.md), starting from the table definition and saved in `localStorage` when the definition has `persist`. Also `LayoutColumn<T>` (a column with its id, `visible` and `width`) and `MIN_COLUMN_WIDTH` (48). The class is internal to the package; `KpDataTable` and the [column chooser](column-chooser.md) use it.

## How it works
- The constructor takes the definition's columns and `persist`. The storage key is `kp-table:<persist>`; the saved JSON is `{ order, hidden, widths }`.
- **Order:** saved ids that no longer exist are ignored; a column missing from the saved order (a new column) is inserted after the column that precedes it in the definition (at the start when it is first).
- **Hidden:** the saved list when there is one (without ids that no longer exist and without `locked` columns), otherwise the columns with `hidden: true`.
- **Widths:** saved numbers for existing ids; a column's width is the saved one, else its definition `width`, else `undefined` (the browser sizes it).
- `all`: every column in the user's order with `visible` and `width`; `visible`: only the visible ones; `find(id)`: the definition column.
- `setVisible(id, visible)`: ignored for a `locked` column, and hiding is ignored when only one column is visible. Saves.
- `setWidth(id, width)`: ignored for a `locked` column; the width is rounded and at least 48. Saves.
- `move(id, before)`: puts a column just before `before` (or last). A `locked` column does not move, and other columns cannot be moved in front of the first movable column. Saves.
- `step(id, direction)`: moves a column one place towards the start (`-1`) or end (`1`) among the **visible** columns; it does not move past a locked column. Saves.
- `reset()`: back to the definition's order, hidden columns and widths, and removes the saved entry.
- Reading and writing the storage is wrapped: unreadable or invalid JSON gives the definition's layout, and a failing write (storage full or blocked) is ignored, so the layout still applies until the page reloads (code comment).

## Decisions and why
- **Ids that disappeared are ignored and new columns find a place.** The class comment: saved ids that no longer exist are ignored; new columns go where the definition puts them. A changed definition therefore does not break a saved layout.
- **Locked columns cannot be hidden, moved or resized**, and others cannot pass them. This is the `locked` meaning in the definition (like a code column) ([table](../../../core/doc/tables/table.md)).
- **At least one column stays visible.** A comment in `setVisible` says so.
- **Storage errors are swallowed.** A full or blocked storage must not break the table: the layout still applies until the page reloads (code comment on the failed write).

## Pitfalls
- A column that is `hidden: true` in the definition and also saved as visible is shown: once a layout is saved, the saved hidden list replaces the definition's.
- Two tables with the same `persist` key read and write the same saved entry.
- `reset()` clears the saved entry but the table must render again to show the result (the chooser does).

## Related
[data-table](data-table.md) · [column-chooser](column-chooser.md) · [table](../../../core/doc/tables/table.md) · [index](../index.md)
