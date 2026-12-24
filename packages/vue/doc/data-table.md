# data-table.ts
[Source](../src/data-table.ts) · Package: @ketpsi/ui-vue

## Purpose
`<DataTable table="name" />` renders `<div data-kp-vue-table><table kp-data-table="name"></table></div>`. The data table moves its `<table>` into a frame it builds: header panel, scroll area and footer ([data-table](../../ui/doc/data-table/data-table.md)). With a bare `<table>`, Vue fails to insert a sibling before it ("The child can not be found in the parent"), because the table is no longer where Vue put it. With the wrapper, Vue only ever touches the `<div>`.

```vue
<DataTable table="cash" aria-label="Cash boxes" ref="grid" :wrapper="{ class: 'grid-area' }" />
```

## How it works
- `table`: the name of a table registered with `KetPsiUI.table(name, ...)`.
- Other attributes (`aria-label`, `id`, `class`, `column-fit`, listeners such as `@kp-cell-change`) go to the `<table>` (`inheritAttrs: false`).
- `wrapper`: attributes of the wrapper `<div>`, for layout.
- `DataTableProps` types its props (the `<table>`'s attributes and listeners included) and `DataTableExposed` its template ref. They are written by hand: `defineComponent` can't type attributes passed on to an element, and would type the exposed `table` as the prop of the same name.
- The component exposes `table`, a ref to the `<table>` element: `getBehavior(grid.value.table, KpDataTable)` gives the data table.
