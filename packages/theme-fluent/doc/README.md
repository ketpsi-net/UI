# @ketpsi-net/ui-theme-fluent

[Source](../src/theme.css) · [Source (plugin)](../src/index.ts) · Package: @ketpsi-net/ui-theme-fluent

A theme in the style of Fluent 2 (Microsoft): the communication-blue brand, neutral greys, Segoe UI at 14px, 4px controls and 8px surfaces, the 24/32/40px control sizes and Fluent's layered shadows. It is a theme plugin, `fluentTheme`, and also a plain stylesheet. Use one theme at a time.

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { fluentTheme } from '@ketpsi-net/ui-theme-fluent';
import '@ketpsi-net/ui/styles.css';

KetPsiUI.use(fluentTheme); // registered, for a theme picker
KetPsiUI.theme = fluentTheme; // active
```

Or, without the plugin: `import '@ketpsi-net/ui-theme-fluent/theme.css';` after `styles.css`. See [theme](../../core/doc/themes/theme.md).

## How it works
Like the [base theme](../../theme-base/doc/README.md): everything is in `@layer kp.theme` (the order `kp.tokens, kp.components, kp.theme` is declared first), the tokens are on `:root`, colors use `light-dark()`, and `data-kp-color-scheme="light|dark"` forces a scheme on any element. It defines exactly the same tokens as the base theme (a test checks this), so every component works with it.

## Token values
| Group | Fluent value |
|---|---|
| Color | Brand `#0f6cbd` (dark `#479ef5`), neutral `#616161`, danger `#c50f1f`, success `#107c10`, warning `#bc4b09` with white text; surface `#ffffff` / `#292929`, text `#242424` / `#ffffff`, outline `#d1d1d1` / `#666666`. The focus ring is black (white in dark mode). Containers are the color at 14% over the surface, with text that is the color at 55% over the on-surface color. |
| States | Hover 6%, pressed 10%, disabled opacity 0.5 |
| Typography | Segoe UI (Variable Text first), then system fonts, Vazirmatn and Tahoma; sizes 10, 12, 14 (body) and 20px; weights 400, 600 (the medium), 700 |
| Spacing | The 4px grid: 0.25rem to 2rem |
| Shape and size | Controls 4px, surfaces 8px; control heights 1.5, 2 and 2.5rem; a 2px focus ring with no offset |
| Elevation | `shadow4`, `shadow8` and `shadow28` |
| Motion | 150 and 250 ms on `curveEasyEase` |

## Refinements
Rules inside `@layer kp.theme`, in `:where()`:

- **Buttons** use semibold weight. Solid buttons darken by 12% on hover and 30% when pressed.
- **Outlined buttons without a `color`** are Fluent's default button: a neutral stroke and neutral text.
- **Focus on buttons** is a two-tone ring: the dark outline over a light inner line (a surface-colored inset shadow).
- **Text fields** (inputs, selects, textareas in `kp-field`, and the `kp-lookup` trigger) have the accessible darker bottom stroke; on hover the sides lighten and the bottom darkens; on focus there is no outline, only a brand underline (2px: the border and an inset shadow). Invalid fields use the danger color for the underline. `input[type=range]` is excluded.
- **Cards** with no `variant` and no `color` have no border and a soft shadow (`--kp-shadow-1`). `variant="outlined"` and `"filled"` and an accent color are left alone.

## Decisions and why
- **A full token set, not changes on top of the base theme.** One file per theme is simpler to load and switch, and the test that compares token names keeps the themes complete.
- **The text field has a bottom stroke and a brand underline.** This is how Fluent 2 draws inputs (accessible bottom stroke); the ring of the other themes is replaced by the underline.
- **Outlined buttons are neutral unless a color is given.** In Fluent the default button is the outlined, neutral one; a button with `color` keeps its color.
- **The focus ring is black/white, not the brand color**, with an inner surface line. This is Fluent's two-tone focus indicator (file header comment).
- **Cards are borderless and shadowed by default.** Fluent's card; the `variant` attribute still lets a page choose another look.
- **Segoe UI is not bundled.** It is a system font on Windows; elsewhere the stack falls back to system fonts.
- **States are set again after a refinement.** A rule in `kp.theme` beats every component rule, so hover and invalid are set again after the field rules.

## Pitfalls
- Segoe UI is missing outside Windows; text uses the fallbacks there and metrics differ.
- The focus ring token is black or white, so a color-based override (`--kp-color-focus-ring`) changes buttons, not the field underline, which uses the brand color.
- Overriding a token works as with the base theme (unlayered `:root { --kp-color-primary: … }`). Restyling something a refinement sets (button hover, field underline, card shadow) needs a rule of your own, unlayered or later in `kp.theme`.

## Related
[Base theme](../../theme-base/doc/README.md) · [Material theme](../../theme-material/doc/README.md) · [Bootstrap theme](../../theme-bootstrap/doc/README.md) · [@ketpsi-net/ui styles](../../ui/doc/styles.md) · Back to the [root README](../../../README.MD)
