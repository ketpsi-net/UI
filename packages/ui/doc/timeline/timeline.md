# timeline.css
[Source (css)](../../src/timeline/timeline.css) · Package: @ketpsi-net/ui

## Purpose
CSS-only `<ol kp-timeline>`: events or steps on a vertical line, such as a refund's steps, a reservation's history or a cheque's status changes (PrimeNG's `p-timeline`). No behavior class; nothing to register.

```html
<ol kp-timeline aria-label="مراحل استرداد">
  <li color="success">
    <span kp-timeline-marker><span kp-icon="check"></span></span>
    <strong>ثبت درخواست</strong>
    <small>۱۴۰۳/۰۵/۱۰</small>
  </li>
  <li aria-current="step">
    <span kp-timeline-marker>۳</span>
    <strong>تأیید مالی</strong>
  </li>
  <li><span kp-timeline-marker>۴</span><strong>واریز به حساب</strong></li>
</ol>

<ol kp-timeline aria-label="تاریخچه چک">
  <li color="danger">
    <time kp-timeline-opposite datetime="2024-08-08T13:40">۱۴۰۳/۰۵/۱۸ ۱۳:۴۰</time>
    <article kp-card><strong>برگشت</strong> — کسری موجودی</article>
  </li>
</ol>
```

## How it works
- Each `<li>` is one event. Its children go into three columns of the list's grid: a `[kp-timeline-opposite]` child on the far side of the line (usually the time), a `[kp-timeline-marker]` child on the line, and every other child in the content column, one under another.
- The items use `subgrid`, so the line and the opposite column line up across items. The opposite column takes the width of its widest text; a list without opposite parts has no such column.
- **The line** is the item's `::before`, placed in the marker column. It runs from this item's marker to the next item's, starting at the first marker and ending at the last one; a single item has no line.
- **The marker:** without a `[kp-timeline-marker]`, the item's `::after` is a 0.75rem dot on the first line of text. A `[kp-timeline-marker]` replaces it with a 2rem circle for an icon, a number or a letter.
- `color` on the `<li>`: `primary` (default), `neutral`, `success`, `warning`, `danger`, for the dot or marker and its text color.
- `aria-current` on an `<li>` (any value but `false`, e.g. `step`) marks the current step. Its marker gets a ring in its color; the items after it get the surface-variant color with an outlined dot, and the line from the current step on is dashed.

## Tokens
`--kp-color-outline` (line), `--kp-color-primary` and the other `--kp-color-*` / `--kp-color-on-*` pairs (markers), `--kp-color-surface-variant` / `--kp-color-on-surface-variant` (steps not reached, opposite text), `--kp-border-width`, `--kp-space-3` (between columns), `--kp-space-5` (between items), `--kp-font-size-sm`, `--kp-font-weight-medium`.

## Decisions and why
- **CSS only, on a native `<ol>`.** A timeline is an ordered list; screen readers announce it as one with its item count, and the markup works the same in plain HTML and Angular `@for`.
- **Content is the author's.** A card, a badge, a small table of changes: whatever goes in the item is laid out in the content column, so nothing has to be passed through options.
- **The current step is `aria-current`.** The attribute screen readers already know marks the step, and the look follows from it, so progress needs no extra attributes.

## Pitfalls
- The line is drawn inside each item, so a `row-gap` on the list breaks it into pieces. Space items with padding inside them instead (they already have `--kp-space-5` below them).
- An item's dot sits on the first line of its text; in a card with padding, it lines up with the card's top edge, not with its title.
- Only vertical timelines; there's no horizontal layout.

## Related
[badge](../badge/badge.md) · [card](../layout/layout.md) · [icon](../icon/icon.md) · [styles](../styles.md) · [index](../index.md)
