# tooltip.ts / tooltip.css
[Source (ts)](../../src/tooltip/tooltip.ts) · [Source (css)](../../src/tooltip/tooltip.css) · Package: @ketpsi/ui

## Purpose
`kp-tooltip="text"` on any element shows a short text on hover and on keyboard focus. It can also show formatted content, in colors and sizes, with an arrow, and open on focus, click or from code.

```html
<button kp-button kp-tooltip="Saves and closes">Save</button>
<button kp-button kp-tooltip="Delete" tooltip-placement="end"><span aria-hidden="true">🗑</span></button>

<span kp-tooltip tooltip-content="rate-help" tooltip-size="lg" tooltip-color="light">Rate</span>
<template id="rate-help"><strong>Daily rate</strong><br>Set by the central bank at 10:00.</template>

<button kp-button kp-tooltip="Press Enter to confirm" tooltip-trigger="click" tooltip-color="primary">?</button>
```

## Attributes
| Attribute | Meaning |
|---|---|
| `kp-tooltip` | The text. May be empty when `tooltip-content` is used |
| `tooltip-placement` | `top` (default), `bottom`, `start`, `end`; an unknown value means `top` |
| `tooltip-content` | Id of an element to show instead of the text: a `<template>`'s content or an element's children, copied |
| `tooltip-color` | `dark` (default), `light`, `primary`, `success`, `warning`, `danger` |
| `tooltip-size` | `sm`, `md` (default), `lg` (wider, larger text, for rich content) |
| `tooltip-arrow` | `none` hides the arrow |
| `tooltip-trigger` | `hover` (default: pointer hover and keyboard focus), `focus` (focus only), `click` (a click toggles it; a click elsewhere closes it), `manual` (only code); an unknown value means `hover` |
| `tooltip-delay` | Milliseconds before it shows on mouse hover (default 400; a missing, negative or non-numeric value means 400) |

Public: `show()`, `hide()`, `toggle()`, `isOpen`, and `trigger` (the effective trigger).

## How it works
`KpTooltip`: `attribute = 'kp-tooltip'` (any host), `observedAttributes = ['tooltip-placement', 'tooltip-content', 'tooltip-color', 'tooltip-size', 'tooltip-arrow']`.

`connected()`:
1. Creates `<div kp-tooltip-popup role="tooltip" popover="manual" hidden>` and appends it to `<body>`, not next to the host. Fills it (`#renderContent`) and copies the look (`#renderLook`).
2. Decides how it relates to the element. If the host has no readable text (text outside `aria-hidden="true"` parts), no `aria-label` and no `aria-labelledby`, the tooltip **names** it (`aria-labelledby`); otherwise it **describes** it (`aria-describedby`). The id is added with `addIdReference`.
3. Listeners (with the behavior signal). Each one reads `trigger` when it fires, so a changed `tooltip-trigger` applies at once:
   - hover trigger: `pointerenter` (mouse only) schedules show after `tooltip-delay`; `pointerleave` schedules hide after 100 ms; `pointerdown` hides; the pointer entering the popup cancels the pending hide and leaving it schedules the hide;
   - hover and focus triggers: `focusin` shows at once when the focus is keyboard focus (`:focus-visible`, on the host or a descendant; shown on every focus where the selector is unknown); `focusout` hides;
   - click trigger: `click` on the host calls `toggle()`;
   - manual: no listener acts.

