# lookup-tree.ts
[Source](../../src/lookups/lookup-tree.ts) · Package: @ketpsi-net/ui-core

## Purpose
The pure functions behind a hierarchical lookup (an account chart, departments, categories): building the tree from the items a lookup loads, choosing the rows to show, and the check box rules of a multiple tree. `kp-lookup` ([lookup component](../../../ui/doc/lookup/lookup.md)) uses them; they have no DOM and can be used on their own.

## How it works
- `isHierarchical(definition)`: true when a definition has a `parent` or a `children` function ([lookup](lookup.md)).
- `buildLookupTree(items, { value, parent?, children? })` returns a `KpLookupTree`: `roots`, `nodes` (a `Map` from `String(value(item))` to the node, in **tree order**: a parent before its children, siblings in the order of `items`) and `items` (the same order). A `KpLookupTreeNode` has `key`, `item`, `parent`, `children` and `level` (1 for a root).
  - A node's parent is the item it was nested under (`children`), else the item whose value `parent(item)` returns. Both shapes can be mixed.
  - `null` and `undefined` mean a root. `0` and `''` are real keys.
  - An item whose parent is not among the items becomes a root. A cycle (and an item that is its own parent) is cut: the item where the cycle was found becomes a root. An item whose key was seen before is skipped (the first wins).
  - Nothing is recursive, so a very deep chain cannot overflow the stack.
- `lookupTreeRows(tree, { expanded, matches?, collapsed? })` returns the visible rows in order: `{ node, level, setSize, posInSet, expandable, expanded }`. Without `matches` a node's children show when its key is in `expanded`. With `matches` (a search) only the matching nodes and their ancestors show, and every ancestor with a shown child is open unless its key is in `collapsed`; `setSize` and `posInSet` count the shown siblings. These are the values for `aria-setsize` and `aria-posinset`.
- `lookupDescendants(node)` and `lookupPath(node)` (root down to the node).
- `KpLookupSelectable` is `'any'` or `'leaf'`:
  - `lookupCheckState(node, selected, selectable)` returns `'true'`, `'false'` or `'mixed'` for a node's check box. A leaf is checked when it is selected. A parent is checked when all of what is under it is selected (or, with `any`, when it is selected itself) and mixed when some of it is.
  - `lookupSetChecked(node, checked, selected, selectable)` returns the new set of selected keys (a copy). With `any` the node and all its descendants are set, then each ancestor is selected exactly when all its children are. With `leaf` only the leaves under the node are set and ancestors are not touched.
  - `lookupTopmost(tree, selected)` lists the selected nodes with no selected ancestor, in tree order: the chips of a multiple tree with `any`.

```ts
const tree = buildLookupTree(accounts, { value: a => a.id, parent: a => a.parentId });
const rows = lookupTreeRows(tree, { expanded: new Set(['1']) });
```

## Decisions and why
- **Parent keys and nested children are both supported.** Flat rows with a parent key are what most APIs return; nested data comes from tree-shaped JSON. Supporting both costs one `children` call and lets the app keep its data as it is.
- **The parent accessor returns the parent's value, not its item.** Everything else in a lookup is keyed by `value(item)`; the same key finds the parent without a second lookup function.
- **Tree order is fixed once, at build time.** The `<option>` list of the select is rendered in this order, so the native fallback and `selectedOptions` follow the tree, and the picker's rows are a filter of the same list.
- **Bad data is repaired, not rejected.** Orphans become roots and cycles are cut, so one wrong row from a server does not make the control empty.
- **`any` chooses a parent only when all its children are chosen.** The value then always means "these items", and a mixed dash is the only state in between. A parent set by code with only some children chosen is not rewritten.

## Pitfalls
- `parent` must return the same type of key as `value`: `String(...)` of both is compared, so `'1'` and `1` match.
- Duplicate keys are skipped (the first item wins), unlike the flat lookup where the last wins.
- In a search, an item whose children do not match is shown without them and cannot be opened.

## Related
[lookup](lookup.md) · [lookup component](../../../ui/doc/lookup/lookup.md) · [virtual-window](../dom/virtual-window.md) · [index](../index.md)
