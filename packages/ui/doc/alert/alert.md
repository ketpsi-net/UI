# alert.ts / alert.css
[Source (ts)](../../src/alert/alert.ts) · [Source (css)](../../src/alert/alert.css) · Package: @ketpsi-net/ui

## Purpose
`<div kp-alert type="warning">` is an inline message in the page: a box in the type's container color (`--kp-color-<type>-container`, with `--kp-color-on-<type>-container` text) with a colored start edge and an icon. It can be made dismissible.

```html
<div kp-alert type="warning" dismissible><strong>Note</strong> The exchange rate is from yesterday.</div>
<div kp-alert type="danger" role="alert">The server is not reachable.</div>
```

## How it works
`KpAlert`: `attribute = 'kp-alert'`, any host, `observedAttributes = ['dismissible']`. `type`: `info` (default), `success`, `warning`, `danger` (CSS: tone color and the icon: an i, a check mark or !, drawn as an SVG mask).
- `dismissible` (added or present at connect): appends `<button type="button" kp-alert-close>` with the localized `close` label (updated on locale change). Removing the attribute removes the button.
- Choosing it calls `dismiss()`: dispatches a bubbling, cancelable `kp-dismiss` event on the alert; if nobody canceled it, sets `hidden` on the alert.
- `disconnected()` removes the button.

CSS: `padding-inline-start` leaves room for the icon (a tone circle in `::before`, the mark masked in `::after`). The icon and the × button are centered on the first line of text (`1lh`). A dismissible alert reserves room at the inline end for the ×. Icons and the × are drawn as SVG masks, not font glyphs, because a glyph sits wherever the font's metrics put it, off-center in many fonts.

## Decisions and why
- **The behavior sets no role.** A static alert in the page must not be announced. An author who inserts one while the page is in use adds `role="alert"` (urgent) or `role="status"` (polite) so screen readers announce it. For transient messages use [toast](../toast/toast.md).
- **`kp-dismiss` is cancelable, and hiding is the default.** App code can veto (for example ask for confirmation or remove the element itself) without taking the default away from simple cases.
- **It hides (`hidden`) and does not remove.** The element stays in the DOM, so the app may show it again.
- **The glyph has an empty alternative text.** The type is conveyed by text or `role`, not by the icon.

## Pitfalls
- The component sets `display: block`, which would beat the browser's `[hidden]` rule, so `alert.css` has its own `[kp-alert][hidden] { display: none }`. A dismissed alert disappears.
- Dismissing does not remember anything; a re-render shows the alert again.

## Related
[toast](../toast/toast.md) · [badge](../badge/badge.md) · [index](../index.md)
