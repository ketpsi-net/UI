# @ketpsi/ui-theme-material

Source: [theme.css](../src/theme.css), [index.ts](../src/index.ts), [ripple.ts](../src/ripple.ts) · Package: @ketpsi/ui-theme-material

A theme in the style of Material Design 3: every `--kp-*` token with Material values, for light and dark, plus a few refinements that tokens can't express. It is a theme plugin, `materialTheme`, and also a plain stylesheet. Use one theme at a time.

```ts
import { KetPsiUI } from '@ketpsi/ui-core';
import { kpComponents } from '@ketpsi/ui';
import { materialTheme } from '@ketpsi/ui-theme-material';
import '@ketpsi/ui/styles.css';

KetPsiUI.use(kpComponents).use(materialTheme); // registered, for a theme picker
KetPsiUI.theme = materialTheme; // active; the press ripple runs while it is
```

`createMaterialTheme({ ripple: false })` gives a Material theme without the ripple.

In Angular: `provideKetPsiUi({ theme: materialTheme })`.

Or as a plain stylesheet: `import '@ketpsi/ui-theme-material/theme.css';` after `styles.css`. Then the ripple needs the `materialRipple` plugin (`KetPsiUI.use(materialRipple)`), which stays exported. See [theme](../../core/doc/themes/theme.md).

## How it works
Like the [base theme](../../theme-base/doc/README.md): everything is in `@layer kp.theme` (the order `kp.tokens, kp.components, kp.theme` is declared first), the tokens are on `:root`, colors use `light-dark()`, and `data-kp-color-scheme="light|dark"` forces a scheme on any element. It defines exactly the same tokens as the base theme (a test checks this), so every component works with it.

