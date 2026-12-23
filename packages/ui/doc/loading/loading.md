# loading.ts / loading.css
[Source (ts)](../../src/loading/loading.ts) · [Source (css)](../../src/loading/loading.css) · Package: @ketpsi/ui

## Purpose
`kp-loading="text"` on any element covers it with a spinner overlay and blocks it until the attribute is removed. `withLoading(work, target, text)` sets and removes it around a promise. On `<body>` it covers the whole window.

```html
<section kp-loading="Saving…">…</section>
```

```ts
const saved = await withLoading(api.save(cashBox), form);
await withLoading(() => reload()); // whole window
```

## How it works
### Behavior (`KpLoading`)
`attribute = 'kp-loading'`, any host. The value is the text shown; empty shows the localized `loading` text ("Loading…"), updated on locale change and on attribute change.

`connected()`:
1. If the host is not `<body>` and its computed `position` is `static`, sets `style.position = 'relative'` and remembers it.
2. If the host was not already `inert`, sets `inert` and remembers it.
3. Sets `aria-busy="true"`.
4. Appends `<div kp-loading-overlay>` with a large `kp-spinner` (`aria-hidden`) and the text span.

`disconnected()` (when the attribute is removed or the element leaves): removes the overlay and `aria-busy`, and restores only what it changed: `inert` only if it set it, `position` only if it set it.

CSS: the overlay is absolutely positioned over the host (`inset: 0`, `z-index: 10`, 70% surface color, rounded like the host, fade-in). `body > [kp-loading-overlay]` is `position: fixed` with `z-index: 1300`.

### `withLoading<T>(work, target = document.body, text = '')`
1. `ensureDefined(KpLoading)` ([ensure-defined](../internal/ensure-defined.md)).
2. Increments a per-element counter (`WeakMap`) and, if the target has no `kp-loading`, sets it to `text`, remembers that it did, and upgrades the element.
3. Awaits `work` (a promise or a function returning one) and returns its result.
4. In `finally`, decrements the counter; at 0 removes the attribute if `withLoading` set it. So the overlay is removed also when the work throws, and a `kp-loading` the page had set itself stays.

## Decisions and why
- **The overlay makes the host `inert` and `aria-busy`.** Keyboard and pointer input and assistive technology are blocked under the overlay, not only covered visually, so a user cannot submit twice or tab into a busy form.
- **It restores only what it changed.** A host that was already `inert`, or already positioned, keeps that state after loading ends.
- **`position: relative` only when the host is static.** The overlay needs a positioned parent; changing an already positioned element could break its layout.
- **On `<body>` the overlay is fixed.** It covers the viewport, not the page height, and no `position` change is made on the body.
- **Overlapping `withLoading` calls are counted.** Two requests on the same element must not remove the overlay when the first ends.
- **The overlay goes away even when the work fails.** The `finally` block; otherwise an error would lock the page.

## Pitfalls
- With `withLoading`, the text of the first call wins; later calls on the same element do not change it.
- If the author put `kp-loading` on the element by hand, `withLoading` leaves it but removes it when its own counter reaches 0.
- The overlay is a child of the host, so code that reads the host's children or `lastChild` sees it while loading.
- `inert` on the host also makes its children inert, including a dialog inside it, and a toast region if it is inside.
- Focus inside the host when the overlay appears is lost (inert); the code does not move or restore it.

## Related
[busy](../busy/busy.md) (a ring that does not block) · [spinner](../spinner/spinner.md) · [ensure-defined](../internal/ensure-defined.md) · [dialog](../dialog/dialog.md) · [index](../index.md)
