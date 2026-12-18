# edit.ts
[Source](../../src/authoring/edit.ts) · Package: @ketpsi-net/ui-forms

## Purpose
The edits a designer makes to a form's tree: find where a node is, insert, move, remove, wrap, unwrap, set a grid cell's widths, copy and duplicate. It works on the plain tree from [tree](tree.md), so it needs no DOM.

## Usage
```ts
insertNodes(nodes, grid, 'last', fillSnippet(item, nodes));  // drop from the palette
moveNode(nodes, dragged, target, 'before');                  // drag on the canvas
setGridSpan(nodes, field, { span: '12', 'span-md': '6' });
const copy = duplicateNode(nodes, field);                    // amount -> amount2
history.push(writeFormHtml(nodes));                          // undo: keep the text of each step
```

## API
| Member | Meaning |
|---|---|
| `findPlace(tree, node)` | `KpNodePlace` (`parent`, `siblings`, `index`) of the node, or `undefined` when it is not in the tree. `parent` is `null` at the top |
| `ancestorsOf(tree, node)` | The node's ancestors, nearest first |
| `contains(outer, inner)` | Whether `inner` is `outer` or inside it |
| `insertNodes(tree, target, position, nodes)` | `position` (`KpInsertPosition`) is `before` or `after` (next to the target), `first` or `last` (inside it). A `null` target with `first` or `last` means the top of the tree. Throws when the target is not in the tree, when `before`/`after` has no target, or when a text or comment target should hold children |
| `removeNode(tree, node)` | Takes the node out; returns whether it was there |
| `moveNode(tree, node, target, position)` | Moves it. Returns `false` and changes nothing when the node would go into itself or one of its own children. Before or after itself returns `true` and does nothing |
| `wrapNode(tree, node, wrapper)` | Puts `wrapper` in the node's place and the node inside it, after the wrapper's own children. Throws when the node is not in the tree |
| `unwrapNode(tree, element)` | Replaces the element with its children. Throws when it is not in the tree |
| `setGridSpan(tree, node, span)` | See below. Returns the element that carries the spans |
| `KpCellSpan` | `span`, `span-sm`, `span-md`, `span-lg`, `span-xl`: 1 to 12, or `full` |
| `cloneNode(node)` | A deep copy without source positions |
| `duplicateNode(tree, node)` | Puts a copy right after the node, with new names and ids, and returns it |

Every function changes the tree in place and returns what it did, so a designer can redraw.

### `setGridSpan`
1. A `kp-field` carries the spans itself: they are set on it.
2. A node that already is a grid cell (a `div` with a `span...` attribute, directly in a `kp-grid`) has its spans changed.
3. A node that is the only element child of such a cell changes that cell.
4. Otherwise the node is wrapped in a new `<div>` that carries the spans.
An empty or `undefined` value removes that span attribute.

### `duplicateNode`
Every element of the copy that has an `id` or `name` gets a new one (`amount` becomes `amount2`, by `uniqueName` against the names and ids of the whole tree). Inside the copy, these attributes follow the new ids: `for`, `list`, `aria-labelledby`, `aria-describedby`, `aria-controls`, `aria-owns`, `popovertarget`, `kp-overlay-trigger`, `menu` (space-separated values one id at a time). Radios that shared a name share the new one. A reference to an id outside the copy is left as it is.

## Decisions and why
- **Edits change the tree in place and keep no history.** The comment in the file: for undo, the designer keeps the written HTML (`writeFormHtml`) of each step. Writing is round-trip stable (see [write](write.md)), so each text is a full snapshot.
- **A copy has no source positions** (code comment): it is new markup, so its issues have no line, like anything a designer adds.
- **`moveNode` refuses to move a node into itself** or into its own children, which would detach it from the tree.
- **A `kp-field` takes its own span and an existing cell is reused**, so setting a width does not pile up wrapper `div`s. This is the reason the code gives for the cases; no other is written.
- **Duplicates follow their own ids.** A copied label whose `for` still pointed at the original control would break both; and the form keeps one field per name (code comment).

## Pitfalls
- `moveNode` checks that the node and the target are both in the tree (and that a `first` or `last` target is an element) before it changes anything, so a failed move returns `false` and loses nothing.
- `setGridSpan` counts only element children when it decides a node is "the only child" of a cell; text beside it does not matter.
- A `div` directly in a `kp-grid` without any `span...` attribute is not a cell for `setGridSpan`, so it is wrapped in a new one.
- `insertNodes` does not stop you putting children into an element that cannot hold any (an `input`).

## Related
[tree](tree.md) · [snippet](snippet.md) · [describe](describe.md) · [write](write.md) · [Authoring README](README.md)
