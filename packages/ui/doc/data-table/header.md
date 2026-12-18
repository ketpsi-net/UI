# header.ts
[Source](../../src/data-table/header.ts) · Package: @ketpsi-net/ui

## Purpose
`DataTableHeader`: the author's `[kp-data-table-header]` at the top of a [data table](data-table.md)'s frame. It holds a title, actions and an optional search panel, like PrimeNG's table `caption` template. Internal to the package; the table creates it when its frame has a header.

```html
<div kp-data-table-frame>
  <header kp-data-table-header>
    <h3>صندوق‌ها</h3>
    <div kp-toolbar aria-label="صندوق‌ها">
      <button kp-button size="sm" kp-table-command="add" kp-for="cash-grid">ردیف جدید</button>
      <span kp-toolbar-spacer></span>
      <button kp-button size="sm" variant="text" kp-data-table-header-toggle>جستجو</button>
    </div>
    <form kp-data-table-header-panel hidden>…search fields…</form>
  </header>
  <table kp-data-table="cash" id="cash-grid"></table>
</div>
```

## How it works
- The table looks for a header among its frame's direct children (`:scope > [kp-data-table-header]`) when it builds its markup. Only an author's own frame can have one, so the frame must be written in the markup.
- **Title:** the first `h1`–`h6` or `[kp-data-table-header-title]` in the header. When the table has no name of its own (no `<caption>`, `aria-label` or `aria-labelledby`), it gets `aria-labelledby` pointing at the title (an id is added when missing). `destroy()` removes it. The `title` getter gives the text; the Excel export uses it as the file and sheet name when the definition has no `exportName` and the table no `aria-label`.
- **Search panel:** the first `[kp-data-table-header-panel]` in the header, any element (usually a `form`). A click on a `[kp-data-table-header-toggle]` button in the header shows or hides it (`hidden`). Each toggle gets `aria-controls` and `aria-expanded`, set at start and on each change. Opening focuses the panel's first enabled control. `toggle(open?)` does the same from code and returns whether the panel is open.
- What the panel's fields do is up to the app: for example, submitting it calls the table's `setFilter`.

## CSS (`data-table.css`)
- `[kp-data-table-header]`: a wrapping flex row with `--kp-space-2`/`--kp-space-3` gaps and padding, and the frame's line under it.
- The title (a direct child heading or `[kp-data-table-header-title]`): `flex: 1 1 auto` so the actions sit at the end of the row, no margin, `--kp-font-size-md`, `--kp-font-weight-medium`.
- `[kp-data-table-header-panel]`: a row of its own (`flex: 1 1 100%`) with a line above it; `[hidden]` hides it.
- After a header, the scroll area drops its rounded top corners.

## Decisions and why
- **Markup, not a definition option.** The header holds app content (search forms bound with `formControlName`, buttons with their own handlers), which belongs in the template, so it works the same in plain HTML and Angular.
- **Outside the scroll area.** A `<caption>` sits inside the table and scrolls sideways with a wide table; the header stays put, and above the rows when the frame has a fixed height.
- **In the author's frame, the table keeps its place.** The scroll area is put where the table was, so the header stays above it and anything the author put below the table stays below.
- **The panel's open state is the `hidden` attribute.** An app can also show or hide it itself (Angular `[hidden]` or `@if`); the toggle attributes are only a shortcut for plain pages.

## Pitfalls
- A header outside the frame, or a frame the table builds itself, is not seen: write the `[kp-data-table-frame]` around both.
- With Angular's `@if` around the panel, the toggle finds no panel and does nothing; bind the button yourself then.

## Related
[data-table](data-table.md) · [toolbar](../toolbar/toolbar.md) · [index](../index.md)
