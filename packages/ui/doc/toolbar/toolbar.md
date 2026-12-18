# toolbar.ts / toolbar.css
[Source (ts)](../../src/toolbar/toolbar.ts) · [Source (css)](../../src/toolbar/toolbar.css) · Package: @ketpsi-net/ui

## Purpose
`<div kp-toolbar>` (`KpToolbar`): a group of controls that is **one Tab stop**; arrow keys move between the controls.

```html
<div kp-toolbar aria-label="Cash box">
  <button kp-button>New</button><button kp-button>Edit</button><button kp-button color="danger">Delete</button>
</div>
```

## How it works
`attribute = 'kp-toolbar'`, `observedAttributes = ['orientation']`.
- `connected()` sets `role="toolbar"`. The items are `button, a[href], [role="button"], [kp-lookup-trigger], input[type=checkbox], input[type=radio]` inside the host (not inside a nested toolbar).
- Exactly one item has `tabindex=0` (the current one); the others get `-1`. A disabled current item moves the stop to the first enabled item. A `MutationObserver` (child list and `disabled`) re-syncs.
- `focusin` on an item makes it the current one.
- Keys use `nextRovingIndex` ([roving](../../../core/doc/dom/roving.md)): arrows by the host's computed direction (reversed in RTL), up/down when `orientation="vertical"` (which also sets `aria-orientation`), Home and End to the ends; disabled controls are skipped.
- `disconnected()` removes the `tabindex` of the items and the `role`.

## Decisions and why
- **One Tab stop for the whole toolbar.** The source header states it; keeping a row of buttons to one Tab stop spares keyboard users many Tab presses.
- **Text inputs are not items and keep their arrow keys.** They are reached with Tab (source comment).
- **Give the toolbar an `aria-label`.** The component does not add one: it cannot know what the tools act on (source comment).

## Pitfalls
- A `select` or text input inside is not part of the roving set and keeps its own `tabindex`.

## Related
[roving](../../../core/doc/dom/roving.md) · [tabs](../tabs/tabs.md) · [button](../button/button.md) · [index](../index.md)
