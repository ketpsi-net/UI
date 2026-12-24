# grid.css
[Source (css)](../../src/grid/grid.css) · Package: @ketpsi/ui

## Purpose
CSS-only `kp-grid`: a layout grid for forms and pages. It has no behavior class, so it is not in `components` ([index](../index.md)); only the stylesheet is loaded.

```html
<div kp-grid gap="sm">
  <div kp-field span="12" span-md="6">…</div>
  <div kp-field span="12" span-md="6">…</div>
  <div kp-field span="full">…</div>
</div>

<div kp-grid="auto" style="--kp-grid-min: 12rem">…cards…</div>

<div kp-grid rows="2" align-items="center">
  <div span="8" row-span="2">…a tall block…</div>
  <div span="4" justify-self="end">…</div>
  <div span="4" row="2" start="9">…</div>
</div>
```

## How it works
- **`[kp-grid]`**: `display: grid` with 12 equal columns (`repeat(var(--_grid-cols), minmax(0, 1fr))`), gap `--_grid-gap` (default `--kp-space-4`), and `container: kp-grid / inline-size`.
- **`kp-grid="N"`** (1 to 12): that many columns.
- **`kp-grid="auto"`**: `repeat(auto-fill, minmax(min(var(--kp-grid-min, 16rem), 100%), 1fr))`: as many columns as fit, each at least `--kp-grid-min` wide.
- **`gap="none|xs|sm|md|lg|xl"`**: 0, `--kp-space-1`, `-2`, `-4`, `-5`, `-6`.
- **Children**: `span="1..12"` sets `grid-column-end: span N`; `span="full"` is `grid-column: 1 / -1`; `start="1..12"` sets `grid-column-start`. `kp-span` is the same as `span`.
- **Rows**: `rows="1..12"` on the grid sets `grid-template-rows: repeat(N, auto)`; children past those rows make more of the same kind. On a child, `row="1..12"` sets `grid-row-start` and `row-span="1..12"` sets `grid-row-end: span N`.
- **Alignment**: `justify-items` and `align-items` (`start|center|end|stretch`) on the grid align every child in its cell across and down; `justify-self` and `align-self` on a child override them for it. Absent, children stretch (the CSS default).
- **Breakpoints**: `span-sm`, `span-md`, `span-lg`, `span-xl` take the same values and apply when the grid is at least 36, 48, 64 or 80rem wide (`@container kp-grid (min-width: …)`). They come after `span` in the file, so the larger one wins.
- All rules are in `:where()` in `kp.components` ([styles](../styles.md)).

## Decisions and why
- **The alignment attributes use the CSS names.** A grid can itself be a child of another grid, so the grid's setting (`align-items`) and its own place (`align-self`) need different names; the CSS ones are already known.
- **Rows are sized to their content (`auto`), not equal.** A form row is as tall as its tallest field; `row-span` joins rows for a tall block such as a picture or a text area.
- **`span` sets only `grid-column-end`.** It combines with `start`: `start="3" span="4"` covers columns 3 to 6.
- **`kp-span` and `kp-size` exist for React.** React removes `span` and `size` when the value isn't a number of at least 1, so `span="full"` and `size="sm"` never reach the page. React leaves hyphenated names alone, so every component that reads `size` also reads `kp-size`, and the grid also reads `kp-span`. In HTML, Vue and Angular write either.
- **Breakpoints are container queries on the grid, not media queries on the window.** The same markup works in a dialog, a drawer or a narrow column as it does on a full page.
- **`kp-grid="auto"` uses `min(var(--kp-grid-min), 100%)`.** A grid narrower than the minimum gets one column instead of overflowing.
- **`--kp-grid-min` is set by the app, not by a theme.** It is on the list of names `themes.spec.ts` does not require a theme to define (with `--kp-toast-duration` and `--kp-data-table-height`).
- **CSS only.** A grid needs no script, like the other layout components ([layout](../layout/layout.md)). 12 columns because 12 divides into halves, thirds, quarters and sixths, the splits forms and pages use (the same choice as Bootstrap); `kp-grid="N"` changes it.

## Pitfalls
- The grid is an inline-size container, so it cannot size to its content. In a flex row give it `flex: 1` (or a width), otherwise it collapses to zero width.
- `span-*` values follow the grid's own width, not the window's. A grid inside a narrow dialog stays on `span` even on a wide screen.
- Only direct children are placed (`[kp-grid] > [span]`).
- `span`, `start`, `row`, `row-span` and `rows` values other than the listed ones do nothing.
- `row` without `start` can leave a hole: the child goes to that row, and the auto-placed children after it carry on from there.

## Related
[layout](../layout/layout.md) · [field](../field/field.md) · [styles](../styles.md) · [index](../index.md)
