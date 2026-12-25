# data-table.ts / data-table.css
[Source (ts)](../../src/data-table/data-table.ts) · [Source (css)](../../src/data-table/data-table.css) · Package: @ketpsi/ui

## Purpose
`<table kp-data-table="name">` (`KpDataTable`): a data grid built from a **table definition** ([table](../../../core/doc/tables/table.md)) registered under that name. It shows the rows with sorting, a filter row, paging, selection, row numbers, totals, pinned columns, a column chooser, column resize and reorder, saved layout, Excel export and, when the definition says so, editable cells with new and removed rows. It replaces the old app's grid helpers (one definition per entity, [roadmap](../../../../docs/roadmap.md)).

```ts
import { defineTable, KetPsiUI } from '@ketpsi/ui-core';

interface Cash { code: number; name: string; arzCode: number; amount: number | null; openedOn: string | null; active: boolean }

KetPsiUI.table('cash', defineTable<Cash>({
  key: row => row.code,
  load: (_params, { signal }) => fetch('/api/cash', { signal }).then(response => response.json()),
  columns: [
    { field: 'code', title: 'Code', type: 'number', width: 90, locked: true, frozen: true, editable: false, number: { grouping: false } },
    { field: 'name', title: 'Name', width: 200, required: true, frozen: true, sortable: true, filter: true },
    { field: 'arzCode', title: 'Currency', type: 'lookup', lookup: 'currency', width: 120, filter: true },
    { field: 'amount', title: 'Balance', type: 'number', width: 150, total: 'sum', number: { precision: 1 }, sortable: true },
    { field: 'openedOn', title: 'Opened', type: 'date', width: 130, sortable: true, filter: 'greaterThanOrEqual' },
    { field: 'active', title: 'Active', type: 'boolean', width: 80 },
  ],
  selection: 'multiple',
  editable: true,
  pageSize: 10,
  pageSizes: [10, 20, 50, 0],
  persist: 'cash',
  contextMenu: 'more-menu',
  exportName: 'Cash boxes',
}));
```
```html
<div kp-toolbar aria-label="Cash boxes">
  <button kp-button kp-table-command="add" kp-for="cash-grid">New row</button>
  <button kp-button kp-table-command="remove" kp-for="cash-grid">Remove</button>
  <button kp-button kp-for="cash-grid" needs-selection id="show-selected">Show selected</button>
  <button kp-button kp-table-command="columns" kp-for="cash-grid">Columns</button>
  <button kp-button kp-table-command="export" kp-for="cash-grid">Export to Excel</button>
</div>
<table kp-data-table="cash" id="cash-grid" aria-label="Cash boxes"></table>
```
```ts
const grid = document.querySelector<HTMLTableElement>('#cash-grid')!;
grid.addEventListener('kp-cell-change', event => {
  const { row, column, value, oldValue } = (event as CustomEvent<KpCellChange<Cash>>).detail;
});

const table = getBehavior(grid, KpDataTable) as KpDataTable<Cash>; // the handle: rows, selectedRows, changes, addRow() …
const changes = table.changes; // { added, changed, removed, moved, order } since loading
```

## How it works
`attribute = 'kp-data-table'`, `hosts = ['table']`, no `observedAttributes`; the attribute's own change re-applies the table registered under the new name. `KpDataTable<T>` implements `KpTableHandle<T>`. `connected()` defines `KpNumber`, `KpDate`, `KpLookup` and `KpPagination` when the app did not ([ensure-defined](../internal/ensure-defined.md)), builds the markup, subscribes to the registry (`onTableRegistered`), to the locale and to document clicks (for commands), and applies the definition: the one assigned with `table.definition = …`, else the one registered under the attribute's name. A table created before its definition is registered fills in when the definition arrives.

### The markup it builds
```
div[kp-data-table-frame]
  [kp-data-table-header]?   (the author's: title, actions, search panel)
  div[kp-data-table-scroll]
    table[kp-data-table][role=grid]
      caption?  colgroup  thead (header row, tr[kp-data-table-filters])  tbody  tfoot
  div[kp-data-table-footer]
    label[kp-data-table-page-size] (text + select)   span[kp-data-table-range][aria-live]   nav[kp-pagination]
    span[kp-data-table-status][role=status]   (read by screen readers only: where a moved row went)
```
The table's own content is replaced (a `<caption>` is kept). If the table already sits in a `[kp-data-table-frame]` (its parent, or the parent of its `[kp-data-table-scroll]`), those are used and only the footer is added (a scroll area made for it takes the table's place in the frame), and a `[kp-data-table-header]` among the frame's children becomes the table's header ([header](header.md)): a title that names the table, actions, and a search panel opened by a `[kp-data-table-header-toggle]` button; otherwise the behavior wraps the table itself and, on disconnect, puts the table back or removes the frame. Cells are `th`/`td` with ARIA grid roles, `aria-colindex`, `aria-rowindex`, `aria-colcount` and `aria-rowcount`, and `aria-busy` while loading.