## Token values
| Group | Material value |
|---|---|
| Color | The same role colors and containers as the base theme (primary `#0077b6`, container `#caf0f8`; see [theme-base](../../theme-base/doc/README.md)), on the Material 3 baseline surfaces and outlines. The containers follow Material's color and container roles. `--kp-color-outline` is Material's lighter *outline-variant*, used for dividers, table lines and popup borders. The focus ring is the secondary color. |
| States | Hover 8%, pressed 10%, disabled opacity 0.38 (Material's state-layer values) |
| Typography | Roboto (not bundled), then Vazirmatn for Persian text, then system fonts; medium and bold are both 500 |
| Shape | Controls 4px (extra-small corners), surfaces 12px (medium); large controls 56px high |
| Elevation | Material levels 1–3 |
| Motion | 150 ms and 300 ms with Material's standard easing `cubic-bezier(0.2, 0, 0, 1)` |

## Refinements
Rules inside `@layer kp.theme`, all in `:where()`:

- **Buttons** are pills with wider padding; outlined buttons use Material's stronger outline.
- **Text fields** (inputs, selects, textareas in `kp-field`, and the `kp-lookup` button; not `input[type=range]`, the [slider](../../ui/doc/slider/slider.md)) use the stronger outline. On focus they get a 2px primary border (a 1px inset shadow on the border) instead of a ring; invalid fields do the same in the error color.
- **Floating labels**, like Angular Material's outline field: in a `kp-field` with a text input, select, textarea or lookup, the label sits inside the box (past a prefix) and moves onto the top border, small, on focus, when the field has a value (`data-filled`), when the input has a placeholder or while the lookup is open. It turns primary on focus and red when invalid. A textarea's label starts on its first line. The calendar button of a date field stays in the box's row. A file input's box ([file](../../ui/doc/file/file.md)) shows its own button and placeholder, so its label always floats; so does a `kp-list`'s label, on the list's top border. `label-position="above"` on a field keeps the label above. In a loading [kp-skeleton](../../ui/doc/skeleton/skeleton.md) the label is drawn small and fully above the box, so its block doesn't overlap the box's. The label has `pointer-events: none`, so a press on it reaches the control.
- **Segmented buttons** ([kp-segmented](../../ui/doc/segmented/segmented.md)) are a pill with the stronger outline, like M3's.
- **Horizontal radio and checkbox groups** keep their legend at the top start, small like a floated label, and start the options' line 0.5rem down, where the boxes of the fields beside them start. `label-position="above"` keeps the normal legend.
- **Dialogs** have 28px corners on a raised surface: `--kp-color-surface` has another value inside them, so fields, floated labels and tables there match the dialog; drawers keep their square edge.
- **Menus, lookup and date popups** have small corners on a container surface, without a border.

## Motion
Material 3 easing and durations; everything below is in `theme.css` except the ripple's press tracking.

| What | Motion |
|---|---|
| Press ripple | Buttons, menu items, tabs, list, lookup and tree rows, calendar days and arrows, page buttons, accordion headers, sortable table headers and the buttons that are a prefix or suffix of a `kp-field` (`[kp-field] > button:is([kp-prefix], [kp-suffix])`): a circle at 12% of the text color grows from the press point (from the center for Enter or Space) in 450 ms and fades in 375 ms once released. Needs the ripple (`materialTheme`, or the `materialRipple` plugin). |
| Checkbox, radio, switch halo | Pressing the control or its label grows a 2.5rem round halo centered on the box (on a switch, on its thumb) in 200 ms, at 12% of the text color, or of primary when checked; it fades in 375 ms once released. Needs the ripple (`materialTheme`, or the `materialRipple` plugin). |
| Menus, lookup and date popups | Unfold from the side of their anchor (`data-placement`) in 250 ms while fading in; fade out in 150 ms before they are hidden |
| Dialogs | Fade and slide down 1.5rem into place in 400 ms; fade and slide back up in 200 ms when closed. The backdrop fades with them. Drawers keep the component's slide. |
| Everything else | The `--kp-motion-*` tokens with Material's standard easing (hover, focus, switches) |

With `prefers-reduced-motion: reduce` the popups and dialogs appear and disappear without moving, and a press shows a flat pressed layer instead of a growing circle.

### The ripple
`createMaterialTheme()` gives the theme a `setup` that calls `installRipple(doc)` when the theme becomes active and stops it when another theme replaces it (`materialTheme` is `createMaterialTheme()`). `materialRipple` is a plugin for `KetPsiUI.use` that calls `installRipple()` once. `installRipple(root = document)` listens for presses on `root` and returns a function that stops it. On a press it sets three private properties on the pressed element (`--_md-ripple-x`, `--_md-ripple-y`, `--_md-ripple-size`) and `data-kp-ripple="in"`; on release (`pointerup`, `pointercancel`, `keyup`, `dragstart`, or the window losing focus) it sets `data-kp-ripple="out"`. Pressing a label marks its checkbox, radio or switch. Disabled elements, elements inside something with `aria-disabled="true"` (a disabled list or tree item) and buttons other than the primary one are skipped. `RIPPLE_TARGETS` is the selector of the elements that ripple from the press point, `RIPPLE_CHOICES` that of the choice controls.

## Decisions and why
- **A full token set, not changes on top of the base theme.** One file per theme is simpler to load and to switch (swap one stylesheet), and the test that compares token names keeps the themes complete.
- **Refinements in the theme, not new tokens.** Pill buttons and outlined fields are Material's look, not general options; theme rules restyle components without adding tokens for every difference.
- **States are set again after a refinement.** A rule in `kp.theme` beats every component rule, hover and invalid included. Where a refinement sets a border, the theme sets the hover and invalid borders again after it.
- **The ripple is a background image, not an extra element.** The plugin only sets attributes and custom properties, so markup that Angular or another framework renders is never changed, the circle follows the element's corners, and it stays under the text. The fade animates a registered number, because a color made from `currentColor` jumps instead of fading.
- **Choice controls get a halo, not a fill.** Their box is too small for a ripple inside it; Material draws a round state layer around the box instead. It's the input's `::after` (the `::before` is the check mark), so a press anywhere on the label shows it on the control.
- **The ripple's JavaScript is separate from the CSS, and tied to the theme's lifetime.** The CSS works alone as a stylesheet; `materialTheme` starts the ripple only while Material is active, so other themes get no listeners. `materialRipple` stays for apps that load `theme.css` themselves; with another theme loaded, the marks it sets draw nothing.
- **`createMaterialTheme({ ripple })`.** An app can switch the ripple off and keep the look. (The reason is not stated in the code.)
- **Popups unfold with `clip-path`, not `scale`.** The positioning code measures a popup with `getBoundingClientRect` right after showing it, and a scale would change that size.
- **Exit motion uses `transition-behavior: allow-discrete`.** Where a browser doesn't support it (older Firefox), popups and dialogs simply disappear.
- **Private properties** (`--_md-outline`, `--_md-surface-high`, the easings `--_md-decelerate` and `--_md-accelerate`, and the ripple's) hold Material values that no `--kp-*` token has. Apps shouldn't rely on them.

## Pitfalls
- A dialog removed from the page right after it closes (for example by a framework) has no time to fade out.
- The ripple sets inline custom properties on the pressed element; a framework that replaces the whole `style` attribute would only clear them until the next press.
- A floated label is painted over the outline: its upper half in `--kp-color-surface`, its lower half in the box's fill (`--kp-color-surface-variant` for a read-only box), so a read-only field shows no dark box behind its label. A field on another background (a tinted card) shows a band of surface color in the label's upper half. Set `label-position="above"` there, or set `--kp-color-surface` on the container.
- Roboto and Vazirmatn aren't bundled; load them yourself or system fonts are used.
- Overriding a token works as with the base theme (unlayered `:root { --kp-color-primary: … }`). Restyling something a refinement sets (button radius, field focus) needs a rule of your own, unlayered or later in `kp.theme`.

## Related
[Base theme](../../theme-base/doc/README.md) · [Bootstrap theme](../../theme-bootstrap/doc/README.md) · [Fluent theme](../../theme-fluent/doc/README.md) · [@ketpsi/ui styles](../../ui/doc/styles.md) · Back to the [root README](../../../README.MD)
