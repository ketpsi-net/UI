# virtual-window.ts
[Source](../../src/dom/virtual-window.ts) · Package: @ketpsi-net/ui-core

## Purpose
`KpVirtualWindow` renders only the rows near the viewport of a long list (windowing, "virtual scrolling"), so thousands of rows stay fast. Used by [kp-list](../../../ui/doc/list/list.md), the popup of [kp-lookup](../../../ui/doc/lookup/lookup.md) and [kp-data-table](../../../ui/doc/data-table/data-table.md).

```ts
const window = new KpVirtualWindow({
  scroller: list,            // the element that scrolls (needs a bounded height)
  container: list,           // where the rows go; the window owns its children
  count: () => items.length,
  render: index => makeRow(items[index]),
  keep: () => current,       // a row that must stay rendered (the tab stop)
});
window.scrollToIndex(9999);  // scrolls and renders row 9999
window.refresh();            // the data changed
```

## How it works
- Rows have one fixed height, measured from the first rendered row (`rowHeight` is the estimate before that, default 32). Two spacer elements before and after the rendered rows give the container the height of all rows, so the scrollbar is the real one. The spacers have `data-kp-virtual-spacer`, `role="presentation"` and `aria-hidden="true"`; the default is a `li` in a `ul`/`ol`, a `tr` in a `tbody`, else a `div`.
- On `scroll` and resize (`ResizeObserver`) it computes the first and last row in view, `overscan` (default 5) more on each side, and renders only those. `render(index)` is called when a row enters; its element is reused while it stays. Only new rows are inserted and old ones removed; rows that stay are never moved, so focus is not lost.
- **Rows that stay outside the window:** the row `keep()` names and the row that holds focus stay rendered, next to the window (in order, right after the top spacer or before the bottom one), so the roving tab stop, `aria-activedescendant` target and an open cell editor survive scrolling. The spacers account for them, so the total height does not change.
- `scrollToIndex(index, align = 'nearest')` sets `scrollTop` (`start`, `center`, `end`, or just far enough) and renders the row at once, even in an element that has no layout.
- `elementAt(index)`, `indexOf(element)`, `range`, `renderedCount`, `rowHeight`, `pageRows` (rows per screen, for PageUp/PageDown), `update()`, `refresh()` (render again through `render`), `destroy()` (removes the spacers and rows; also on `signal` abort).
- `onUpdate` runs after the rendered rows changed (the table re-applies pinned columns and the tab stop).
- Helpers: `parseVirtual(attribute)` (`""`/`on`/`true` -> `true`, `off`/`false` -> `false`, else `undefined`), `shouldVirtualize(setting, count, threshold = VIRTUAL_THRESHOLD)` (the forced setting, else `count > threshold`; `VIRTUAL_THRESHOLD` is 200).

## Decisions and why
- **Fixed row height, measured.** No per-row measuring: it keeps the math exact and cheap. Rows of different heights (an open table detail) need windowing off; the table does that.
- **The helper does not know the data.** The caller keeps the data (and selection) and builds an element per index, so the three components keep their own models.
- **Only the changed rows move in the DOM.** Re-inserting a focused element would blur it.

## Pitfalls
- The scroller needs a bounded height (`max-block-size`); otherwise every row is in view and the page, not the scroller, scrolls. The components set one (`[data-virtual]` in their CSS).
- Browsers limit an element's height (about 33 million px in Chrome): around a million rows of 32px is the ceiling.
- jsdom has no layout: it uses the estimate row height and a 400px viewport, and `scrollTop` does not move by itself.

## Related
[roving](roving.md) · [typeahead](typeahead.md) · [index](../index.md)
