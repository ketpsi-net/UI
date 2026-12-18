# typeahead.ts
[Source](../../src/dom/typeahead.ts) · Package: @ketpsi-net/ui-core

## Purpose
`createTypeahead()`: the type-ahead of lists, menus and trees in one place. Letters typed within half a second are joined, and the next item after the current one (wrapping around) whose text starts with them is found. It is shared by [menu](../../../ui/doc/menu/menu.md), [list](../../../ui/doc/list/list.md) and [tree](../../../ui/doc/tree/tree.md).

```ts
const typeahead = createTypeahead();
const index = typeahead(event, items.map(item => item.textContent ?? ''), current, index => isDisabled(items[index]!));
if (index !== null) items[index]!.focus();
```

## How it works
`createTypeahead()` returns a function `(event, labels, current, skip?) => number | null` that keeps its own state (the typed text and the time of the last key), so each component instance creates one.
1. A key that is not a single character, or that has Ctrl, Meta or Alt, gives `null`. A space gives `null` while nothing is typed yet, so Space can still select an item.
2. If more than 500 ms passed since the previous key, the typed text starts again with this key; otherwise the key is added.
3. The typed text and each label are passed through `normalizeSearch` ([normalize-search](../text/normalize-search.md)), so Persian and Arabic letters match each other.
4. The scan goes through the labels (wrapping, at most one full turn), skips indexes for which `skip(index)` is true and returns the first label that starts with the typed text, or `null`. For one typed letter it starts after `current`; for a longer text it starts at `current`, so the current item stays when it still matches.
5. Typing the same letter again and again (`ccc`) cycles through the items that start with that letter.

The caller moves the focus.

## Decisions and why
- **One shared function instead of a copy per component.** The menu had its own type-ahead; the list and the tree needed the same, and the menu now calls this one ([menu](../../../ui/doc/menu/menu.md)).
- **It returns an index and does not touch the DOM.** The components differ in what a hit means (the menu and tree move focus, a single list also selects), as with [roving](roving.md).
- **Persian and Arabic letters match each other** through `normalizeSearch`, the same rule as the lookup search.

## Pitfalls
- The state lives in the returned function: create it once per component instance, not per key press.
- Labels are matched from their start (`startsWith`), not anywhere in the text.
- The 500 ms reset is a constant, not an option, and the time comes from `Date.now()`.

## Related
[roving](roving.md) · [normalize-search](../text/normalize-search.md) · [menu](../../../ui/doc/menu/menu.md) · [list](../../../ui/doc/list/list.md) · [tree](../../../ui/doc/tree/tree.md) · [index](../index.md)
