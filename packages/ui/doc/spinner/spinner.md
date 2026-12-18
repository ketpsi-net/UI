# spinner.ts / spinner.css
[Source (ts)](../../src/spinner/spinner.ts) · [Source (css)](../../src/spinner/spinner.css) · Package: @ketpsi-net/ui

## Purpose
`<span kp-spinner>` is an indeterminate busy indicator: a ring that turns, in the primary color (`--kp-color-primary`); inside a button it takes the button's text color, and a `color` on the spinner changes it. Used on its own and inside the [loading overlay](../loading/loading.md).

```html
<span kp-spinner></span>
<span kp-spinner size="lg" aria-label="Saving"></span>
<span kp-spinner size="sm" aria-hidden="true"></span> Saving…
```

## How it works
`KpSpinner`: `attribute = 'kp-spinner'`, any host. `size`: `sm` (1rem), `md` (1.5rem, default), `lg` (2.5rem), handled in CSS.

`connected()`:
1. With `aria-hidden="true"` it does nothing (decorative).
2. Otherwise it sets `role="progressbar"` unless the host already has a role.
3. If there is no `aria-label` and no `aria-labelledby`, it sets `aria-label` to the localized `loading` text ("Loading…") and follows locale changes.

`disconnected()` removes the `role` and `aria-label` it set itself.

CSS: a bordered circle (`border-block-start-color: currentColor`, the rest 20% of it) rotating with `kp-spin`; the animation is slower under `prefers-reduced-motion`.

## Decisions and why
- **A progressbar role with a localized name.** A spinning ring means nothing to a screen reader; an indeterminate `progressbar` named "Loading…" does.
- **`aria-hidden` and own labels are respected.** When nearby text already says "Saving…", the author hides the spinner so it is not announced twice; an own `aria-label` wins over the default.
- **It removes only what it added.** A role or label set by the author stays.
- **The ring is drawn in `currentColor`, which defaults to the primary color.** A loading indicator in the text color looks black on a light page; the primary color marks it as activity. `color` on the spinner (or on a parent, with `color: inherit` on the spinner) changes it, and inside a button it inherits the button's text, since primary would vanish on a primary button.

## Pitfalls
- The label is not live: adding a spinner does not announce anything by itself.
- `KpButton` has its own spinner (`kp-button-spinner`, [button](../button/button.md)), not this one.

## Related
[loading](../loading/loading.md) · [progress](../progress/progress.md) · [index](../index.md)
