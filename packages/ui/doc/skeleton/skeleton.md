# skeleton.ts
[Source (ts)](../../src/skeleton/skeleton.ts) · [Source (css)](../../src/skeleton/skeleton.css) · Package: @ketpsi-net/ui

## Purpose
`[kp-skeleton]` (`KpSkeleton`) is a group that shows its content as shimmering placeholder blocks while it is loading. Put it around a form, a card or any section. While `loading` is set, every field, button, label, heading, paragraph and image inside keeps its size and place but shows a block instead of its value. When `loading` goes away (or becomes `"false"`), the real content shows, already in place, so the page doesn't jump.

```html
<form kp-form kp-skeleton loading>
  <h3>Central cash</h3>
  <div kp-field><label>Name</label><input name="name"></div>
  <div kp-field><label>Balance</label><input kp-number name="balance"></div>
  <button kp-button type="submit">Save</button>
</form>
```
```ts
form.setAttribute('loading', 'false');                  // or removeAttribute('loading')
getBehavior(form, KpSkeleton)!.loading = true;           // back to loading
```
Angular: `<form kp-skeleton [attr.loading]="loading()">`, which writes `"true"` or `"false"`.

## How it works
`attribute = 'kp-skeleton'`, any host element, `observedAttributes = ['loading']`.

- `loading` (getter): `true` when the `loading` attribute is present and not `"false"`, so a framework can bind `"true"`/`"false"` directly. The setter adds `loading=""` or removes the attribute.
- While loading:
  - The host gets the `inert` attribute: no focus, clicks or typing reach the controls, and no hint bubble opens.
  - The host gets `aria-busy="true"`.
  - A `<span kp-skeleton-status role="status">` is placed right **before** the host (inside, `inert` would hide it from assistive technology) and visually hidden by CSS. It is made empty and filled with the locale's `text.loading` a microtask later, so screen readers announce it; a locale change rewrites it.
- When loading ends, `inert` and `aria-busy` are removed (only if the behavior added them, so an author's own stay) and the status is emptied. `disconnected()` does the same and removes the status.

CSS (`skeleton.css`, in `@layer kp.components`): the rules read the `loading` attribute (`[kp-skeleton][loading]:not([loading='false'])`), not the behavior's state, so the blocks show from the first paint, before the script runs.
- **Blocks**: `input` (not hidden), `select`, `textarea`, `button`, `[kp-button]`, `label`, `legend`, `h1`–`h6`, `p`, `img`, `[kp-list]`, `[kp-lookup-trigger]`, `[kp-file-box]`, `[kp-badge]` and anything with `kp-skeleton-item`. Each keeps its own size, place and corner radius; its text and value are transparent, its border and shadow are removed, and a gradient of `--kp-skeleton-color` with a `--kp-skeleton-highlight` shine moves across it (1.6 s, in the reading direction; still under `prefers-reduced-motion`). Hidden controls behind an enhanced box (`[data-kp-enhanced]`: a lookup's select, a file input, a list's stand-in select) are skipped.
- Text blocks (`label`, `legend`, headings, `p`) are as wide and as tall as their text (`fit-content`), also in a stretching grid or flex row.
- What is inside a block (a button's icon, a list's items, a lookup's chips, a label's switch) is `visibility: hidden`, so each block reads as one shape.
- Field hints and errors (their bubbles too), a field's prefix and suffix, and a date's calendar button are hidden; placeholders are transparent.
- Other loading signs inside are hidden too: a lookup's busy ring while its options load (`[kp-busy-ring]`), `kp-spinner`, `kp-loading` overlays.
- Material theme: a field's floating label is drawn small and fully above its box (whether or not the field has a value), so the label block and the box block don't overlap.
- An image keeps its box and shows the block instead of the picture (`object-position` moves the picture out).
- `kp-skeleton-skip` keeps an element, and everything in it, as it is.

Themes set `--kp-skeleton-color` and `--kp-skeleton-highlight` as tints of `--kp-color-on-surface` (about 9% and 17%), so the blocks fit light and dark mode. Without them the CSS uses the same mix.

## Decisions and why
- **A group, not a style per control.** Loading is usually one request for a whole form or card; one attribute on the group covers every control inside, including components added later.
- **The real controls stay in place.** They are only painted as blocks, so the layout is the final one and nothing moves when the data arrives; no second "placeholder" markup to keep in step.
- **`inert` while loading.** A value typed into a control that is about to be filled would be lost, and focus in an invisible control is confusing.
- **`loading="false"` means not loading.** Framework attribute bindings write the boolean as text.
- **The status sits before the group.** An `inert` subtree is removed from the accessibility tree, so a live region inside it would never be read.

## Pitfalls
- The status `<span>` is a sibling of the host: inside a `<tbody>` or a `<ul>` it is not valid content, so put `kp-skeleton` on the table or around the list rather than on a row container.
- Values set while loading are kept; they just aren't visible until loading ends.
- Elements not in the block list (a plain `div` with text) keep their look; mark them `kp-skeleton-item`.

## Related
[busy](../busy/busy.md) (a progress ring on one element) · [loading](../loading/loading.md) (an overlay with a spinner) · [field](../field/field.md) · [index](../index.md)
