# overlay.ts / overlay.css
[Source](../../src/overlay/overlay.ts) · [Styles](../../src/overlay/overlay.css) · Package: @ketpsi-net/ui

## Purpose
`kp-overlay`: a small panel that opens next to a button, for a few fields or a picker (PrimeNG's `p-overlayPanel`). For example, a "jump to month" form next to a calendar, or a parameter picker next to a template editor.

```html
<button kp-button type="button" kp-overlay-trigger="jump">پرش به ماه</button>
<div kp-overlay id="jump" aria-label="پرش به ماه">
  <form>…fields… <button kp-button>برو</button></form>
</div>
```

## How it works
- `KpOverlay`, `attribute = 'kp-overlay'`, any host element. `connected()` gives the panel an id if it has none, `role="dialog"` (unless it has a role), `popover="manual"` and `hidden`.
- **Triggers:** every `[kp-overlay-trigger="id"]` element on the page (the `triggers` getter). A click on one is caught on the document, so triggers added later work too; a disabled trigger (`disabled` or `aria-disabled="true"`) does nothing. Triggers get `aria-haspopup="dialog"`, `aria-controls`, `aria-expanded` (true only for the one that opened it) and `type="button"` when they are buttons without a type.
- **`open(anchor?)`:** shows the panel in the top layer ([floating](../../../core/doc/dom/floating.md) `showPopover`) under the anchor (above it when there's no room below), lined up with its start edge, 4px away. The anchor is the trigger that was clicked, or by default the last one, else the first. It focuses the panel's first enabled control, or the panel itself (with `tabindex="-1"`) when it has none.
- **While open:**
  - A `pointerdown` outside the panel and its trigger closes it.
  - Focus moving out of the panel closes it.
  - On scroll it follows the trigger (`placeFloating` again) and closes once the trigger is out of sight (`isAnchorInView`); on resize it is placed again.
  - A pointer or focus inside another open popover (a lookup's list or a date picker opened from a field in the panel) is not "outside".
- **`close(returnFocus = true)`:** hides it; when focus was inside, focus goes back to the trigger. Escape in the panel calls it (and stops the event, so a dialog around it stays open). `toggle(anchor?)` opens or closes; `isOpen` says which.
- The native `toggle` event of the popover fires on the panel when it opens or closes.
- `disconnected()` closes it and removes the `role` and `tabindex` it added.
- **CSS:** a surface with `--kp-color-outline` border, `--kp-radius-surface`, `--kp-shadow-2`, `--kp-space-3` padding; at most 24rem wide and the viewport's height, scrolling inside when taller.

## Decisions and why
- **A trigger attribute, like `kp-menu-trigger`.** The panel and its button can sit anywhere in the template; nothing has to pass element references around (PrimeNG's `op.toggle($event)`).
- **A manual popover placed with `placeFloating`.** It draws above everything, including dialogs and scrolling panels, like the menu and the pickers, and follows its button the same way.
- **Other popups count as inside.** The panel usually holds lookups and dates whose lists are separate popovers; picking from them must not close the panel.

## Pitfalls
- Give the panel a name (`aria-label` or `aria-labelledby`): it is a dialog to screen readers.
- Clicking in any other open popover also leaves the panel open, even one not opened from it.

## Related
[menu](../menu/menu.md) · [floating](../../../core/doc/dom/floating.md) · [split-button](../split-button/split-button.md) · [index](../index.md)
