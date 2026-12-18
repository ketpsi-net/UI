# list-items.ts
[Source](../../src/list/list-items.ts) · Package: @ketpsi-net/ui

## Purpose
Helpers that read the items of a [kp-list](list.md), including the children nested in a parent item. Shared by the list and its form stand-in ([list-form-control](list-form-control.md)) so both see the same items and values. Internal to the package.

## How it works
- `listItems(list)`: every item in document order: the list's direct `li` and `[role="option"]` children, each followed by the items of its nested `ul`, `ol` or `[role="group"]`, at any depth.
- `leafItems(list)`: the items without a nested list, the ones that hold values.
- `childGroup(item)`: an item's nested list, or `null`. `leavesUnder(item)`: the leaves under a parent, at any depth.
- `itemLabel(item)`: an item's own text, without its nested list's. `itemValue(item)`: `data-value`, else `itemLabel`.
- `isItemDisabled(item, list)`: the item, or a parent item around it, has `aria-disabled="true"` (the list's own `aria-disabled` is not counted: the list handles that as "locked").

## Decisions and why
- **One place for "what is an item".** The list and the stand-in select used to each read the direct children; with children they must agree on the leaves and their values, or the form would submit something other than what the list shows.

## Related
[list](list.md) · [list-form-control](list-form-control.md) · [index](../index.md)
