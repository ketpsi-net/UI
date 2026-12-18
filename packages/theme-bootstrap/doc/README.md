# @ketpsi-net/ui-theme-bootstrap

[Source](../src/theme.css) · [Source (plugin)](../src/index.ts) · Package: @ketpsi-net/ui-theme-bootstrap

A theme in the style of Bootstrap 5.3: every `--kp-*` token with Bootstrap values, for its light and dark color modes, plus a few refinements that tokens can't express. It is a theme plugin, `bootstrapTheme`, and also a plain stylesheet. Use one theme at a time. It doesn't need Bootstrap itself, but follows it when it is on the page (see below).

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { bootstrapTheme } from '@ketpsi-net/ui-theme-bootstrap';
import '@ketpsi-net/ui/styles.css';

KetPsiUI.use(bootstrapTheme); // registered, for a theme picker
KetPsiUI.theme = bootstrapTheme; // active
```

Or, without the plugin: `import '@ketpsi-net/ui-theme-bootstrap/theme.css';` after `styles.css`. See [theme](../../core/doc/themes/theme.md).

## How it works
Like the [base theme](../../theme-base/doc/README.md): everything is in `@layer kp.theme` (the order `kp.tokens, kp.components, kp.theme` is declared first), the tokens are on `:root`, surface colors use `light-dark()`, and `data-kp-color-scheme="light|dark"` forces a scheme on any element. It defines exactly the same tokens as the base theme (a test checks this), so every component works with it.

## Following Bootstrap on the page
Every color, the font, radii, border width, focus ring and shadows read Bootstrap's `--bs-*` variable first and use Bootstrap's default only when it isn't set. So with Bootstrap's CSS on the page, a customized Bootstrap (brand color, radius, font) carries over to the `kp-*` components, and `data-bs-theme="dark"` changes their surfaces too, because Bootstrap redefines `--bs-body-bg` and the others there.

## Token values
| Group | Bootstrap value |
|---|---|
| Color | The theme colors: primary `#0d6efd`, neutral is *secondary* `#6c757d`, danger `#dc3545`, success `#198754`, warning `#ffc107` with black text. They are the same in both modes, as in Bootstrap's buttons. Surfaces, text and borders follow the light and dark color modes (`#fff` / `#212529`, border `#dee2e6` / `#495057`). The focus ring is primary at 25%. The containers are Bootstrap's `--bs-<color>-bg-subtle` with `--bs-<color>-text-emphasis` text, or, without Bootstrap's variables, the color at 14% over the surface with text at 55% over the body color. |
| States | Hover 8%, pressed 14% for tinted backgrounds; solid buttons darken instead (see below). Disabled opacity 0.65 |
| Typography | Bootstrap's system font stack, with Vazirmatn before the generic fallback; `body` line height 1.5 |
| Shape and size | Controls 0.375rem, surfaces 0.5rem; control heights of `.form-control` and `.btn` (31, 38 and 48px at 16px text); a 0.25rem focus ring with no offset |
| Elevation | `.shadow-sm`, `.shadow`, `.shadow-lg` |
| Motion | 150 ms `ease-in-out`, 300 ms `ease` |

## Refinements
Rules inside `@layer kp.theme`, all in `:where()`:

- **Buttons** use regular weight. Solid buttons darken by 15% on hover and 20% when pressed, like `.btn-primary`.
- **Outlined buttons** have a border in their color and fill with it on hover, like `.btn-outline-primary`.
- **Focus on buttons** is a half-transparent glow in the button's own color (a box shadow) instead of an outline.
- **Text fields** (inputs, selects, textareas in `kp-field`, and the `kp-lookup` button) keep their border on hover (`input[type=range]`, the [slider](../../ui/doc/slider/slider.md), is excluded from these rules). On focus the border turns light primary with the ring around it; invalid fields keep the red border.

## Decisions and why
- **A full token set, not changes on top of the base theme.** One file per theme is simpler to load and to switch, and the test that compares token names keeps the themes complete.
- **`--bs-*` first, then the default.** An app that already uses Bootstrap shouldn't have to set its colors twice; an app without Bootstrap gets the same look from the fallbacks.
- **Theme colors don't change in dark mode.** Bootstrap 5.3 keeps its button colors in the dark color mode; only surfaces, text and borders change.
- **States are set again after a refinement.** A rule in `kp.theme` beats every component rule, hover and invalid included. Where a refinement sets a border, the theme sets the hover and invalid borders again after it.

## Pitfalls
- With Bootstrap on the page, its color mode wins for surfaces and text: `--bs-body-bg` is set for light by default, so `data-kp-color-scheme="dark"` alone gives dark controls on light surfaces. Use `data-bs-theme` for the mode then.
- System fonts on Windows and macOS already have Persian glyphs, so Vazirmatn is rarely used. Put it first in `--kp-font-family` if you want it for Persian text.
- Overriding a token works as with the base theme (unlayered `:root { --kp-color-primary: … }`). Restyling something a refinement sets (button hover, focus glow) needs a rule of your own, unlayered or later in `kp.theme`.

## Related
[Base theme](../../theme-base/doc/README.md) · [Material theme](../../theme-material/doc/README.md) · [Fluent theme](../../theme-fluent/doc/README.md) · [@ketpsi-net/ui styles](../../ui/doc/styles.md) · Back to the [root README](../../../README.MD)
