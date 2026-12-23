# range-slider.ts / range-slider.css
[Source (ts)](../../src/range-slider/range-slider.ts) · [Source (css)](../../src/range-slider/range-slider.css) · Package: @ketpsi/ui

## Purpose
`<div kp-range-slider>` (or `<fieldset kp-range-slider>`) is a from–to range with two thumbs on one track, for filters such as an amount, a price or a number of days (PrimeNG's `p-slider` with `range`). It holds two native `<input type="range">`, the low end first, so forms, keyboard use, `required`, reset and framework bindings work as for any range input, and each end keeps its own `name`.

```html
<div kp-field>
  <label id="amount-label">Amount</label>
  <div kp-range-slider min="0" max="1000" step="50" show-value ticks aria-labelledby="amount-label">
    <input type="range" name="amountFrom" value="200">
    <input type="range" name="amountTo" value="800">
  </div>
</div>
```

A submitted form gets `amountFrom=200&amountTo=800`. In Angular each input takes its own `formControlName`; Angular's range value accessor gives numbers.

## How it works
`KpRangeSlider`: `attribute = 'kp-range-slider'`, `hosts = ['div', 'fieldset']`, `observedAttributes = ['min', 'max', 'step', 'min-gap', 'show-value', 'ticks', 'tick-labels', 'hover-value', 'disabled']`. It works on the first two `input[type="range"]` children of the host; with fewer it does nothing.

| Host attribute | Effect |
|---|---|
| `min`, `max`, `step` | Copied to both inputs. Without them the inputs keep their own (0, 100 and 1 by default) |
| `min-gap` | The smallest distance between the two values, in value units (default 0: the thumbs may meet) |
| `show-value` | A bubble over each thumb shows its value while the slider is hovered, or a thumb is dragged or focused from the keyboard |
| `ticks` | Marks at every `step`, when there are 1 to 50 steps |
| `tick-labels` | The values under the track, at every step that fits (round steps when they don't all fit), with `margin-block-end: 1.25rem` for them. As in [kp-slider](../slider/slider.md) |
| `hover-value` | A tooltip with the step value under the mouse, where a press would move a thumb, while it moves over the slider. As in [kp-slider](../slider/slider.md) |
| `disabled` | Disables both inputs. A `<fieldset kp-range-slider disabled>` does it natively |

Getters: `inputs` (the two inputs, low end first, or `undefined`) and `values` (the two values as numbers).

`connected()`:
- Gives a `div` host `role="group"` (a `fieldset` is a group already), so a label on the host, such as `aria-labelledby` pointing at the field's label, names the pair.
- Copies `min`, `max` and `step`. An input without a `value` attribute gets one: the low input starts at `min` and the high input at `max` (a range input would otherwise start in the middle), which is also what a form reset goes back to. An input whose `value` was cut to its own 0–100 before the host's `min` and `max` arrived is set from its `value` attribute again.
- Names each thumb with the locale texts `rangeStart` and `rangeEnd` (`Minimum` / `Maximum`, `کمینه` / `بیشینه`) unless the app set `aria-label` or `aria-labelledby` on it, and renames them when the locale changes. A `<label>` pointing at the first input doesn't stop this, because `kp-field` points its label at the first input and that label names the group.
- Renders again on `input` and `change`, on a form reset (next tick), when code assigns `.value` to either input (`observeProperty`) and on locale change. A `ResizeObserver` places the bubbles again.

Keeping the thumbs apart: on `input` from one thumb, if `high - low < min-gap`, the thumb that moved is stopped at the other's value plus or minus the gap. When the step doesn't let the gap fit exactly, the other thumb gives way. A new `min-gap` or `min`/`max` moves the low thumb.

`#render()` sets `--_range-from` and `--_range-to` on the host (each value's position in `min..max` as a percentage), `data-ticks` and `--_range-ticks`, and writes each value to its bubble in the digits of the slider's place (`toLocalDigits` with `digitsFor`). When both thumbs sit on one spot in the upper half of the track, the low input gets `data-above` and is drawn on top, so it can still be moved down; otherwise the high thumb is on top.

Pressing the track (not a thumb) moves the nearer thumb there, focuses it without a focus ring, and keeps moving it with the pointer until it is released (pointer capture on the host); `input` events fire on the way and `change` at the end. With both thumbs on one spot, the side of the press decides. Pressing a thumb is the input's own drag.

CSS: the host is a one-cell grid. Its `::before` is the track, inset by half a thumb on each side so the fill's ends sit under the thumbs' middles, filled from `--_range-from` to `--_range-to` (`--_range-direction` is `to left` in RTL). Both inputs fill the cell, are transparent and take no pointer events; only their thumbs (`::-webkit-slider-thumb`, `::-moz-range-thumb`, `pointer-events: auto`) take the pointer. Thumbs, halos, the focus ring, ticks and the disabled look match `kp-slider`. Themes may change `--_range-thumb` and `--_range-track`. The bubbles use the `[kp-slider-value]` styles of `kp-slider`.

`disconnected()` removes the bubbles, the scale and the hint, the thumb names it set, `--_range-from`, `--_range-to`, `--_range-ticks` and `data-ticks`.

## Decisions and why
- **Two native range inputs, not one custom widget.** Each end has its own name, value, keyboard (arrows, Page Up/Down, Home/End), screen reader announcement and form binding, so nothing new is needed in forms or Angular.
- **The inputs are stacked and only the thumbs take the pointer.** Otherwise the top input would catch every press and the other thumb couldn't be dragged.
- **The track is drawn by the host.** Each input's own track would show only one end of the fill.
- **The low thumb comes on top when the thumbs meet in the upper half.** At the top end only the low thumb can move, and it would be hidden under the high one.
- **Pressing the track moves the nearer thumb**, as a single slider moves its thumb, because with stacked inputs the press would otherwise do nothing.
- **The thumbs are named for their end in the locale.** Two sliders with one name can't be told apart by a screen reader; the group carries the field's label.

## Pitfalls
- The low end must be the first input. Values written the other way round are swapped into order by the gap rule only after the first move.
- The bubbles are placed by measuring, so a slider that is `display: none` when connected gets correct bubbles only after its next resize or value change.
- Without a label on the host (`aria-labelledby`, `aria-label`, or a fieldset's `<legend>`), screen readers hear only "Minimum" and "Maximum".
- With a `step` that does not divide `max - min`, the last tick is not at the end.
