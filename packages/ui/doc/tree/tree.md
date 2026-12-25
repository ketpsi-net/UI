# tree.ts / tree.css
[Source (ts)](../../src/tree/tree.ts) · [Source (css)](../../src/tree/tree.css) · Package: @ketpsi/ui

## Purpose
`<ul kp-tree>` (`KpTree`): a tree view (ARIA tree) made of nested lists, for hierarchies such as an account chart. An `li` with a nested `ul` (or `ol`) is a branch; the `li`'s first element, or its text, is the label. `tree.css` also styles [kp-list](../list/list.md).

```html
<ul kp-tree aria-label="Accounts">
  <li data-value="1" aria-expanded="true"><span>Assets</span>
    <ul>
      <li data-value="11">Cash</li>
      <li data-value="12">Banks</li>
    </ul>
  </li>
  <li data-value="2">Equity</li>
</ul>
```
```ts
tree.addEventListener('kp-tree-select', event => {
  const { items, values } = (event as CustomEvent<{ items: HTMLElement[]; values: string[] }>).detail;
});
const behavior = getBehavior(tree, KpTree)!;
behavior.expandAll();
behavior.select(['12']); // opens its parents; fires no event
```

## How it works
`attribute = 'kp-tree'`, `hosts = ['ul', 'ol']`, `observedAttributes = ['multiple', 'checkboxes']` (`multiple` sets `aria-multiselectable`). A `multiple` property is mirrored to the attribute (`host.multiple = true` sets it), because React writes `multiple` as a property, never as an attribute ([reflect-attribute](../../../core/doc/dom/reflect-attribute.md)). Give it an `aria-label` or `aria-labelledby`.

- `connected()`: `role="tree"`. A `MutationObserver` (children and subtree, paused while it rewrites attributes) keeps every `li` in order: `role="treeitem"`, `aria-level` (from nesting), `aria-selected` (`false` unless set), and for a branch `role="group"` on its nested list, `aria-expanded` (`false` unless set) and `hidden` on the group when closed. A leaf loses `aria-expanded`. One item has `tabindex="0"`: the selected one, else the first visible.
- Reading: `items` (every item, open or not), `visibleItems` (all ancestors open), `selectedItems`, `values`, `multiple`. A value is `data-value`, else the item's own label text (without the nested group). Items of a nested `kp-tree` belong to that tree.
- `expand(item, expanded = true)`: opens or closes a branch, hides or shows its group and fires `kp-tree-toggle` (`detail: { item, expanded }`, bubbling). When a closed branch held the focus, the focus moves to the branch. `expandAll(expanded = true)` does it for every branch.
- `select(values)`: selects the items with those values (only the first unless `multiple`) and opens their parents. Fires no event.
- Keyboard (one Tab stop, on visible items): Up and Down move; **the inline-end arrow** opens a closed branch, then moves to its first child; **the inline-start arrow** closes an open branch, then moves to the parent (right is the inline-end arrow in LTR and left in RTL). Home and End go to the first and last visible item. `*` opens every sibling branch. Enter selects the item (in a `multiple` tree Space toggles it, Enter selects only it). Typed letters jump to the next visible item whose label starts with them ([typeahead](../../../core/doc/dom/typeahead.md)).
- Mouse: a click on an item selects it and, for a branch, also toggles it (a Ctrl/Cmd click on a branch only selects). In a `multiple` tree Ctrl/Cmd+click toggles the selection. A click inside a nested group belongs to the nested item.
- An item with `aria-disabled="true"` cannot be selected; the code does not otherwise skip it when moving.
- `kp-tree-select` (`detail: { items, values }`, bubbling) fires when the selection changed because of the user.

### Checkboxes (`checkboxes`)
For choosing many items of a hierarchy, such as a role's permissions.

```html
<ul kp-tree checkboxes name="permissions" aria-label="Permissions">
  <li data-value="users" aria-expanded="true"><span>Users</span>
    <ul>
      <li data-value="users.view" aria-checked="true">View</li>
      <li data-value="users.delete" aria-disabled="true">Delete</li>
    </ul>
  </li>
</ul>
```

