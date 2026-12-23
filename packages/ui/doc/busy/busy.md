# busy.ts / busy.css
[Source (ts)](../../src/busy/busy.ts) · [Source (css)](../../src/busy/busy.css) · Package: @ketpsi/ui

## Purpose
`kp-busy` on any element draws a progress line around its border: a card, a button, an input, a select, a lookup trigger. An empty value runs a short segment around the element without end; a number from 0 to 100 fills the border that far. While busy the element can't be used: it is disabled (form controls) or `inert` (anything else) until the ring goes; `kp-busy-interactive` keeps it usable. Unlike [kp-loading](../loading/loading.md), nothing is covered. `kp-lookup` and `kp-autocomplete` turn it on by themselves while they load (and stay usable), and while the app sets `loading` on them; so does a `loading` [kp-button](../button/button.md). `markBusy` and `withBusy` set it from code.

```html
<article kp-card kp-busy>…</article>
<button kp-button kp-busy="40">Uploading</button>
```

```ts
const cashBoxes = await withBusy(api.cashBoxes(), card);
const release = markBusy(input); // later: release()
```

## How it works
### Behavior (`KpBusy`)
`attribute = 'kp-busy'`, any host. `value` is `null` for an empty or non-numeric attribute, otherwise the number clamped to 0..100.

`connected()`:
1. Picks the box the user sees: for an enhanced control (`[data-kp-enhanced]`) the box after it, a [kp-lookup](../lookup/lookup.md)'s `kp-lookup-trigger` button or a [kp-file](../file/file.md)'s `kp-file-box`, otherwise the host.
2. Sets `aria-busy="true"` on the host unless it already has one (and remembers that it did).
3. Unless the host has `kp-busy-interactive`, blocks it: a `button`, `input`, `select`, `textarea` or `fieldset` gets `disabled = true`, any other element `inert = true` and `data-kp-busy-blocked`, which gives it the disabled look (`--kp-state-disabled-opacity`, faded in after 150 ms like the ring). One already disabled or inert is left alone, and only what it set is undone in `disconnected()`.
4. Stops here for `<body>`, `<html>` or an element without a parent (no ring).
5. If the parent's computed `position` is `static`, sets `style.position = 'relative'` and remembers it.
6. Creates `<span kp-busy-ring aria-hidden="true">` with an `<svg>` of two `<rect>` elements (`data-part="track"` and `"bar"`, both `pathLength="100"`) and inserts it right after the box, in the parent.
7. Renders, measures, and measures again with a `ResizeObserver` on the box and its parent and on window `resize`.

`attributeChanged()` renders again: `data-indeterminate` on the ring when `value` is `null`, otherwise the bar's `stroke-dasharray` is `<value> 100`.

Measuring: the ring is absolutely positioned in the parent's coordinates (the box's border rectangle plus the parent's scroll and border offsets) and is 3px bigger on every side. The rectangles' `rx` is the box's `border-start-start-radius` (or top-left) plus 3px, at most half the width or height.

`disconnected()` gives back `disabled` or `inert` if it set them, removes the ring, restores the parent's `position` only if it set it, and removes `aria-busy` only if it set it.

CSS: the ring is `pointer-events: none`, `z-index: 2`, and fades in with a 150 ms delay. The track is 18% primary, the bar primary, 2px, `vector-effect: non-scaling-stroke`. The indeterminate bar is a 22-unit dash running with `stroke-dashoffset`, 1.6 s linear. Under `prefers-reduced-motion: reduce` the dash runs slower (3.2 s), and the progress transition is off. In RTL the SVG is mirrored (`scale: -1 1`).

### `markBusy(element, options?): () => void`
Counts owners in a `WeakMap`. The first call sets `kp-busy=""` on the element (with `{ interactive: true }` also `kp-busy-interactive`, removed again with the ring unless the page had set it); the returned function (safe to call twice) decrements, and at 0 removes the attribute. If the element already has a `kp-busy` that `markBusy` did not set, it changes nothing and returns a no-op.

### `withBusy<T>(work, element, options?)`
Calls `markBusy`, awaits the promise (or the function's promise), returns its result, and releases in `finally`, so the ring goes away when the work throws. It does not call `ensureDefined`: the app must have registered `KpBusy` (through `kpComponents`).

### Where it is used
- `KpLookup` calls `markBusy(host, { interactive: true })` around each load, released in `finally`; on an enhanced lookup the ring is around the trigger ([lookup](../lookup/lookup.md)).
- `KpAutocomplete` calls `markBusy(host, { interactive: true })` around a `server-search` load ([autocomplete](../autocomplete/autocomplete.md)).
- `field.css`: the adorned-field grid rule skips `[kp-busy-ring]`, so the ring does not become a full-width grid row ([adornments](../field/adornments.md)).

## Decisions and why
- **The ring is an SVG `rect` with `pathLength="100"`.** The progress is then the dash length in percent, whatever the element's size, and the line follows the corner radius.
- **It is placed in the element's parent, not inside the element.** It also works on `input`, `select` and `img`, which cannot hold children.
- **It runs 3px outside the border.** It shows on filled buttons and on colored borders, where a ring on the border would disappear.
- **The parent gets `position: relative` when it is static, and is restored afterwards.** The ring is positioned in the parent's coordinates; an already positioned parent is left alone so its layout does not change.
- **It is measured with a `ResizeObserver` and on window resize.** The ring is a separate element and cannot follow the target's size by itself.
- **It blocks the element by default, without covering it.** A card or button that is loading should not take clicks or a second submit, but stays readable (unlike `kp-loading`, which covers it). Form controls get `disabled`, which they show; other elements `inert`. A lookup or autocomplete that searches while the user types stays usable through `kp-busy-interactive`. It sets `aria-busy`.
- **It fades in after 150 ms.** Quick loads never flash.
- **Progress starts at the top of the start side and is mirrored in RTL**, so it runs in the reading direction of the page.
- **Reduced motion slows the bar down instead of stopping it.** A ring that only fades in and out reads as blinking, not as loading; the spinner, the button spinner and the indeterminate progress bar also keep moving, slower.
- **`markBusy` is counted and leaves an authored `kp-busy` alone.** Overlapping loads must not remove the ring early, and a page that set the attribute itself keeps control of it.

## Pitfalls
- The ring is a sibling of the target, so code that reads the parent's children or `nextElementSibling` sees it while busy.
- A ring measured before fonts, images or styles settle can be off until the target or parent is resized; the observer then corrects it.
- `kp-busy` on `<body>` or `<html>` only sets `aria-busy` (no ring).
- A parent with `overflow: hidden` clips the 3px outside the border.
- `withBusy` does not define the behavior; without `KpBusy` registered only the attribute is set.
- With an authored `kp-busy` on a lookup or autocomplete that also loads, `markBusy` does nothing and your attribute stays.

## Related
[loading](../loading/loading.md) · [lookup](../lookup/lookup.md) · [autocomplete](../autocomplete/autocomplete.md) · [adornments](../field/adornments.md) · [layout](../layout/layout.md) · [index](../index.md)