`#renderContent()`: if `tooltip-content` names an element in the document, the popup gets `data-rich` and a copy of it (a `<template>`'s `content`, or the element's child nodes, cloned; a `<template>` with an empty `content` gives its child nodes, because React and Vue put a template's children there). Otherwise the popup text is the `kp-tooltip` value. `show()` does nothing when there is nothing to show (rich: no child nodes; plain: blank text).

`#renderLook()`: copies `tooltip-color`, `tooltip-size` and `tooltip-arrow` onto the popup as `color`, `size` and `arrow` (removing them when absent). The CSS reads those.

`show()`: cancels timers; does nothing if already open or empty; shows the popup with `showPopover`, positions it, and while open listens (capture) for Escape (hides) and for window `scroll` and `resize` (repositions). With the click trigger it also listens for `pointerdown` and hides when it lands outside both the host and the popup. `hide()` removes those listeners and hides the popup. `toggle()` does one or the other.

`#position()`: `placeFloating` with `align: 'center'`, `offset: 8` (6 without an arrow), flipping when there is no room (see [floating](../../../core/doc/dom/floating.md); it sets `data-placement` to the physical side). Then it measures the host and the popup and sets `--_tooltip-arrow` to where the host's middle is along the popup's side facing the host, kept at least 10px from either end.

A change of an observed attribute or of the `kp-tooltip` value updates the content or look, and repositions an open tooltip. `disconnected()` hides it, removes its id from the reference attribute (removing the attribute when empty) and removes the popup.

CSS: fixed popup, `--_tooltip-bg` and `--_tooltip-fg` (default: `--kp-color-on-surface` over `--kp-color-surface`, inverted), small font, a short fade-in. `color` sets them from the matching `--kp-color-*` and `--kp-color-on-*` tokens; `light` also gets `--kp-shadow-2`, since it would otherwise not stand out. `size` `sm` is at most 14rem, `lg` at most 28rem with larger text, both capped to the viewport. Rich content has tight blocks. The arrow is a `::before` square turned 45 degrees, in the popup's background, placed on the side given by `data-placement` at `--_tooltip-arrow`. `[hidden]` is `display: none` (the author `display` would otherwise win); `z-index: 1200` only matters without the Popover API.

## Decisions and why
- **The popup is appended to `<body>`.** An `overflow: hidden` ancestor of the host cannot clip it.
- **Describe or name, by whether the element already has a readable name.** A tooltip on a text button is extra information (description); on an icon button it is the only name, so it must label it. The check ignores `aria-hidden` parts so an icon glyph does not count as text.
- **Mouse hover waits 400 ms by default; keyboard focus shows at once.** A keyboard user has no hover and needs the text immediately; 400 ms is long enough that a pointer passing over the element shows nothing, and short enough that one resting on it doesn't wait. `tooltip-delay` changes the wait. Touch hover (`pointerType` not mouse) never shows it.
- **Hidden by Escape, `pointerdown` (hover trigger) and `focusout`; the pointer can move onto it.** This follows WCAG 1.4.13 (dismissible, hoverable, persistent); the 100 ms hide delay gives time to cross the gap.
- **It repositions on scroll and resize** while open, because positioning is fixed, and hides once its element is scrolled out of sight (`isAnchorInView`).
- **Only `:focus-visible` focus opens it.** A mouse click that focuses a button does not open it.
- **Rich content is a copy and formatting only.** The popup holds a clone of a `<template>` or element, so the original stays where it is. A tooltip holds nothing to click (doc comment), so interactive content does not belong there.
- **The behavior copies color, size and arrow onto the popup.** The popup lives in `<body>`, outside the host, so host-scoped CSS cannot style it; attributes on the popup keep the styling in plain attribute selectors.
- **The arrow points at the element's middle by measurement (`--_tooltip-arrow`), even when the popup is pushed back into the viewport.** A fixed, centered arrow would then point at the wrong place.
- **A click trigger toggles, and a click elsewhere closes it.** There is no hover or focus to close it.
- **Triggers are read when the event fires.** `tooltip-trigger` can change at runtime without reconnecting.

## Pitfalls
- The name-or-describe decision is made once at connect time; adding a label later does not switch the relation.
- Disabled elements fire no pointer events in most browsers, so no tooltip appears on them.
- Escape is handled on `document` in the capture phase but does not stop propagation, so an open dialog also sees it.
- The popup lives outside the host, so CSS selectors scoped to the host do not reach it.
- `tooltip-content` is copied when the attribute or the `kp-tooltip` value changes, not when the source element changes; ids inside the copy duplicate the original's.
- A click tooltip does not close on `focusout` or when the pointer leaves; it stays until it is toggled, clicked away from, or Escape is pressed.
- The CSS arrow rules use the `data-placement` values `top`, `bottom`, `left` and `right`, which `placeFloating` sets, not the `start` and `end` of `tooltip-placement`.

## Related
[floating](../../../core/doc/dom/floating.md) · [ids](../../../core/doc/dom/ids.md) · [button](../button/button.md) · [index](../index.md)
