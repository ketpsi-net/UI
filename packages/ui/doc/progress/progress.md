# progress.css
[Source (css)](../../src/progress/progress.css) · Package: @ketpsi-net/ui

## Purpose
CSS-only `<progress kp-progress>`: the native progress bar, styled. There is no behavior class and nothing to register.

```html
<progress kp-progress value="35" max="100"></progress>
<progress kp-progress color="success" value="80" max="100"></progress>
<progress kp-progress></progress> <!-- indeterminate -->
```

## How it works
- `color`: `primary` (default), `success`, `warning`, `danger`, `neutral`; it sets the private `--_tone`.
- A bar is full width, 0.375rem high, rounded, with `--kp-color-surface-variant` as track. Vendor pseudo-elements (`::-webkit-progress-bar`, `::-webkit-progress-value`, `::-moz-progress-bar`) draw the track and the value; the value width animates with `--kp-motion-medium`.
- Without `value` (`:indeterminate`) a 40%-wide gradient stripe sweeps across with `kp-progress-sweep`. The browser's own bar is made transparent for this state.
- In RTL (`:dir(rtl)`) the animation runs in reverse, so the sweep follows the reading direction.
- Under `prefers-reduced-motion` the sweep is slower.

## Decisions and why
- **A native `<progress>`.** It keeps `role=progressbar`, `value`/`max` and the accessible value for free; only the look is added.
- **The indeterminate sweep follows RTL.** The gradient uses a physical `to right` and `background-position`, so reversing the animation is how the direction is kept.
- **CSS only.** Nothing needs script, so no registration is needed (the `components` list excludes it).

## Pitfalls
- The bar has no accessible name; label it (`aria-label` or a `<label>`) like any `<progress>`.
- The sweep uses physical background positions on purpose; they are the exception to the logical-properties rule.

## Related
[spinner](../spinner/spinner.md) · [styles](../styles.md) · [index](../index.md)
