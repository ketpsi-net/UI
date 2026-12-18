# dom.ts
[Source](../../src/authoring/dom.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Turns a `KpHtmlNode` tree into DOM for a designer's canvas, and remembers which tree node each DOM element came from, so a click on the canvas selects the right node. This is the only authoring file that needs a DOM.

## Usage
```ts
const dom = createFormDom(nodes);
canvas.replaceChildren(dom.fragment);
canvas.addEventListener('click', event => select(treeNodeAt(dom, event.target as Node)));
```

## API
| Member | Meaning |
|---|---|
| `createFormDom(nodes, document?)` | Returns a `KpFormDom`. `document` defaults to `globalThis.document` |
| `KpFormDom.fragment` | The drawn `DocumentFragment` |
| `KpFormDom.nodeOf` | `WeakMap` from a DOM node to the tree node it was made from |
| `KpFormDom.elementOf` | `WeakMap` from a tree element to the DOM element made from it |
| `treeNodeAt(dom, target)` | The tree node behind a DOM node: the node itself, or its nearest ancestor that came from the tree; `undefined` if none |

## Behavior
- An element for which `isUnsafeElement` is true is left out with its children; an attribute for which `isUnsafeAttribute` is true is left out; a tag or attribute name the DOM refuses is skipped. Nothing is reported here: check the tree to see what was left out.
- Text and comments are drawn as text and comment nodes.
- The canvas is drawn by the real components once `KetPsiUI.use(...)` has run and the fragment is attached.

## Decisions and why
- **A designer never reads the canvas back.** The code comment: the components add markup of their own (chevrons, messages, `data-kp-*` state), so the canvas is not the form. The designer edits the tree and draws again, and maps a click to its tree node with `treeNodeAt`. Markup a component added has no tree node, so `treeNodeAt` walks up to the nearest ancestor that has one.
- **Unsafe markup is left out even for an unchecked tree.** The code comment: drawing a form that has not been checked must never run its code. The designer can open any file, including one with errors, so the canvas guards itself instead of relying on a check having been run. The canvas uses the checker's own `isUnsafeElement` and `isUnsafeAttribute`, so the two share one definition of unsafe.
- **`WeakMap`s instead of attributes on the DOM.** The reason is not stated in the code.

## Related
[tree](tree.md) · [check](check.md) · [Authoring README](README.md)
