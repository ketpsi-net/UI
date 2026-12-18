# floating.ts
[Source](../../src/dom/floating.ts) · Package: @ketpsi-net/ui-core

## Purpose
Small helpers for popups that float next to another element: `placeFloating` positions one (next to an element, or next to a point through `pointAnchor`), and `showPopover` / `hidePopover` / `isPopoverOpen` show it in the browser's top layer. Used by the [lookup popup](../../../ui/doc/lookup/lookup.md), [kp-tooltip](../../../ui/doc/tooltip/tooltip.md), the [date picker](../../../ui/doc/date/date-picker.md) and the [menu](../../../ui/doc/menu/menu.md) (including its context menu); [toast](../../../ui/doc/toast/toast.md) uses `showPopover`.

```ts
placeFloating(trigger, popup, { placement: 'bottom', matchWidth: true });
showPopover(popup);
```

## How it works
### `placeFloating(anchor, floating, options?)`
`anchor` is an `Element` or a `KpVirtualAnchor` (any object with `getBoundingClientRect()`). `pointAnchor(x, y)` returns a zero-size virtual anchor at a point, for example `pointAnchor(event.clientX, event.clientY)` for a context menu. `placeFloating` and `pointAnchor` are exported with the types `KpPlaceOptions`, `KpPlacement` and `KpVirtualAnchor`.

`KpPlaceOptions`: `placement` (`top` | `bottom` | `start` | `end`, default `bottom`), `align` (`start` | `center` | `end`, default `start`), `offset` (pixels, default 4), `matchWidth` (default `false`). `KpPlacement` is the placement type.
1. Reads the anchor rect and sets the floating element to `position: fixed`, `margin: 0`, `right: auto`, `bottom: auto`. With `matchWidth` it sets `min-inline-size` to the anchor width.
2. Measures the floating element and reads the anchor's computed `direction` (a virtual anchor has no style, so the document element's direction is used).
3. Maps `start` / `end` to a physical side through that direction (`start` is `left` in LTR and `right` in RTL).
4. Checks whether the preferred side has room (the anchor edge minus the offset must fit the element). If not, and the opposite side has room, it uses the opposite side. If neither fits, it keeps the preferred side.
5. Computes `top` and `left`. For `top`/`bottom`, `align: 'start'` lines up with the anchor's start edge (right edge in RTL), `end` with its end edge (left edge in RTL), and `center` centers on the anchor. For `left`/`right`, the vertical position is the anchor top, or centered.
6. Clamps both to the viewport with a 4px margin, writes rounded pixel `left` and `top`, and sets `data-placement` to the physical side used (`top`, `bottom`, `left`, `right`), so CSS can point an arrow.

The caller calls it again on scroll and resize while the element is shown.

### `isAnchorInView(anchor)`
`true` while some of `anchor` can be seen: its box, cut to the viewport and to every ancestor whose `overflow` is not `visible` (a scrolling panel, a dialog body), is not empty. `false` for a disconnected element. A zero-size box counts as seen (the comparison is inclusive). Pickers call it on scroll: since `placeFloating` keeps a popup inside the viewport, a popup whose anchor was scrolled away would otherwise stay pinned to the window's edge, so the lookup, autocomplete, date picker and column chooser close and the tooltip hides.

### `showPopover(element)` / `hidePopover(element)` / `isPopoverOpen(element)`
- `showPopover` clears `hidden`. If the element has the `popover` attribute and the browser has the Popover API, it hides it first when already open, then calls `showPopover()`. Showing again therefore moves it to the top of the top layer, above a modal dialog opened since.
- `hidePopover` calls `hidePopover()` when it is open, then sets `hidden`.
- `isPopoverOpen` uses `:popover-open` for popover elements; otherwise (no API, or no `popover` attribute) it returns `!element.hidden`.
- Errors from the Popover API (not connected, partial support) are swallowed: the `hidden` fallback already shows or hides the element.

## Decisions and why
- **Positioning is plain JavaScript with fixed positioning.** The floating element can then live in the top layer or on `<body>` and is not clipped by an `overflow` ancestor. The reason for not using CSS anchor positioning is not stated in the code (see the [lookup doc](../../../ui/doc/lookup/lookup.md)).
- **A virtual anchor is only `getBoundingClientRect()`.** A context menu must open at the pointer, where no element exists; a one-method interface keeps `placeFloating` free of any menu knowledge.
- **`start` / `end` follow the anchor's direction.** Callers say "at the inline start" and get the right side in RTL, which the lookup and tooltip need for Persian.
- **`data-placement` reports the physical side actually used.** The flip is decided here, so CSS cannot know it otherwise.
- **Showing again re-raises the element.** The top layer is ordered by the time of showing; toasts must appear above a dialog that opened after the toast region was first shown ([toast](../../../ui/doc/toast/toast.md)).
- **A `hidden` fallback instead of an error.** Where the Popover API is missing, popups still work (they rely on a fixed `z-index` in their CSS).

## Pitfalls
- `placeFloating` measures the element: it must be shown (not `hidden`) before the call, or its size is 0. Callers show it first, then place it.
- If the element fits on neither side, it stays on the preferred side and is clamped, so it can cover the anchor.
- The viewport width uses `documentElement.clientWidth` (excludes the scrollbar); the height uses `innerHeight`.
- With a `pointAnchor`, `start` / `end` and `align: 'start'` follow the document's direction, not that of the element under the pointer.
- Nothing re-places the element on its own; scroll and resize listeners belong to the caller.

## Related
[lookup](../../../ui/doc/lookup/lookup.md) · [tooltip](../../../ui/doc/tooltip/tooltip.md) · [date-picker](../../../ui/doc/date/date-picker.md) · [menu](../../../ui/doc/menu/menu.md) · [toast](../../../ui/doc/toast/toast.md) · [index](../index.md)
