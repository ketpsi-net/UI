# tree.ts

## Purpose
The tree logic of a tree table: a `kp-data-table` whose definition has `parent` or `children` ([data-table](data-table.md#tree-tables-parent-or-children)). It turns the table's rows into a tree, orders siblings, keeps filter matches with their ancestors, remembers which parent rows are open, and computes rollups. The table itself draws the rows.

## Public API
| Member | What it does |
|---|---|
| `isTreeTable(definition)` | Whether a definition has `parent` or `children` |
| `new TableTree(definition)` | The tree state of one table definition |
| `keyOf(row)` | The row's key as text: `key(row)`, or an id per row object when there is no `key` |
| `load(rows)` | Builds the tree of all rows (nested ones read through `children`); returns every row in tree order |
| `nodeOf(row)`, `hasChildren(row)` | The row's node in that tree; whether it has rows under it |
| `isOpen(row)`, `setOpen(row, open)`, `setAllOpen(open)` | The open state of parent rows |
| `filtersChanged()` | Forgets the parents the user closed during the old filter |
| `view(ordered, matches)` | What to show: `rows` (every row passing the filters, with ancestors, in tree order), `visible` (children only under open parents) and `places` (each visible row's level, set size, position and open state) |
| `leaves(rows)` | The rows without children, for footer totals |
| `rollup(column, row)` | A parent row's rollup for a column, over its leaves at any depth; `undefined` for a leaf or a column without `rollup` |
| `changed()` | Rows were edited: rollups are computed again |

## How it works
- **Building:** `load` uses core's `buildLookupTree` ([lookup-tree](../../../core/doc/lookups/lookup-tree.md)) with `keyOf` as the value and the definition's `parent` / `children`. A row whose parent is missing is a top row; a cycle is cut.
- **Ordering:** the table passes every row in its sorted order, and `view` builds a second tree from them, with each row's parent taken from the full tree, so siblings keep the sorted order.
- **Filtering:** the table passes the keys of the rows that passed its filters as `matches` (`null` without filters); `lookupTreeRows` shows the matches with their ancestors.
- **Open state:** without filters, a parent is open when its state differs from the default (`expandAll`) by being in a set of toggled keys. While filtering, every ancestor of a match is open unless the user closed it during this filter; that set is cleared by `filtersChanged`.
- **Rollups** are cached per row and column until `load` or `changed`.

## Decisions and why
- **The tree helpers of the lookup are reused** (`buildLookupTree`, `lookupTreeRows`), so the tree select and the tree table read hierarchies the same way.
- **Rollups and footer totals use leaves only:** adding a parent's own value to its children's would count a group twice, the usual mistake with charts of accounts.

## Related
[data-table](data-table.md) · [lookup-tree](../../../core/doc/lookups/lookup-tree.md) · [table](../../../core/doc/tables/table.md)
