# design.ts / design.css
[Source (ts)](../../src/design/design.ts) · [Source (css)](../../src/design/design.css) · Package: @ketpsi-net/ui

## Purpose
`<div kp-design>` (`KpDesign`): design mode for the canvas of a form builder. The real components are drawn inside it, so the canvas looks like the finished form, but nothing can be used: no clicking, typing or submitting. Instead a click (or Tab) **selects** the element, so the builder can show its settings. It is the surface that the helpers of [authoring](../../../forms/doc/authoring/README.md) (`createFormDom`, `treeNodeAt`, `describeElement`) draw on.

```html
<div kp-design id="canvas"></div>
```

```ts
const design = getBehavior(canvas, KpDesign)!;
canvas.append(createFormDom(nodes).fragment);
canvas.addEventListener('kp-design-select', event => {
  const { element } = (event as CustomEvent<KpDesignSelectDetail>).detail;
  const node = treeNodeAt(dom, element);          // back to the tree
  if (node?.type === 'element') showSettings(describeElement(nodes, node));
});
design.selected = someElement;                    // move the outline from code (fires no event)
```

## How it works
`attribute = 'kp-design'`, no `hosts` (any element). Registered in `components`; its CSS is in `styles.css`.
- **Nothing is used.** Listeners on the surface in the **capture** phase stop `pointerdown`, `mousedown`, `pointerup`, `mouseup`, `dblclick`, `contextmenu`, `auxclick`, `input`, `beforeinput`, `paste`, `cut`, `drop`, `dragstart`, `wheel` and `submit`, and `click`, `keydown` too. Each is stopped (`stopPropagation`, so the controls' own listeners never run) and its default action is cancelled (a checkbox doesn't toggle, a link doesn't go, a lookup doesn't open, a form isn't sent). `wheel` is passive and not cancelled, so the canvas still scrolls. `keydown` of `Tab`, and any key aimed at the surface itself, passes.
- **Selecting.** A `click` on a descendant, or focus arriving on one (`focusin`, so Tab selects the next control), dispatches `kp-design-select` on the surface (bubbles, **cancelable**) with `detail.element`, the deepest element hit (`KpDesignSelectDetail`). Unless the listener calls `preventDefault()`, the element becomes `selected`.
- **`selected`** (get/set): the selected element or `null`. Setting it removes `data-kp-design-selected` from the old one and puts it on the new one; an element outside the surface, or the surface itself, gives `null`. Setting it fires no event.
- **Samples.** An empty `input` or `textarea` of a known type shows a sample as its `placeholder` (`Text`, `Search`, `name@example.com`, `0912 000 0000`, `https://`, `••••••`, `0`), so a form in design reads like a filled one. A field that has its own `placeholder` keeps it. A `MutationObserver` re-places samples when nodes, `placeholder` or `type` change.
- **Ending.** Removing the attribute or the element (`disconnected`) removes the samples, the `aria-roledescription` and the selection.
- The surface gets `aria-roledescription="design surface"`.
- **CSS:** `cursor: default` and `user-select: none` for everything inside; a dashed `--kp-color-outline` outline on hover over fields, fieldsets, buttons, cards, grid cells, labels, headings, paragraphs, dividers and alerts; a solid `--kp-focus-ring-width` `--kp-color-primary` outline on `[data-kp-design-selected]`; sample placeholders in italics.

## Decisions and why
- **The real components are drawn, then blocked, rather than replaced by mock-ups.** The canvas looks exactly like the form (the comment: "the real components are drawn, so the canvas looks like the form, but nothing is used").
- **Blocking in the capture phase on the surface.** It sees every event first and stops it there, so no control's own listener runs, with no change to the controls ("Seen first (capture on the surface), and stopped there").
- **Tab is let through, and moving focus selects.** Keyboard users must be able to select controls too; Tab itself is the one key that is not blocked.
- **`kp-design-select` is cancelable, and its default action does the selecting.** The builder can refuse a selection (a locked element) and still use the same event. Mapping the element to the form's tree is the builder's job, with `treeNodeAt` and `describeElement` ([authoring dom](../../../forms/doc/authoring/dom.md), [describe](../../../forms/doc/authoring/describe.md)).
- **The forms runtime doesn't run inside it.** `KpFormRuntime.connected()` returns at once when the form has a `[kp-design]` ancestor, so `data-compute`, `data-show-if` and the other rules don't hide, disable or rewrite fields the designer is placing ([form-runtime](../../../forms/doc/form-runtime.md)). The guard has the comment "On a builder's canvas (design mode), the form is drawn but doesn't run."
- **Samples through `placeholder`, tracked by an attribute.** Marked with `data-kp-design-placeholder`, so only the samples are removed when design ends and a placeholder the form wrote itself is never touched.

## Pitfalls
- `kp-design` is only a surface; it knows nothing about the form's tree. After an edit the builder redraws the canvas and may set `selected` again; a redrawn element is a new element.
- The runtime guard looks at `closest('[kp-design]')` once, in `connected()`. A form moved into a `kp-design` later, or a `kp-design` attribute added afterwards, doesn't stop a runtime that has already started.
- `user-select: none` also stops selecting text inside the canvas.
- A `kp-form-module` in the markup is not run, so a module's `setup` and rules never execute on the canvas.

## Related
[form-runtime](../../../forms/doc/form-runtime.md) · [authoring README](../../../forms/doc/authoring/README.md) · [dom](../../../forms/doc/authoring/dom.md) · [describe](../../../forms/doc/authoring/describe.md) · [styles](../styles.md) · [index](../index.md)
