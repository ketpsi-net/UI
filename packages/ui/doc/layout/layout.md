# layout.css
[Source (css)](../../src/layout/layout.css) · Package: @ketpsi-net/ui

## Purpose
CSS-only layout components with no behavior class: `kp-card` (with variants, an accent, media, clickable and collapsible forms), `fieldset[kp-fieldset]` and `details[kp-accordion]`. The 12-column `kp-grid` is documented in [grid](../grid/grid.md). Because they have no class, they are not in `components` ([index](../index.md)); only the stylesheet is loaded.

```html
<article kp-card>
  <header kp-card-header><h2>Cash box</h2></header>
  <div kp-card-body>…</div>
  <footer kp-card-footer><button kp-button>Save</button></footer>
</article>

<fieldset kp-fieldset><legend>Bank</legend>…</fieldset>

<details kp-accordion name="faq"><summary>Question</summary>Answer</details>
```

## How it works
- **`[kp-card]`**: a flex column with border, surface color, radius and `--kp-shadow-1`. Parts `[kp-card-header]` (flex, bottom border, bold; a heading inside takes the free width), `[kp-card-body]` (grows) and `[kp-card-footer]` (wrapping, end-aligned, top border) are optional. A card with none of the parts gets padding itself.
- **Card variants**: `variant="outlined"` (no shadow), `"elevated"` (transparent border, `--kp-shadow-2`), `"filled"` (`--kp-color-surface-variant` background, no border color, no shadow).
- **Card accent**: `color="primary|success|warning|danger|neutral"` makes the start border 4px in that color (`--_card-accent`).
- **Card media**: `[kp-card-media]` is a full-width block (`object-fit: cover`) for an image or video. A card with a direct media child gets `overflow: hidden`, so the media follows the rounded corners.
- **Header parts**: `[kp-card-subtitle]` is a second line under the title (the header wraps when it has one, subtitle `order: 1`, smaller muted text). `[kp-card-actions]` is a flex group pushed to the end of the header.
- **Clickable card**: `a[kp-card]` and `button[kp-card]` inherit color and font, start-align their text, have no underline, show a pointer, and on hover get a primary-tinted border and `--kp-shadow-2`; `:focus-visible` shows the focus ring with a 2px offset.
- **Collapsible card**: `<details kp-card>` with `<summary kp-card-header>`. The summary has no marker and shows a chevron at the end that turns when open; a closed card hides the header's bottom border. The content animates its height through `::details-content` with `interpolate-size: allow-keywords` where the browser supports them; elsewhere it just toggles. No animation under `prefers-reduced-motion`.
- **`fieldset[kp-fieldset]`**: a titled group box; the `legend` is small, bold, with `--kp-color-on-surface-variant`. It is the replacement of the old app's `total-groupbox` ([roadmap](../../../../docs/roadmap.md)).
- **`details[kp-accordion]`**: a bordered `details` with a flex `summary` and a chevron at the inline end that turns when open. Neighbouring accordions share borders and corners. Content other than the summary gets padding. Giving several the same `name` attribute keeps only one open (native `details` behavior).
- All rules are in `:where()` with `--kp-*` tokens and logical properties, in `kp.components` ([styles](../styles.md)).

## Decisions and why
- **No JavaScript.** The native `fieldset` and `details` already provide grouping, keyboard use and open state, and `name` gives the exclusive accordion without code.
- **The old `total-groupbox` becomes `<fieldset kp-fieldset>`.** It stays a native fieldset, so disabling the group disables its controls.
- **The accordion is a styled native `details`.** `summary` is already keyboard-operable, so no script is needed.

- **Variants are a `variant` attribute and the accent a `color` attribute**, the names `kp-button` uses ([button](../button/button.md)), so cards and buttons read the same.
- **The accent is a start border, not a stripe element.** `border-inline-start` follows the card's corners and mirrors in RTL with no extra markup.
- **Media makes the card `overflow: hidden`, only when it has media.** The media must follow the rounded corners, but clipping every card would cut off focus rings and popups of cards without it.
- **Collapsible cards are a native `details`.** Keyboard use and open state come from the browser, like the accordion. The height animation is progressive: where `::details-content` or `interpolate-size` are missing, the card opens and closes without animation.
- **A clickable card is the native `a` or `button`.** Navigation, focus and keyboard activation are the browser's.

## Pitfalls
- `kp-accordion` needs `details` and a `summary`; on other elements it does nothing.
- `:has()` is used for the card padding, the accordion corners, the media clipping and the subtitle wrapping.
- A card with `color` and a `variant="elevated"`/`"filled"` keeps the accent: the variant sets the border color, the accent sets the start border color; a rule order decides, and the accent comes later.
- Themes restyle cards too: the Fluent theme gives a card with no variant or color a borderless shadow. See [theme-fluent](../../../theme-fluent/doc/README.md).
- Card content inside a clickable card should not be interactive (a link or button inside a link or button is invalid HTML).
- `kp-busy` on a card draws its ring 3px outside the border ([busy](../busy/busy.md)).

## Related
[grid](../grid/grid.md) · [busy](../busy/busy.md) · [styles](../styles.md) · [field](../field/field.md) · [index](../index.md)
