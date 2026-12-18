# roving.ts
[Source](../../src/dom/roving.ts) · Package: @ketpsi-net/ui-core

## Purpose
One pure function, `nextRovingIndex`, that decides where an arrow, Home or End key moves focus in a list of items (roving tabindex). Used by [tabs](../../../ui/doc/tabs/tabs.md), [toolbar](../../../ui/doc/toolbar/toolbar.md) and [menu](../../../ui/doc/menu/menu.md).

```ts
const next = nextRovingIndex(event.key, current, items.length, { orientation: 'vertical' }, i => isDisabled(items[i]!));
if (next !== null) items[next]!.focus();
```

## How it works
`nextRovingIndex(key, current, count, options?, disabled?)` returns the new index, or `null` when the key does not move.
`KpRovingOptions`: `orientation` (`horizontal` default, `vertical`, `both`), `rtl` (default: `document.dir === 'rtl'`), `loop` (default `true`).
1. `ArrowRight` / `ArrowLeft` count only when the orientation is not `vertical`; `ArrowDown` / `ArrowUp` only when it is not `horizontal`. In RTL, `ArrowLeft` is forward.
2. `Home` searches forward from before the first item, `End` backward from after the last.
3. It steps in that direction, at most `count` times, skipping items for which `disabled(index)` is true. With `loop` it wraps around the ends.
4. `Home` and `End` never wrap; any other key gives `null`.

## Decisions and why
- **A pure function that takes the direction as an option.** Callers pass the computed `direction` of their own element, which can differ from the document; the document's direction is only the default.
- **Disabled items are skipped through a callback.** Each component defines "disabled" itself (`disabled` attribute or `aria-disabled`).
- **The caller does the focusing and `preventDefault`.** Tabs, toolbar and menu differ in what moving means (select, focus, update tab stops), so the function only computes.

## Pitfalls
- It returns `null` when every item is disabled.
- It does not do type-ahead; [typeahead](typeahead.md) does that (used by the menu, list and tree).

## Related
[tabs](../../../ui/doc/tabs/tabs.md) · [toolbar](../../../ui/doc/toolbar/toolbar.md) · [menu](../../../ui/doc/menu/menu.md) · [typeahead](typeahead.md) · [index](../index.md)