- **State:** every item has `aria-checked` instead of `aria-selected`; `aria-checked="true"` on a leaf starts it checked. A branch follows the leaves under it at any depth: `true` when all are checked, `mixed` (a dash) when some are, else `false`.
- **Values:** `values`, `selectedItems` and `kp-tree-select` hold the checked **leaves**; branches only group. `values = [...]` (the same as `select`) checks those leaves and clears the rest, fires no event and opens nothing.
- **Mouse:** the chevron opens and closes; anywhere else on the row checks. Checking a branch checks everything under it, open or not; checking it again clears it.
- **Keyboard:** Space and Enter check, Ctrl+A checks everything, the arrows open, close and move as before.
- **Locked:** `aria-disabled="true"` on an item locks it and everything under it; a branch then checks only the others. On the tree it locks every checkbox, and branches still open.
- **Forms:** with `name` or `required` a hidden select stands in for the tree ([list-form-control](../list/list-form-control.md)): the values are submitted, `required` needs one checked leaf, and a reset puts back the first state.
- **Frameworks:** the value is a `string[]`: `formControl` / `ngModel` in Angular (`KpListValueAccessor`), `useKpValue` in React and Vue.
- `multiple` has no effect.

### CSS
Lists lose their bullets and padding; nested groups are indented (`--kp-space-5`, inline-start). The label row is the item's first element (or the leaf itself), at least `--kp-control-height-sm` high. A branch shows a chevron (CSS borders, rotated 45 degrees, mirrored in RTL, rotating when open) and leaves are aligned with the branch labels after the chevron. Hover, selected (`--kp-color-primary-container` with its text color) and focus-visible states, a dimmed disabled item. The `kp-list` rules (bordered surface, options with a check box in `multiple` lists and a radio mark in single-choice ones) are in the same file. In Arabic-script languages (`:lang(fa)`, `ar`, `ur`, `ps`, `ckb`, `ku`) the mark is moved down `0.2em`: centered on the line it sits above the letters, which are low in it. The lookup's multi-select list does the same ([lookup](../lookup/lookup.md)).

## Decisions and why
- **Nested lists, not a data model.** The tree is plain HTML the app renders; the behavior only adds roles and keys. The class comment gives the markup; there is no data API.
- **The arrows follow the direction of the tree.** The code reads the computed `direction`, so "open" is the arrow that points to the inline end (class comment: "follows RTL").
- **A click on a branch label selects and toggles.** The class comment states it.
- **The `MutationObserver` is paused while the behavior rewrites attributes.** The code disconnects and reconnects it around the update; the reason is not stated (presumably its own changes would trigger it again).
- **Selecting by value opens the parents**, so the selected item is visible.
- **Type-ahead is the shared one** ([typeahead](../../../core/doc/dom/typeahead.md)).

- **Checkboxes are a mode of the tree, with `aria-checked` alone.** Screen readers announce `aria-selected` and `aria-checked` as two things, so an item has only the one that counts.
- **With checkboxes, a click on a branch's label checks instead of opening.** One click that did both would open every branch the user only wants to check.
- **Only leaves are values,** as in a `kp-list` with children, so a saved list never says a branch is checked while something under it isn't.

## Pitfalls
- A tree with checkboxes saves no branch values. If the server wants them, read the branches whose `aria-checked` is `true` (or `mixed`), and don't send a branch's value back to `values`: it is ignored.
- A branch's text must be in an element (`<span>`) for its chevron and checkbox to show.
- A branch with an empty list (loaded later) can't be checked until its items are there; items added under a checked branch start unchecked.
- `kp-field` doesn't take a tree as its control; label it with `aria-label` or `aria-labelledby`.
- The label of a branch is its first element (or text before the nested list); put the text in a `span` when the item has other children.
- The value of an item without `data-value` is its label text.
- Type-ahead does not skip disabled items.
- `select()` and `expand` called by code fire no select event (`expand` does fire `kp-tree-toggle`).

## Related
[list](../list/list.md) · [typeahead](../../../core/doc/dom/typeahead.md) · [menu](../menu/menu.md) · [styles](../styles.md) · [index](../index.md)
