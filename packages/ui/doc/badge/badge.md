# badge.css
[Source (css)](../../src/badge/badge.css) · Package: @ketpsi-net/ui

## Purpose
CSS-only `<span kp-badge>`: a small count or status label. No behavior class; nothing to register.

```html
<span>Cash boxes <span kp-badge>12</span></span>
<span kp-badge color="success">Active</span>
<span kp-badge color="warning" variant="soft">Pending</span>
<span kp-badge color="warning" dot aria-label="Needs review"></span>
```

## How it works
- `color`: `primary` (default), `neutral`, `success`, `warning`, `danger`; sets `--_bg` and `--_fg` from the `--kp-color-*` and `--kp-color-on-*` tokens.
- `variant="soft"`: the color's container (`--kp-color-*-container`, `--kp-color-on-*-container`) instead of the solid color, for status labels that shouldn't stand out as much as a count.
- A pill 1.25rem high, minimum 1.25rem wide, `--kp-font-size-xs`, tabular numbers so counts line up.
- `dot`: a 0.5rem circle with no padding, for text-free status marks.

## Decisions and why
- **CSS only.** A badge has no behavior; the `components` list excludes it.
- **`dot` has no text, so the meaning must come from outside.** Give it an `aria-label` or put the meaning in nearby text (CSS comment).
- **Tabular numerals.** Counts that change do not make the badge jitter (inferred from `font-variant-numeric`; not stated).

## Pitfalls
- A badge has no role; a count next to a label is read as plain text.
- A `dot` with neither label nor nearby text has no meaning for assistive technology; the author must supply it.

## Related
[alert](../alert/alert.md) · [styles](../styles.md) · [index](../index.md)