### Where rows come from
- **Client, `load`** (load mode): `load(params, { signal })` returns all rows. The table filters, sorts, totals and pages them with the functions of [query](../../../core/doc/tables/query.md). A newer load aborts the previous; a failure shows the localized `loadFailed` text in the table and logs the error. `kp-table-load` follows a successful load.
- **Server, `query`** (query mode): each change of page, page size, sort or filter calls `query({ page, pageSize, sort, filters, params, signal })` and shows the returned `KpTablePage` (`rows`, `total` for the pager, optional `totals`). Typing in a filter box waits 300 ms before querying; Enter in a filter box queries at once. A newer query aborts the older one.
- **Neither:** assign the rows with `setRows(rows)`.
- `params` (get/set) is passed to `load`/`query`; setting it loads again. `reload()` loads again.
- Lookup columns show the lookup's `display` text: each lookup used by the definition is loaded once (and again if it is registered later) and the table renders when it arrives ([lookup](../lookup/lookup.md)).

### Sorting, filtering, paging
- **Merged rows:** a column with `merge` shows one cell for neighbouring rows that belong together: the first row shows the value, the cells under it keep it (each row still reads it to assistive technology, and a focused cell shows it) but don't show it, and the lines between them go (`data-merge-next` on a cell that continues below, `data-merged` on one that continues the cell above). The cells stay one per row, so keys, selection, pinned columns and row reorder work as usual. Only rows next to each other on the shown page merge, so merging follows the sort and filters and a merge cut by a page starts again on the next one. An open detail splits a merge. Tree tables and windowed pages don't merge. Editing a merged cell gives the new value to every row of it (one `kp-cell-change` per row that changed).
- **Sort:** click a header (or Enter or Space on it) to cycle ascending, descending, none; **Shift** adds the column to the existing sort (multi-sort). With more than one sort each header shows its order number. Sorting resets to page 1. Only `sortable: true` columns sort; the others have no `aria-sort` and ignore clicks and keys. `sortBy` from code is not limited.
- **Filter row:** one box per column that has a `filter` (`true` or an operator). With no such column, or with `filters: false`, there is no filter row. A boolean column gets an All/Yes/No select; the others a search input whose operator is the column's `filter` (see the defaults in [table](../../../core/doc/tables/table.md)). Typed text is read by column type; text that cannot be read is ignored. Escape clears a filled box. In client mode filtering happens on every input.
- **Footer:** a page-size select (the definition's `pageSizes`, plus the current size, `0` shown as "All"), a range text (`rowRange`: "from–to of total") and a `kp-pagination` that is hidden for one page or "all" ([navigation](../navigation/navigation.md)). PageUp and PageDown change the page from the grid. Row numbers continue across pages.
- **Windowing (many rows):** when a page has more than 200 rows (`pageSize: 0`, or a large page), only the rows on screen are rendered ([virtual-window](../../../core/doc/dom/virtual-window.md)). In the definition, next to `pageSize`: `virtual: true` forces it, `virtual: false` stops it, `virtualThreshold: n` changes the 200. The scroller gets `data-virtual` and a height (`--kp-data-table-height`, default 32rem), the rows are between two spacer rows, and `aria-rowcount` / `aria-rowindex` keep the real numbers. Data, selection (by key) and sorting stay in the table's own arrays, so Ctrl+A, selection, `rows` and export cover every row. Keyboard: Ctrl+Home / Ctrl+End, arrows and PageUp / PageDown (a screenful, inside the windowed page) scroll the target row in, then focus it; the current row stays rendered, so there is always a Tab stop and an open editor survives scrolling. **Row details:** an open detail makes row heights differ, so windowing is switched off while any detail is open and back on when the last one closes (all rows are rendered meanwhile). `windowed` reads the state.
- `goToPage`, `setPageSize`, `sortBy(column, direction | null, add?)` and `setFilter(column, text)` do the same from code; `page`, `pageSize`, `sort` and `filters` read the state.

### Selection
`selection` is `'single'` (default), `'multiple'` (adds a checkbox column with a select-all box) or `'none'`.
- Click selects that row alone; with `multiple`, Ctrl/Cmd+click or a click on the row's checkbox toggles, Shift+click selects a range on the page, Ctrl/Cmd+A selects every filtered row, and the header checkbox selects or clears all (it shows the mixed state). Space toggles the current row; in single mode Space on the selected row clears it.
- Selection is kept by `key(row)` (the row object when there is no `key`), so it survives reloads.
- A right click on an unselected row selects it first (in a multiple table it is added to the selection).
- `selectedRows`, `select(rows)`, `clearSelection()`; the event `kp-selection-change` has `detail: { rows }`.
- Elements with `kp-for="<table id>"` and `needs-selection` are enabled only while rows are selected (see Commands).

### Columns
- **Row numbers:** a first column with `rowNumber` (default on).
- **Digits:** row numbers, cells (also digits inside text data, such as `Branch 1` or a lookup's `1 - Rial`), totals and the footer show the digits of the table's place: the `digits` attribute on the table or an ancestor, else the locale's (`digitsFor`). The data and the Excel export keep the values as they are. A column's own `digits` wins over the table's, and `dir: 'ltr'` keeps its values left to right: `{ field: 'ip', title: 'IP', digits: 'latn', dir: 'ltr' }`.
- **Totals:** if any column has `total`, a `<tfoot>` row shows them: the label `total` in the first selection/row-number cell (else the first cell), then each column's total formatted by its `number` format or display text, through `totalText`. Totals are over all filtered rows (client) or the server's `totals` by column id, else the rows of the page (query mode).
- **Pinned columns:** the selection and row-number columns are always pinned, then the `frozen` data columns, which are moved to follow them. Pinned cells (header, filter row, rows, totals) are `position: sticky` at the start edge, offset by the measured widths of the pinned columns before them. The last pinned cell has `data-frozen-edge`. The header and filter row are sticky at the top and the totals row at the bottom when the table scrolls inside its frame.
- **Column chooser:** `chooseColumns()` or the `columns` command opens a popup of checkboxes ([column-chooser](column-chooser.md)). Hidden columns are left out of the grid and the export; at least one column stays visible.
- **Fitting the container:** when every data column has a `width` (from the definition, resizing or a saved layout), the table fills its frame. The data columns share the room in proportion to their widths, each at least 48 px; the table scrolls only below that. A ResizeObserver refits the columns and the pinned offsets when the frame changes size. The stored widths stay unchanged; they act as proportions. `column-fit="none"` on the table keeps the exact pixel widths, so a narrow table leaves the rest of the frame empty.
- **Resize:** drag the edge of a header, or focus a header and press **Alt+Shift+Arrow** (16 px per press). Minimum 48 px. From the first resize every column gets a width and the table switches to a fixed layout.
- **Reorder:** drag a header onto another (the start half puts it before, the end half after; RTL-aware), or **Ctrl+Shift+Arrow** on a focused header moves it one place among the visible columns. `locked` columns cannot be moved, resized or hidden, and others cannot be moved in front of them.
- **Persistence:** with `persist: 'key'` the order, widths and hidden columns are saved in `localStorage` under `kp-table:key` ([layout](layout.md)).

### Custom cells (`render`)
A column with `render(value, row, { signal, text })` decides what its cells hold: an element, a fragment of several, or text. Use it for row buttons, badges, links and images.

```ts
{ field: 'active', title: 'Status', type: 'boolean', filter: true, render: value => badge(value ? 'Active' : 'Inactive') },
{ id: 'actions', title: 'Actions', width: 160, render: (_value, user) => {
    const edit = document.createElement('button');
    edit.setAttribute('kp-button', '');
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => editUser(user));
    return edit;
  } },
```

- **Only the look changes.** Sorting, filtering, totals and the Excel export use the column's `field`, `value` and `format` as before. A column with only `render`, such as buttons, is left out of the export. Give a drawn column without a `field` a `value` to make it filter, sort and export.
- **Text is text.** A string is shown as it is, never read as HTML.
- **Controls keep their own clicks and keys.** A click, double click, Enter or Space on a button, link, input or label in the cell doesn't select, activate or edit the row. A click beside it does what a click on any cell does.
- **Keyboard:** the grid stays one Tab stop. Enter or F2 on the cell goes to its first control; the left and right arrows move between buttons and links and on to the next cell; Escape goes back to the cell. In an editable table, Enter on a cell with a `field` edits it instead, so give row buttons a column without a `field` (or `editable: false`).
- **Drawn again:** a cell is built again whenever its row is drawn (sorting, paging, an edit, `refreshRow`). The `signal` of the old one aborts, and the focus stays on the same control.
- **Errors:** when `render` throws, the error is logged and the cell shows its plain text.

**Angular** (an `<ng-template #actions let-user>`; `app` is the injected `ApplicationRef`):

```ts
render: (_value, user, { signal }) => {
  const view = this.actions().createEmbeddedView({ $implicit: user });
  this.app.attachView(view);
  view.detectChanges();
  signal.addEventListener('abort', () => view.destroy());
  const nodes = document.createDocumentFragment();
  nodes.append(...view.rootNodes);
  return nodes;
}
```

**React:**

```tsx
render: (_value, user, { signal }) => {
  const host = document.createElement('span');
  const root = createRoot(host);
  root.render(<UserActions user={user} />);
  signal.addEventListener('abort', () => queueMicrotask(() => root.unmount()));
  return host;
}
```

**Vue** (`render` here is Vue's own, imported as `renderVNode`):

```ts
render: (_value, user, { signal }) => {
  const host = document.createElement('span');
  renderVNode(h(UserActions, { user }), host);
  signal.addEventListener('abort', () => renderVNode(null, host));
  return host;
}
```

A React or Vue cell is a root of its own, so it doesn't get the context or plugins of the app around the table.

### Keyboard (ARIA grid)
One Tab stop: the current cell (or its filter/select box) has `tabindex="0"`. Arrows move between cells (left and right swap in RTL), Home/End go to the first/last column (with Ctrl: first/last row), Ctrl+A selects all in a multiple table, Enter or double click on a row fires `kp-row-activate` (see Pitfalls), Escape clears a filter box. In the filter row, text keys and left/right/Home/End edit the box, only up/down leave it.

| Keys | On | Does |
|---|---|---|
| Arrows, Home, End, Ctrl+Home, Ctrl+End, PageUp, PageDown | any cell | Move between cells (a windowed page: a screenful) |
| Space, Enter, F2, typing | a body cell | Select, activate or edit (see Editing) |
| Enter, F2 | a cell with `render`, not edited | Go to its first control |
| Left / Right, Escape | a button or link in such a cell | Next control or cell / back to the cell |
| Ctrl+A | a body cell | Select all rows of a multiple table |
| Alt+Down / Alt+Up | a body cell | Open / close the row's detail, or a tree row |
| Ctrl+Shift+Arrow | a header | Move the column |
| Alt+Shift+Arrow | a header | Resize the column |
| **Alt+Shift+Down / Alt+Shift+Up** | a body cell, in a `reorder` table | Move the current row one place down / up |
| **Alt+Shift+End / Alt+Shift+Home** | a body cell, in a `reorder` table | Move the current row to the last / first place |
| Enter, Escape, Tab | a cell being edited | Save and move on / cancel / save and leave (see Editing) |

### Row reorder (`reorder: true`)
For a workflow grid that adds, removes **and reorders** rows. The definition's `reorder: true` adds a drag-handle column at the very start (before the expand, selection and row-number columns; pinned like them, 36 px). It is not a data column: it has no title, filter or total, and the header cell is named "Move row".

- **Drag:** drag a row by its handle (`span[kp-data-table-handle]`, `draggable`). While dragging, the row dims (`data-dragging`) and the row under the pointer shows a **drop line** before it (`data-drop-before`, upper half) or after it (`data-drop-after`, lower half). Drop moves the row there; dropping on the row itself does nothing. Native HTML drag and drop, as the column drag in the header and the [order list](../order-list/order-list.md).
- **Keyboard:** **Alt+Shift+Down / Up** on any body cell of the row moves it one place; **Alt+Shift+End / Home** moves it to the last / first place. Alt+Up / Alt+Down alone stay with row details and tree rows, Ctrl+Shift+Arrow and Alt+Shift+Arrow with the header, so there is no clash. In a `reorder` table the keys are always taken, also when moving is refused (they do not open details then). Focus stays on the same cell of the moved row; a windowed table scrolls it into view.
- **When it works:** client tables (`load` or assigned `rows`) with **no sort active**. A sorted table, a server-paged (`query`) table and a tree table cannot be reordered: sorted and server tables keep the handles but disable them (`aria-disabled="true"`, `title` says why: "Rows cannot be reordered while the table is sorted or paged by the server", no `draggable`), a tree table has no handle column at all. Clearing the sort brings the handles back and the rows go back to the order the user gave them: sorting never changes the stored order. `canReorder` tells which case applies.
- **Filters:** with a filter active the user moves a row **among the visible rows** (indexes in `kp-row-reorder` and `moveRow` are among them), and the table keeps the full order consistent: the moved row is put next to the visible row now at its new place (before it, or after the last visible row), and hidden rows stay next to the visible row they followed. Clear the filter and the order is the one the user sees plus the hidden rows in their places.
- **Paging:** a row moved by keys past the edge of the page takes the page with it (focus follows). Drags stay on the rendered page.
- **The new order is the table's row order:** `rows` and `pageRows` follow it, `changes.order` lists all rows in order and `changes.moved` is `true` while that order differs from the loaded one (moving a row back clears it; added rows count in the order they were added; removed rows are left out). `acceptChanges()` makes the current order the loaded one. Moving a row does not mark it `changed`: its fields did not change. New rows are no longer forced to the end of a reorderable table: they stay where the user put them.
- **Events:** `kp-row-reorder` (`detail: { row, from, to }`, `KpRowReorderDetail<T>`) fires first, before the rows change, and is **cancelable**: `preventDefault()` leaves the order alone (a framework that owns the array can reorder it itself). `to` is the index among `rows` after the move. Then `kp-rows-change` fires with `{ added: [], removed: [], moved: [row] }`.
- **Screen readers:** a live region in the footer announces the new place with the locale's `movedTo` text (the same as the order list), e.g. "Cash 2: 3 of 5", the row being named by the text of its first shown data column. The handle is `role="button"` with `aria-label` "Move row".
- **Code:** `moveRow(row, to)` does the same as the user (`to` is an index among `rows`) and returns whether it moved; it also fires the event.

### Row details (`detail`)
A definition with `detail(row, { signal })` gets an expand column first, before the selection and row-number columns. It replaces PrimeNG's `pRowToggler` and `rowexpansion` template.

```ts
defineTable<Provider>({
  columns,
  load,
  hasDetail: provider => provider.blockPaths.length > 0,
  detail: provider => KpDataTable.create(defineTable({ columns: pathColumns, load: () => provider.blockPaths, filters: false, pageSize: 0 })),
});
```

- **The button:** each row with a detail (`hasDetail`, default all) gets a `button[kp-data-table-expand]` with `aria-expanded` and the localized `showDetails` / `hideDetails` name. The header cell is named `details`. A click opens or closes the detail without selecting the row.
- **The detail row:** `tr[kp-data-table-detail]` sits right under its row, with one `td` across the table holding `div[kp-data-table-detail-content]` and what `detail` returned: an element, text or nothing. A promise shows the `loading` text (`aria-busy`) until it settles; a failure shows `loadFailed` (`data-error`) and logs the error.
- **What stays open:** the open rows are kept by `key`, so they stay open across sorting, filtering, paging and reloading. The content is kept and moved, not built again, while the row object stays the same. It is built again (and the old `signal` aborts) when the row's data is a new object, after the row was off the page, or when it reopens. A new definition closes everything.
- **`detailMode: 'single'`:** opening one closes the others.
- **Keyboard:** Enter or Space on the expand cell opens and closes; **Alt+Down** / **Alt+Up** open and close the current row's detail from any of its cells. Up and Down also stop on the detail cell, which is part of the grid. There, other keys do nothing for the row (no selecting, editing or activating); Tab goes into the content.
- **The content is its own:** clicks, keys, focus and tab stops inside a detail are left to it, so a nested `kp-data-table`, inputs or buttons work as on their own. The outer table never touches them.
- **API:** `expandRow(row)`, `collapseRow(row)`, `collapseAll()`, `isExpanded(row)`, and `expandedRows` (open rows among the loaded ones). A row on another page opens when it is shown.
- **`KpDataTable.create(definition)`:** a `<table kp-data-table>` that shows `definition` once it is in the page. Use it to return a nested table from `detail`; its `load` can close over the row.

### Tree tables (`parent` or `children`)
A definition with `parent(row)` (flat rows with a parent key, the usual API shape) or `children(row)` (nested rows) makes a tree table: rows nest under their parent rows, like PrimeNG's `p-treeTable`. The table gets `role="treegrid"`.

```ts
defineTable<Account>({
  columns: [
    { field: 'name', title: 'Account' },
    { field: 'balance', title: 'Balance', type: 'number', total: 'sum', rollup: 'sum' },
  ],
  key: account => account.code,
  parent: account => account.parentCode,
  load: () => api.accounts(),
});
```

- **The tree column:** the first data column shown, or `treeColumn`, holds `td[kp-data-table-tree-cell]`: indented by the row's level (`--_tree-level`), with a `button[kp-data-table-tree-toggle]` (`aria-expanded`, the localized `expand` / `collapse` name) before the text on a parent row, or a gap of its size on a leaf. Each row has `aria-level`, `aria-setsize`, `aria-posinset`, and a parent row `aria-expanded` and `data-parent` (its cells are bold).
- **What shows:** the top rows only, or every row with `expandAll: true`. A click on the button opens or closes a parent without selecting it. A row whose parent is missing is a top row. Open rows are kept by key, so they stay open across reloads.
- **Sorting** orders siblings among themselves; children stay under their parent.
- **Filtering** keeps the matching rows with their ancestors, which open; a parent the user closes while filtering stays closed until the filter changes. Rows that don't match and aren't ancestors of a match are left out.
- **Rollups:** a column's `rollup` (`'sum'`, `'average'`, `'count'`, `'min'`, `'max'` or a function) shows on a parent row instead of its own value: the total of the leaves under it, at any depth. A rolled-up cell has `data-rollup` and can't be edited; editing a leaf updates its ancestors' rollups. Rollups cover all the parent's leaves, whatever the filter.
- **Footer totals** cover the leaves only, so a group is not counted twice.
- **Paging** counts the visible rows: opening a parent pushes later rows to the next page. With a deep tree, `pageSize: 0` reads better.
- **Keyboard:** on the tree column, the forward arrow opens a closed parent and the backward arrow closes an open one, or moves to the parent row; elsewhere the arrows move between cells. **Alt+Down** / **Alt+Up** open and close from any cell when the table has no row details (which use those keys).
- **API:** `openRow(row)`, `closeRow(row)`, `isRowOpen(row)`, `openAllRows()`, `closeAllRows()`; the `kp-row-toggle` event (`detail: { row, open }`). `rows` lists every row that passes the filters in tree order; `pageRows` the rows drawn.
- **With `query`:** the server's page is shown as a tree as it is; the table does not sort, filter or page it again.

### Editing (`editable: true`)
A cell is editable when its column has a `field` and `editable` is not `false`. Other cells have `aria-readonly="true"`.
- **Start:** Enter, F2 or a double click on the cell, or typing a character (the editor starts empty and receives the character; not for boolean and lookup columns). Boolean cells hold a checkbox that a click, Enter or Space toggles directly.
- **Editors** ([cells](cells.md)): text input, `kp-number` (with the column's grouping and precision), `kp-date`, `kp-lookup` select; `required` columns get `required`. A column can bring its own editor (next point).
- **Custom editors (`editor`):** a column's `editor: KpCellEditor` replaces the built-in editor, so a cell can use any control: `{ create({ row, column, value, signal }) → { element, value(), focus?(), attached?() }`. The table puts `element` in the cell (marking it `kp-data-table-editor`), calls `attached()` once it is in the document (kp controls attach only there; write the initial value then), then `focus()` (default: the first control, a lookup's button first). `value()` is read when editing ends with Enter, Tab or leaving the cell; a custom editor always saves what `value()` says (it owns its value, so it needs no input or change event; an unchanged value does nothing). `signal` aborts when editing ends. Enter, Escape and Tab work as for built-in editors; popups of the control (lookup list, calendar, in the cell or in a `[popover]` elsewhere) count as inside the cell, also for the focus leaving the popup. Typing on the cell does not start a custom editor (Enter, F2 do), and a boolean column with an editor opens it instead of toggling. `controlEditor` builds one from markup (below).

```ts
import { controlEditor } from '@ketpsi/ui';

columns: [
  { field: 'card', title: 'Card', editor: controlEditor('<input kp-mask="9999 9999 9999 9999">') },
  { field: 'bank', title: 'Bank', type: 'lookup', lookup: 'banks', editor: controlEditor('<select kp-lookup="banks" server-search></select>') },
  { field: 'tags', title: 'Tags', editor: controlEditor('<select kp-tags multiple></select>') },
  // by hand: any element and its own value
  { field: 'rating', title: 'Rating', editor: { create: ({ value }) => { /* … */ return { element, value: () => chosen }; } } },
]
```
  `controlEditor(markup, options?)` ([control-editor](control-editor.md); `markup` is a string or a function that makes an element, options are `{ control?, label? }`) writes the cell value through the control's component (so a lookup shows its item, a number its grouping; a date column's day number becomes an ISO string), reads it back with core's `getControlValue` (a lookup's value, a mask's typed text, a tags array; text is trimmed and empty text is `null`), names the control after the column title unless the markup names it, and applies `required`. Its `value()` returns the cell's own value while the control still holds what it was given (an untouched editor, or a lookup whose items never loaded, changes nothing).
- **Enter** saves and moves to the next editable cell in the row, then the next row; after the last cell of the last row it adds a new row and edits it. **Escape** cancels. **Tab** saves and lets the browser move on. Leaving the cell with the pointer saves too (the editor's own popup, a calendar or lookup list, counts as inside). An editor the user did not touch saves nothing.
- **Lookup cells:** a lookup button opens its list on Enter. Once a value was picked in the cell, Enter saves and moves on instead (a capturing handler runs before the button sees the key); while the list is open Enter belongs to the list.
- **Values:** a saved value changes the row object in place, marks an unchanged row `changed`, and fires `kp-cell-change` with `detail: { row, column, value, oldValue }`. Changing to an equal value (or empty to empty) does nothing.
- **Rows:** `addRow(row?)` appends a row (from `row`, `newRow()`, or an object with every field `null`), marks it `new`, goes to the last page (client mode), fires `kp-rows-change` with `{ added, removed }` and starts editing its first editable cell. `removeRows(rows?)` removes the given rows, else the selected ones, else the current row; unless `confirmRemove: false` it asks with `messageBox.confirm` (default button "No") when any row is not new or was touched, and resolves `false` when the user declines. Removed existing rows are remembered. New rows are kept at the end, unfiltered (in a `reorder` table without a sort they stay where the user moved them).
- **Untouched new rows are dropped:** when focus leaves the table, new rows the user never changed are removed without asking and without an event.
- **Status:** rows have `data-status="new" | "changed"` (a colored mark at the row's start edge). `statusOf(row)`, `changes` (`{ added, changed, removed, moved, order }`: see Row reorder), and `acceptChanges()` (mark all unchanged, forget removed rows, e.g. after saving) work on the loaded rows. Loading again (or a new query) forgets the status.
- **Validation:** an empty `required` cell has `aria-invalid="true"`. `validate()` saves the open editor, re-renders, focuses the first invalid cell and returns `false`, or returns `true`. `refreshRow(row)` re-renders a row after code changed it; `editCell(row, columnId)` starts editing a cell of a row on the current page.

### Commands, shortcuts, context menu
- **Commands:** any element with `kp-table-command="export|columns|add|remove|reload"` and `kp-for="<table id>"` (the table needs an `id`). One click listener on `document` serves buttons anywhere, also ones added later; a disabled button does nothing. `needs-selection` disables the element (`disabled`, or `aria-disabled` on non-buttons) until rows are selected. `remove` is also disabled when there is no selection and no current row, and `add`/`remove` buttons are disabled while the table has no definition or it is not editable. The table enables the ones it disabled once an editable definition arrives (also one registered after the components started); a button the app disabled itself stays disabled.
- **Shortcuts:** in an editable table `Insert` adds a row and `Ctrl+Delete` removes the **current** row (with the usual confirmation). The definition's `shortcuts` (`{ 'Ctrl+E': table => table.exportExcel() }`) are added to them and win for the same key. Descriptions use `Ctrl`, `Alt`, `Shift` and a key (`Delete`, `F2`, `Space`; `Del`, `Ins` also work); the modifiers must match exactly and Ctrl also matches Cmd. `matchesShortcut(keys, event)` is exported. Shortcuts run before arrow navigation and not while a cell is being edited.
- **Context menu:** with `contextMenu: 'menu-id'` each row gets `kp-context-menu="menu-id"` ([menu](../menu/menu.md)); a right click focuses the cell and selects the row first.

### Excel export
`exportExcel(fileName?)` (also the `export` command): the visible columns in their order, a header row with the titles and widths, one row per filtered row, and a bold totals row when there are totals. Numbers and booleans stay typed, everything else is the text the cell shows (dates in the locale's calendar, lookups by display text). The sheet name is `exportName`, else the table's `aria-label`, `id` or `table`; the file is `<sheet name>.xlsx` unless a name is given. The sheet is right-to-left when the table is ([xlsx](../../../core/doc/tables/xlsx.md)). Columns with `merge` become merged cells over all the exported rows (not only the shown page); tree tables export no merges. A column with only `render` is left out.

### Events
All bubble from the `<table>`.

| Event | `detail` | When |
|---|---|---|
| `kp-selection-change` | `{ rows }` | The selection changed |
| `kp-row-activate` | `{ row }` | Enter on a row (a cell not being edited), or double click while the table is not editable |
| `kp-cell-change` | `{ row, column, value, oldValue }` (`KpCellChange<T>`) | An edit was saved |
| `kp-rows-change` | `{ added, removed }`, and `moved: [row]` after a reorder | `addRow`, `removeRows` or a row move |
| `kp-row-reorder` | `{ row, from, to }` (`KpRowReorderDetail<T>`), **cancelable** | Before a row is moved (drag, keys or `moveRow`); `from` and `to` index the table's `rows` |
| `kp-table-load` | `{ rows }`, or `{ rows, total }` for a query | A load or query finished |
| `kp-row-expand` / `kp-row-collapse` | `{ row }` | A row's detail opened or closed (by the user or code) |

### Locale
On a locale change the whole table renders again, so texts, digits and calendars follow ([locale](../../../core/doc/locale/locale.md)). Texts used: `rowNumber`, `selectRow`, `selectAllRows`, `details`, `showDetails`, `hideDetails`, `loading`, `filterColumn`, `noRows`, `rowsPerPage`, `rowRange`, `columns`, `resetColumns`, `exportExcel`, `removeRowsConfirm`, `total`, `resizeColumn`, `moveRow`, `moveRowDisabled`, `movedTo` (shared with the order list), plus `all`, `yes`, `no`, `loadFailed`.

### CSS (`data-table.css`)
- Layers and tokens as everywhere: `@layer kp.components`, selectors in `:where()`, logical properties, `--kp-*` tokens only.
- `[kp-data-table-frame]` is a flex column with a border and surface background and `contain: inline-size`, so a wide table scrolls inside the frame instead of widening the grid or flex cell it sits in.
- **`--kp-data-table-height`**: the maximum height of the scroll area (`max-block-size`, default `none`). Set it on the frame (or any ancestor) and the rows scroll under a sticky header, filter row and totals. Setting `block-size` on the frame works too.
- **`--kp-data-table-cell-padding`**: the space above and below every cell (default `--kp-space-1`), so the row height. Set it on the table, the frame or any ancestor, e.g. `0.75rem` for roomy rows. For tighter controls everywhere use `data-kp-density="compact"` instead.
- **Row reorder:** the handle column is 36 px; the handle is a grip (the order list's) that dims when `aria-disabled`; a dragged row is half transparent and the drop line is a 2 px `--kp-color-primary` inset shadow on the cells of the row above or below the pointer; `[kp-data-table-status]` is visually hidden.
- **Row details:** the expand column is 40 px; its button shows a chevron toward the row's end edge (mirrored in RTL) that turns down while open. The detail row has a light `--kp-color-on-surface` tint over the surface, isn't tinted by hover or selection, and its cell wraps text and lets its content overflow.
- `table[data-fixed-layout]` (every data column has a width) uses `table-layout: fixed`; the widths are fitted to the frame (see Columns) unless `column-fit="none"`.
- The filter-row selects and the page-size select draw the same chevron as [field](../field/field.md) selects and the [lookup](../lookup/lookup.md) button (`appearance: none`, two gradient strokes at the end, `--kp-space-2` from the edge, mirrored in RTL), with room for it in their end padding.
- Row hover tint, selected rows in `--kp-color-primary-container` with its text color, a colored inset bar for new (success) and changed (warning) rows (mirrored in RTL), a danger underline for `aria-invalid` cells, the sort arrow after the header title, an opaque background for pinned cells so scrolled cells do not show through, a dimmed, non-interactive scroll area while `data-loading`, the footer layout (the pager at the end), and the column chooser popup (fixed position, `z-index: 1000`).

## Decisions and why
- **The behavior owns the table's content and wraps it in a frame.** The frame holds the scroll area and the footer, and a wide table scrolls inside it instead of widening the grid or flex cell it sits in (CSS comment on `contain: inline-size`).
- **ARIA grid with one Tab stop and arrow-key navigation.** Stated in the class comment. Rows are rebuilt on each render, so the behavior keeps the current cell in its own state and moves the `tabindex` to it.
- **One definition, client or server mode by the member you give (`load` or `query`).** The server mode leaves filter, sort, totals and paging to the server; see [table](../../../core/doc/tables/table.md).
- **Totals can come from the server.** `KpTablePage.totals` are "column totals over all matching rows" and win when present; without them the footer totals only the page's rows ([table](../../../core/doc/tables/table.md)).
- **Pinned columns are sticky cells with computed offsets, not a second table.** The source comment gives the mechanism (offset by the widths of the pinned columns before it); the frozen columns need a `width` for that.
- **Selection and row-number columns are always pinned.** Stated in the `KpColumn.frozen` comment.
- **Details are rows of the grid, their content is not.** The detail cell is a stop for Up and Down, so the keyboard reaches it in reading order; inside it the content keeps its own keys and tab stops, so a nested table works as on its own.
- **The expand column comes first,** where PrimeNG's toggler usually sits, and is pinned with the other own columns.
- **`KpDataTable.create` instead of a registered name for nested tables.** Each detail needs its own rows; a definition given to the element can close over the row, without registering a name per row.
- **Enter commits and moves on; after the last row it adds a row.** The class comment describes it. The handled key is stopped from propagating so it is "not also a kp-form's Enter navigation" (code comment).
- **Lookup cells: after picking a value Enter saves and moves on.** The lookup button opens its list on Enter; the table's capturing handler runs first, before the button sees the key (code comment).
- **An untouched editor saves nothing.** The code comment: its value may still be loading. A custom editor always reports its `value()` instead (it may not fire events); `controlEditor` keeps the cell's value while the control still holds what it was given.
- **The order is the source order, so a reorderable table's `rows` is the stored order.** Sorting is a view on top of it and the handles are off then: reordering a sorted view would have no clear meaning and could not be saved as one list. A server-paged table has only one page, so it cannot own an order either.
- **Alt+Shift+Arrow for moving rows.** Alt+Up/Down is taken by details and tree rows, Ctrl+Shift+Arrow by moving columns; Alt+Shift+Arrow on a header resizes, but a body row has no resize, so the same chord moves rows there.
- **`kp-row-reorder` is cancelable and fires before the change,** like the order list's `kp-reorder`, so a framework that renders rows from its own array can cancel it and reorder that array.
- **The drag handle is the only drag source of a row.** Row cells hold text, inputs and nested tables that must stay selectable, and the header's `draggable` stays separate (the two use different data types).
- **Controls in a custom cell are out of the tab order.** A grid has one Tab stop; twenty rows of buttons would otherwise be forty stops. Enter goes in, as the ARIA grid pattern suggests. Controls a framework adds later are caught by a `MutationObserver` on the cell.
- **A custom editor is an object with a factory, not a component class.** `KpCellEditor` lives in core, which has no DOM structure or framework; any element works. The element is put in the document before `attached()` because kp controls attach only there.
- **Untouched new rows are dropped on leaving the table, without asking.** The comment says "like the old grids did".
- **Boolean cells use a checkbox that is not disabled when editable.** The checkbox makes the state readable by assistive technology; a disabled one would look unavailable although the cell toggles it (code comments).
- **Editors are put in the document before the kp control attaches.** kp controls attach only to elements in the document ([cells](cells.md)).
- **Fixed layout starts with the first resize.** The code comment: from the first resize on every column has a width, so the table uses a fixed layout that follows them; the other columns are given their measured widths at that moment.
- **New rows stay at the end and are not filtered or sorted.** Stated in the code ("New rows stay at the end, unfiltered"); the reason is not given.
- **Filter typing is debounced (300 ms) only in query mode.** The constant has no stated reason; client filtering is immediate.
- **Dates are written to Excel as text in the locale's calendar, numbers as numbers** ([cells](cells.md)).
- **Commands are found by `kp-for` and the table's `id`, with one listener on `document`.** The buttons live outside the table (a toolbar), also ones added later. The code gives no further reason.

## Pitfalls
- **Double click fires `kp-row-activate` only when the table is not editable**, and Enter only on a cell that is not editable. On an editable cell, Enter and double click start editing instead.
- **`exportExcel` in query mode exports only the current page** (`rows` is the server's page). For a full server export, fetch every row yourself and build the file with `createXlsx` ([xlsx](../../../core/doc/tables/xlsx.md)).
- **A sorted, server or tree table cannot be reordered** (see Row reorder). Sorting by a column and clearing it again returns to the user's order, not to the loaded one.
- **A custom editor's popup must be marked `[popover]` (or sit in the cell)** for the table to count it as part of editing, as the lookup list and calendar do. A control that opens a plain `div` in the body ends editing when focus moves there.
- **In query mode, changes are lost when the page changes.** Every query replaces the rows and resets the status, so unsaved edits and new rows of the old page are gone. Save before paging. Selected keys are kept, but `selectedRows` only lists rows of the current page.
- **Client `selectedRows` ignore the filter:** they come from all loaded rows.
- `removeRows` with no argument removes the selected rows, else the current row; the `Ctrl+Delete` shortcut always removes only the current row.
- Giving a definition to the element (`table.definition = …`) wins over the registry; later `registerTable` calls for the name do not apply to it. A registered name applied again resets page, sort, filters and selection and reloads.
- The table needs an `id` for `kp-for` commands to find it.
- A `frozen` column without a `width` is offset by its measured header width at render time, which can be wrong before the layout settles.
- The unreadable filter text (letters in a number column) is silently ignored.
- **A detail's rows need a `key`.** Without one, rows are their own key; a reload gives new objects, so open details close. Give the definition a `key` to keep them open.
- **In Angular, `detail` returns DOM, not a template.** Build a nested table with `KpDataTable.create`, or create a standalone component with `createComponent(Component, { environmentInjector })`, attach its `hostView` to the `ApplicationRef`, and return its `location.nativeElement`; destroy it when the `signal` aborts.
- **The excel export and the totals leave details out:** they cover the rows only.
- **A tree table from flat rows needs a `key`:** `parent(row)` returns the parent's key, and rows are matched to it by `key`. Without a `key`, only `children` works.
- **The Excel export of a tree table** writes every row that passes the filters in tree order, closed ones included, without indent; parent rows have their own values, not rollups.

## Related
[table](../../../core/doc/tables/table.md) · [control-editor](control-editor.md) · [order-list](../order-list/order-list.md) · [query](../../../core/doc/tables/query.md) · [xlsx](../../../core/doc/tables/xlsx.md) · [layout](layout.md) · [cells](cells.md) · [header](header.md) · [column-chooser](column-chooser.md) · [navigation](../navigation/navigation.md) · [menu](../menu/menu.md) · [lookup](../lookup/lookup.md) · [number](../number/number.md) · [date](../date/date.md) · [message-box](../message-box/message-box.md) · [index](../index.md)
