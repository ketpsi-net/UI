# divider.css
[Source (css)](../../src/divider/divider.css) · Package: @ketpsi-net/ui

## Purpose
CSS-only `kp-divider`: a line between parts of a page, with an optional label (PrimeNG's `p-divider`). It can separate two side-by-side panels (vertical) or open a "results" part (dotted, with a label). No behavior class; nothing to register.

```html
<hr kp-divider>
<div kp-divider align="start" variant="dotted"><b>نتایج</b></div>
<div class="row">
  <section>…</section>
  <hr kp-divider orientation="vertical" aria-orientation="vertical">
  <section>…</section>
</div>
```

## How it works
- The line is the element's `::before` and `::after`, one on each side of the label; a divider with no content (`:empty`) shows them as one unbroken line.
- `align`: `start` or `end` puts the label near that edge (the line on that side is `--kp-space-4` long); the default centers it.
- `variant`: `dashed` or `dotted`; the default line is solid.
- `orientation="vertical"`: a vertical line, stretched to the height of the flex row it sits in, with `--kp-space-3` on both sides. A label then sits between two vertical lines.
- The label text uses `--kp-color-on-surface-variant` and `--kp-font-size-sm`; the line is `--kp-border-width` of `--kp-color-outline`. A horizontal divider has `--kp-space-4` above and below.

## Decisions and why
- **`<hr>` when there's no label.** It is the native separator: screen readers announce it as one, with no extra attributes. An `<hr>` can't hold content, so a labelled divider is a `<div>`, whose label is read as ordinary text.
- **CSS only.** Nothing changes after the page is drawn.

## Pitfalls
- A vertical `<hr>` is still announced as a horizontal separator unless it has `aria-orientation="vertical"`.
- A vertical divider needs a flex row around it to get its height; elsewhere it is only `1em` tall.
- Whitespace inside a `<div kp-divider>` with no label makes it non-empty, which leaves a gap in the middle of the line. Use `<hr>` for a plain line.

## Related
[timeline](../timeline/timeline.md) · [layout](../layout/layout.md) · [styles](../styles.md) · [index](../index.md)
