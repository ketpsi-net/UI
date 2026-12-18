# autosize.ts / autosize.css
[Source](../../src/autosize/autosize.ts) · [Styles](../../src/autosize/autosize.css) · Package: @ketpsi-net/ui

## Purpose
`kp-autosize` makes a textarea's height follow its text. `rows` is the minimum, `max-rows` the maximum.

```html
<div kp-field>
  <label>Notes</label>
  <textarea kp-autosize rows="2" max-rows="8"></textarea>
</div>
```

## How it works
`KpAutosize` (`hosts`: `textarea`):
- **Native:** where `CSS.supports('field-sizing', 'content')` is true (`KpAutosize.native`), the CSS (`field-sizing: content`) does all the work. The behavior only copies `max-rows` to `--_max-rows` (and follows later changes with a `MutationObserver`).
- **Script:** elsewhere the behavior marks the element `data-kp-autosize-script` (CSS: `field-sizing: fixed`) and `resize()` sets `block-size` to `scrollHeight` plus the borders, after setting it to `auto` first. It runs on `input`, when code assigns `value` (`observeProperty`), after a form reset (`onFormReset`), when `max-rows` changes and when the width changes (a `ResizeObserver` that looks only at the width, so setting the height cannot loop).
- **Minimum:** `rows` is the minimum in both modes (`block-size: auto` gives `rows` lines; `kp-field` also keeps its own `min-block-size`).
- **Maximum:** `max-rows` becomes `max-block-size` (`N` lines via `1lh`, plus block padding and borders); past it the textarea scrolls (`overflow-y: auto`; in script mode the script switches it on only when needed, so no scrollbar flashes).
- `disconnected()` removes what the script set.

## Styles
In `@layer kp.components`: `field-sizing: content`, `resize: none` and `overflow-y: auto` on `textarea[kp-autosize]`; the `max-block-size` rule when `max-rows` is set.

## Decisions and why
- **Manual resize is off.** A height the user drags would fight the content-driven height; the textarea grows and shrinks by itself instead.
- **`max-block-size` assumes `--kp-space-2` block padding,** which `kp-field` gives textareas in every theme. Outside a field with other padding the maximum is a little off; set `max-block-size` yourself then.
- **No theme changes needed.** `kp-field` and the themes only set `min-block-size` and `resize` on textareas, never `block-size`; the `resize` rule needs this file to load after the field styles (it does in `styles.css`).

## Pitfalls
- Script mode needs the textarea to be laid out (not `display: none`) to measure; it resizes when its width changes, which includes becoming visible.
- A fixed `block-size` or `height` set by you wins over the autosize in native mode.

## Related
[field](../field/field.md) · [index](../index.md)
