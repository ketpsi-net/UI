# slider.ts / slider.css
[Source (ts)](../../src/slider/slider.ts) · [Source (css)](../../src/slider/slider.css) · Package: @ketpsi/ui

## Purpose
`<input type="range" kp-slider>` is a themed slider. The input stays the native control, so keyboard use, forms, `min`, `max`, `step`, `disabled` and `value` work as usual. The behavior adds the filled track, an optional value bubble, tick marks and `<output>` support.

```html
<div kp-field>
  <label for="share">Share</label>
  <input type="range" kp-slider id="share" name="share" min="0" max="100" step="10" show-value ticks>
  <output for="share"></output>
</div>
```

## How it works
`KpSlider`: `attribute = 'kp-slider'`, `hosts = ['input']`, `observedAttributes = ['min', 'max', 'step', 'value', 'show-value', 'ticks', 'tick-labels', 'hover-value']`.

`connected()` renders again on `input` and `change`, on the form's `reset` (next tick, because a reset fires no input event), on locale change, and when code assigns `input.value` (`observeProperty`, see [observe-property](../../../core/doc/dom/observe-property.md)). A `ResizeObserver` on the input places the bubble again. Attribute changes after connect update the slider.

`#render()`:
1. Sets `--_slider-fill` on the input to the value's position in `min..max` as a percentage (min defaults to 0, max to 100; a step of 0 or less means 1).
2. Ticks: when `ticks` is set and `(max - min) / step` is between 1 and 50, sets `data-ticks` and `--_slider-ticks` (the number of steps); otherwise removes both.
3. Writes the value in the digits of the slider's place (`toLocalDigits` with `digitsFor`: a `digits` attribute here or above, else the locale's) to the bubble and to every `<output for="…">` whose `for` list contains the input's `id`.
4. Places the bubble.

`show-value` adds `<span kp-slider-value aria-hidden="true">` after the input, in its parent (made `position: relative` when static, restored on removal). It is positioned over the thumb: the thumb's middle runs from half a thumb in to half a thumb before the end (the thumb size comes from `--_slider-thumb` in `px`, `rem` or `em`, default 16px), mirrored when the input's `direction` is rtl. CSS shows it on hover, drag (`:active`) and keyboard focus (`:focus-visible`), not when disabled.

The two value marks are shared with [kp-range-slider](../range-slider/range-slider.md) (`slider/scale.ts`, [scale.ts](../../src/slider/scale.ts)):

- **`tick-labels`**: `<span kp-slider-scale aria-hidden="true">` under the track holds one label per step that fits. When not every step fits (each label needs the widest of min and max at about 7px a digit, plus 12px), every 2nd, 5th, 10th, 20th, 25th, 50th … step is labelled, so the labels land on round values; the maximum gets its own label when it is not one of them and there is room. Steps past `max` are never labelled (a range input can't reach them). Labels use the step's decimals and the page's digits, in the input's direction. The slider gets `margin-block-end: 1.25rem` for them. Works for any number of steps, unlike `ticks` (at most 50).
- **`hover-value`**: `<span kp-slider-hint aria-hidden="true">` (styled like the bubble) shows, while a mouse or pen moves over the slider, the step value a click there would give, over that spot. It hides when the pointer leaves; touch doesn't show it.

The input's value already reaches assistive technology, so both marks are hidden from it.

The bubble, scale and hint live in the input's parent (an input can't hold children), which is `position: relative` while any of them is there, when it was static.

`disconnected()` removes the bubble, scale and hint, `--_slider-fill`, `--_slider-ticks` and `data-ticks`.

CSS: the thumb and track are styled for WebKit and Blink (`::-webkit-slider-*`) and for Firefox (`::-moz-range-*`). The WebKit track is a gradient up to `--_slider-fill`, with `--_slider-direction` set to `to left` in RTL; Firefox uses `::-moz-range-progress`. Themes may change `--_slider-thumb` and `--_slider-track`. Ticks are a repeating gradient under the track. Hover and pressed add a halo from `--kp-state-hover` and `--kp-state-pressed`; focus-visible adds a ring of `--kp-focus-ring-width`. Disabled uses the neutral color and 0.55 opacity.

## Decisions and why
- **The native `input type="range"` is kept.** Keyboard, forms, validation, assistive technology and framework bindings come for free ([roadmap](../../../../docs/roadmap.md) design rules).
- **The fill is a CSS variable set by the behavior.** The WebKit track cannot style the part before the thumb, so the value's position is passed as `--_slider-fill`; it is correct in RTL through `--_slider-direction`.
- **It follows code assignments to `.value`** with `observeProperty`, because setting `value` fires no event and the fill would be stale.
- **The bubble has `aria-hidden`.** The input already announces its value (code comment).
- **Ticks stop at 50 steps.** Past that they would be a solid line (code comment).
- **`<output for>` gets the value in the locale's digits**, so a Persian page shows Persian digits.
- **`input[type=range]` is excluded from the text-control rules of `kp-field`** (`field.css`, and the Bootstrap, Material and Fluent theme rules). The box, border and height of a text field would otherwise break the slider.

## Pitfalls
- Only `input` hosts work; other elements log a registry warning.
- The bubble is a sibling of the input and is placed by measuring, so a slider that is `display: none` when connected gets a correct bubble only after its next resize or value change.
- An input without a parent element gets no bubble.
- With a `step` that does not divide `max - min`, the last tick is not at the end.
- Only `<output>` elements in the document (`document.querySelectorAll`) are updated, not those inside a shadow root.

## Related
[field](../field/field.md) · [number](../number/number.md) · [observe-property](../../../core/doc/dom/observe-property.md) · [styles](../styles.md) · [index](../index.md)
