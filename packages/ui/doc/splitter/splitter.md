# splitter.ts / splitter.css
[Source (ts)](../../src/splitter/splitter.ts) · [Source (css)](../../src/splitter/splitter.css) · Package: @ketpsi/ui

## Purpose
`<div kp-splitter>` (`KpSplitter`): a container whose children are panes, side by side or stacked, with a handle between each pair that the user drags or moves with the keyboard. The behavior inserts the handles.

```html
<div kp-splitter storage-key="main-split" style="block-size: 20rem">
  <nav size="25" min-size="10" collapsible>…</nav>
  <div kp-splitter orientation="vertical">
    <section size="70">…</section>
    <section min-size="100px">…</section>
  </div>
</div>
```
```ts
splitter.addEventListener('kp-splitter-resize', event => {
  const { sizes, collapsed } = (event as CustomEvent<KpSplitterResizeDetail>).detail; // percent, add up to 100
});
getBehavior(splitter, KpSplitter)!.sizes = [30, 70];
```

## Attributes
On the splitter:
- `orientation`: `horizontal` (default, panes side by side) or `vertical` (stacked).
- `step`: keyboard step in percent (default 5). Shift uses four times the step.
- `storage-key`: remember the sizes (and collapsed panes) in `localStorage` under this key and restore them on the next load. A stored value that does not fit (other number of panes, not valid) is ignored.

On the panes (the direct children):
- `size` (or `kp-size`): initial size, a number or a percent (`30`, `30%`). Panes without it share what is left; if the given sizes leave nothing, all sizes are scaled to fit.
- `min-size`, `max-size`: limits. **One rule:** a number or `%` is percent of the splitter's size without its handles; a value ending in `px` is pixels. Pixel limits are converted with the splitter's current size, so they need a laid-out splitter (in a hidden or unmeasured one they are ignored) and are re-read whenever sizes change.
- `collapsible`: Enter on the handle next to it collapses the pane (the neighbor takes its room) and expands it again.

## How it works
`KpSplitter`: `attribute = 'kp-splitter'`, `hosts = ['div', 'section', 'article', 'main', 'aside']`, `observedAttributes = ['orientation']`.

- **Layout is a grid of `fr` tracks.** The behavior sets `--_splitter-template` to `minmax(0, 40fr) auto minmax(0, 60fr)` (panes in `fr`, handles `auto`); the CSS applies it to `grid-template-columns` (or `-rows` when vertical). The sizes add up to 100, so proportions survive window and container resizes, and `minmax(0, …)` lets panes shrink below their content. Each pane has `overflow: auto`, so it scrolls its own overflow. A vertical splitter needs a height (the host is `block-size: 100%`), as a nested one gets from its pane.
- **Handles** are `<div kp-splitter-handle role="separator" tabindex="0">` with `aria-orientation` (the orientation of the line: `vertical` for side-by-side panes), `aria-valuenow` (percent size of the pane before the handle), `aria-valuemin`, `aria-valuemax` (the lowest and highest size the limits allow), `aria-controls` (the pane before it; panes get an id when they have none) and `aria-label` from the locale text `resizePane`.
- **Keyboard:** arrows along the axis move the boundary by `step` (Left/Right are mirrored in right-to-left text; Up/Down when vertical), Home and End go to the limits, Enter toggles collapse.
- **Pointer:** pointerdown on a handle captures the pointer; the size is computed from the distance since the start (mirrored in RTL), so it does not drift. Touch works (`touch-action: none`).
- **Double-click** on a handle resets all sizes to the initial ones (from the `size` attributes) and expands collapsed panes.
- **Event:** `kp-splitter-resize` (`detail: { sizes, collapsed }`, bubbles) fires after every user change. Nested splitters bubble to outer ones: check `event.target`. `sizes` (getter and setter), `collapsed` (getter) and `reset()` are on the behavior; setting `sizes` does not fire the event or write storage.
- **Moves affect two panes:** only the panes on both sides of a handle change; the others keep their size. A move on a collapsed pane's handle expands it to its `min-size`.
- Child changes are watched: adding or removing panes rebuilds the handles and starts from the initial sizes; changing `min-size`, `max-size` or `collapsible` updates the handles.

`disconnected()` removes the handles and the marks it set.

## Decisions and why
- **Grid with `fr`, not percentages or flex.** Handles take their own room and the panes split the rest, so sizes keep their proportions without measuring on resize.
- **Sizes are percent, pixel limits are converted.** One unit for the event, storage and ARIA (`aria-valuenow` in %) keeps them independent of the window; pixels are only a way to write a limit.
- **Collapse is Enter, not a drag past the minimum.** It is the same on keyboard and mouse and needs no hidden threshold.

## Pitfalls
- A pixel `min-size` can be violated when the window shrinks later, until the next change of sizes; the stored sizes are not changed by a resize.
- Panes must be direct children of the splitter; wrap content in the pane, not around it.
- A collapsed pane is `visibility: hidden`; collapsed state is restored from storage only for panes with `collapsible`.

## Related
[layout](../layout/layout.md) · [grid](../grid/grid.md) · [styles](../styles.md) · [index](../index.md)
