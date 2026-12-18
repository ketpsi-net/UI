# empty.css
[Source (css)](../../src/empty/empty.css) · Package: @ketpsi-net/ui

## Purpose
CSS-only `kp-empty`: what a list, table or page shows when it has nothing yet (an empty inbox, a search with no match, a failed load). An icon, a heading, a line of text and actions, centered. No behavior class; nothing to register.

```html
<div kp-empty>
  <span kp-icon="search" aria-hidden="true"></span>
  <h3>No tasks</h3>
  <p>New tasks assigned to you show here.</p>
  <button kp-button>Refresh</button>
</div>

<div kp-empty size="sm" tone="danger">
  <span kp-icon="warning" aria-hidden="true"></span>
  <h3>Couldn't load the items</h3>
  <button kp-button>Retry</button>
</div>
```

## How it works
- A centered flex column with a `--kp-space-2` gap, at least `12rem` high, in `--kp-color-on-surface-variant`.
- The **first child**, when it is a `kp-icon`, an `svg` or an `img`, is drawn `3rem` large (`--_icon`) in `--kp-color-outline`.
- A heading (`h1` to `h6`, or `strong`) is `--kp-font-size-lg`, semi-bold, in `--kp-color-on-surface`. A `p` is `--kp-font-size-sm` and at most `36ch` wide.
- **Actions:** a direct child `button`, `a`, `[kp-toolbar]`, or a last `div` that is not the only child gets `--kp-space-3` above it; such a `div` is a wrapping, centered row for several buttons.
- `size="sm"`: tighter (icon `2rem`, no minimum height, smaller padding and heading), for a table cell or a panel.
- `tone="danger"` or `tone="warning"`: the icon takes `--kp-color-danger` or `--kp-color-warning`, for an error or warning state with a Retry button.
- A `kp-empty` that is the only child of a `td` has a minimum height of `8rem`.
- In `@layer kp.components`, selectors in `:where()`, only `--kp-*` tokens, logical properties.

## Decisions and why
- **Tones share the layout of the empty state.** The file's comment: so the empty, loading and error states of a list look like one family, and a failed load is the same element with another `tone` plus a Retry button.
- **CSS only.** Nothing changes after the page is drawn, like [divider](../divider/divider.md); the content is the app's own markup, so no text comes from the locale.
- **The icon is found by position (`:first-child`), not by a class.** The structure stays plain HTML; the reason for this choice is not stated beyond the comment's "the first icon or image is drawn large and soft".

## Pitfalls
- Only the first child is the large icon; an icon later in the element is styled as ordinary content.
- Mark the icon `aria-hidden="true"` yourself; the CSS adds no ARIA. The element has no `role`, so give a status that changes (a failed load) a live region of your own.
- A last `div` that is not the only child is treated as the actions row, so a text `div` in that place gets button spacing and centered flex layout.

## Related
[divider](../divider/divider.md) · [alert](../alert/alert.md) · [skeleton](../skeleton/skeleton.md) · [icon](../icon/icon.md) · [data-table](../data-table/data-table.md) · [styles](../styles.md) · [index](../index.md)
