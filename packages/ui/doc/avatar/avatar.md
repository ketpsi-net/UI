# avatar.ts / avatar.css
[Source](../../src/avatar/avatar.ts) · [Styles](../../src/avatar/avatar.css) · Package: @ketpsi-net/ui

## Purpose
`kp-avatar`: a person's or a company's picture in a circle, with initials when there is no picture (PrimeNG's `p-avatar`). Use it for user pictures, company logos and document thumbnails in table cells and detail pages.

```html
<span kp-avatar name="مریم احمدی"></span>
<span kp-avatar name="بانک ملت" size="xl"><img src="/logos/mellat.png" alt=""></span>
<span kp-avatar color="success">۱۲</span>
```

## How it works
- `KpAvatar`, `attribute = 'kp-avatar'`, any host element; `observedAttributes = ['name', 'color']`.
- **Picture:** an `<img>` inside. The host has `data-fallback` until the picture loads, when the image has no `src`, and after an `error`; CSS then hides the image and shows the fallback. `load` and `error` are caught on the host in the capture phase (they don't bubble). A picture that loaded before the behavior looked (from the cache) counts as loaded. A MutationObserver follows images added or removed, `src` changes (a new source waits for its own `load`) and text changes.
- **Fallback, in this order:** the avatar's own text (`data-text` on the host); the initials of `name` in a `span[kp-avatar-initials][aria-hidden]`; a person outline (a CSS mask).
- `initialsOf(name)` (exported): the first letter of each of the first two words, upper-cased, joined by a zero-width non-joiner so Persian letters don't join into a word: `مریم احمدی` → `م‌ا`, `Jane Doe` → `J‌D`.
- **Name:** when the host has no `aria-label` of its own, it gets `aria-label` from `name` and `role="img"` (unless it has a role). Both are removed when `name` goes and on disconnect.
- **Color:** `color` = `primary`, `success`, `warning`, `danger` or `neutral` (container colors). Without it, a `name` picks one from a hash of the name (`data-color`), so the same person always gets the same color.
- **CSS:** `size` = `sm` (1.75rem), `md` (2.5rem, default), `lg` (3.25rem) or `xl` (4.5rem); text is 40% of the size. `shape="square"` uses `--kp-radius-surface` instead of a circle. The picture covers the shape (`object-fit: cover`). A loaded picture hides the avatar's own text.
- `disconnected()` removes the initials and every attribute the behavior added.

## Decisions and why
- **The picture is an `<img>` the author writes.** In Angular it binds as usual (`[src]="provider.logoUrl"`), and `alt`, `loading` or `referrerpolicy` stay in the author's hands.
- **Fallback until loaded.** A broken logo URL never shows the browser's broken-image icon, and the initials hold the place while a slow picture loads.
- **Name-based color.** Avatars in a list are told apart at a glance, and the color doesn't change between visits or pages.
- **The person outline is drawn in CSS.** It doesn't depend on the icon set an app has registered.

## Pitfalls
- Give the image `alt=""` when `name` is set: the avatar is already named, and children of `role="img"` aren't read.
- An avatar inside a button or link is named by its `aria-label` too; give the button its own name if the avatar isn't all it shows.

## Related
[badge](../badge/badge.md) · [icon](../icon/icon.md) · [styles](../styles.md) · [index](../index.md)
