# describe.ts
[Source](../../src/authoring/describe.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Answers a designer's question "what did I click, and which settings do I show for it?". `describeElement(tree, element)` takes the element found by [treeNodeAt](dom.md) and returns the catalog item it belongs to, the element to select, and the settings for the properties panel. `catalogByCategory()` groups the catalog for a palette. It needs no DOM.

## Usage
```ts
const clicked = treeNodeAt(dom, event.target as Node);
if (clicked?.type === 'element') {
  const { item, root, control, rootProperties, controlProperties } = describeElement(nodes, clicked);
  select(root);                                  // what to highlight and move
  showPanel(rootProperties, controlProperties);  // controlProperties is empty when there is no separate control
}
for (const [category, items] of catalogByCategory()) addPaletteGroup(category, items);
```

## API
| Member | Meaning |
|---|---|
| `describeElement(tree, element)` | Returns a `KpElementDescription` for the clicked element |
| `KpElementDescription.item` | The catalog item, when the element is part of one the catalog knows; absent for a plain element |
| `KpElementDescription.root` | The element to select and move: the item's root (a field's `kp-field` wrapper) or the element itself |
| `KpElementDescription.control` | For an item with a control, the control (the `input`, `select`, ...) |
| `KpElementDescription.rootProperties` | The settings of `root` |
| `KpElementDescription.controlProperties` | The settings of `control`; empty when there is none, or when the control is the root |
| `catalogByCategory()` | A `Map` from category to its items, in the catalog's order (for a palette's groups) |

## How it works
1. The `<form>` itself returns `formProperties` as the root's settings and no item.
2. Otherwise it takes the clicked element and its ancestors (`ancestorsOf`, see [edit](edit.md)) and tries each, from the element upward, until it reaches the `<form>`.
3. For one candidate it looks for an item in this order:
   - As a **wrapper**: the first element inside the candidate that is the control of an item whose root is the candidate. This is how a `kp-field` is a field.
   - As a **direct match** through `findCatalogItem`. If the match is the item's control, the root is the nearest ancestor that fits the item's root (the `label` around a switch, the `kp-field`); otherwise the element is its own root.
4. A **layout** item (grid, card, tabs) is skipped when it is an ancestor and not the clicked element, so a click on a section inside a grid selects the section, not the grid.
5. The settings are the item's own plus the behavior settings (`behaviorProperties`; `actionProperties('host')` for an action item). When the item has a control and it is not the root (a field), settings marked `on: 'control'` go to the control and the others (such as `span`, show and enable conditions) go to the wrapper. A behavior setting the item already lists is not repeated on the root.
6. When nothing matches, the element is described on its own, with only `data-show-if` and `data-enable-if`.

## Decisions and why
- **Wrappers are recognized before a direct match** (code comment). A `kp-field` with `span` would otherwise read as a plain grid cell and a click on it would not select the field.
- **A click on a field's label or an option selects the whole field.** A field is several elements; the designer moves and deletes the field, and the panel shows the wrapper's settings (`span`) next to the control's (`min`, `required`).
- **Layout items do not take clicks on their children.** A grid or card holds other things; what they hold must be selectable on its own.
- **An unknown element still gets show and enable conditions**, because any section can be shown or enabled by a condition (code comment).

## Pitfalls
- **For an item without a control, all behavior settings are offered on the root, including ones the runtime only applies to controls.** The date range fieldset is the example: it has no single control, so every setting lands in `rootProperties`, and a designer will offer settings (such as `data-compute` or `required`) that the runtime reads only from a control. `describeElement` does not filter them.
- The settings and their labels are the catalog's, in English.
- It reads the tree, so pass the tree the canvas was drawn from, and describe again after an edit.

## Related
[catalog](catalog.md) · [dom](dom.md) · [edit](edit.md) · [tree](tree.md) · [Authoring README](README.md)
