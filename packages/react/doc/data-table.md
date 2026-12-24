# data-table.ts
[Source](../src/data-table.ts) · Package: @ketpsi/ui-react

## Purpose
`<DataTable table="name" />` renders `<div data-kp-react-table><table kp-data-table="name"></table></div>`. The data table moves its `<table>` into a frame it builds: header panel, scroll area and footer ([data-table](../../ui/doc/data-table/data-table.md)). With a bare `<table>`, React fails to remove the table when the component unmounts ("Failed to execute 'removeChild'"), and the frame stays on the page. React removes the wrapper instead, and the frame goes with it.

```tsx
<DataTable table="cash" aria-label="Cash boxes" ref={tableRef} wrapper={{ className: 'grid-area' }} />
```

## How it works
- `table`: the name of a table registered with `KetPsiUI.table(name, ...)`.
- Other props (`aria-label`, `id`, `ref`, `className`, attributes such as `column-fit`) go to the `<table>`. The `ref` is the `<table>`, so `getBehavior(ref.current, KpDataTable)` gives the component.
- `wrapper`: props of the wrapper `<div>`, for layout.
- No children: the table builds its own head, body and foot.
