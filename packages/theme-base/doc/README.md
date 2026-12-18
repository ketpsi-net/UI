# @ketpsi-net/ui-theme-base

[Source](../src/theme.css) · [Source (plugin)](../src/index.ts) · [Source (compact)](../src/compact.css) · Package: @ketpsi-net/ui-theme-base

The default theme: a CSS file that gives every `--kp-*` design token a value, for light and dark, and `baseTheme`, the same CSS as a theme plugin. It contains no component styles; components read only these tokens. The components already carry these values as their defaults ([tokens](../../ui/doc/tokens.md)), so the base theme is only needed to go back to the default look in a theme switcher, or when an app loads CSS only. Other themes ([Material](../../theme-material/doc/README.md), [Bootstrap](../../theme-bootstrap/doc/README.md), [Fluent](../../theme-fluent/doc/README.md)) provide the same tokens. The package also ships `compact.css`, a density overlay for any theme (see below).

## Usage
As a plugin (CSS inlined, switchable at run time, see [theme](../../core/doc/themes/theme.md)):

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { baseTheme } from '@ketpsi-net/ui-theme-base';

KetPsiUI.use(baseTheme); // registered, for a theme picker
KetPsiUI.theme = baseTheme; // active
```

Or as a plain stylesheet: `import '@ketpsi-net/ui-theme-base/theme.css';`. Use one way, and one theme at a time.

## How it works
Everything is inside `@layer kp.theme` (the order `kp.tokens, kp.components, kp.theme` is declared first in the file). `baseTheme` is `defineTheme({ id: 'base', label: 'Base', css })` with the file's text. Tokens are set on `:root`. `color-scheme: light dark` follows the OS, and colors use `light-dark(light, dark)`.

## Token groups
| Group | Tokens |
|---|---|
| Color | `--kp-color-primary`, `neutral`, `danger`, `success`, `warning`, each with `--kp-color-on-<name>` (the text on it), `--kp-color-<name>-container` (a soft background for alerts, soft badges and selected rows) and `--kp-color-on-<name>-container`. Values: primary `#0077b6` (dark mode `#4fb3e8`), neutral blue-grey `#4a5d6a`, danger `#dd2d4a`, success `#5f8226`, warning `#967210`, with white text; in dark mode lighter tones with dark text. Containers: `#caf0f8`, `#e3e8ec`, `#fbd5db`, `#a7c957` and `#e9c46a` with dark text, deep tones in dark mode. `surface`, `on-surface`, `surface-variant`, `on-surface-variant`, `outline`, `focus-ring` (a `color-mix` of primary at 45%). `--kp-skeleton-color` and `--kp-skeleton-highlight`: the [skeleton](../../ui/doc/skeleton/skeleton.md) blocks and their shine, the on-surface color at 9% and 17% |
| Interaction states | `--kp-state-hover` (8%), `--kp-state-pressed` (14%): how much foreground is mixed in; `--kp-state-disabled-opacity` (0.5) |
| Typography | `--kp-font-family` (Vazirmatn when installed, then system fonts), `--kp-font-size-xs|sm|md|lg`, `--kp-font-weight-regular|medium|bold` |
| Spacing | `--kp-space-1` to `--kp-space-6` (0.25rem to 2rem) |
| Shape and size | `--kp-radius-control`, `--kp-radius-surface`, `--kp-border-width`, `--kp-control-height-sm|(default)|lg`, `--kp-focus-ring-width`, `--kp-focus-ring-offset` |
| Elevation | `--kp-shadow-1`, `-2`, `-3` |
| Motion | `--kp-motion-fast`, `--kp-motion-medium` (duration and easing); set to `0ms` under `prefers-reduced-motion: reduce` |

Also in the theme: `body` gets the surface background, on-surface color, font family and size.

## Overriding tokens
Override after the theme, inside the same layer or unlayered (unlayered CSS wins over layers):

```css
:root { --kp-color-primary: #0b7a75; --kp-radius-control: 0.25rem; }
```

Scope to a region by setting tokens on any element: `.panel { --kp-color-surface: #fafafa; }`. For a different light and dark value keep `light-dark(...)`.

## Color scheme
- Default: follows the OS (`color-scheme: light dark`).
- Force it on any element with the attribute `data-kp-color-scheme="light"` or `"dark"`, for example `<html data-kp-color-scheme="dark">`. The theme sets `color-scheme` for that element, and `light-dark()` resolves from it, including for its subtree.
- To switch at runtime, set the attribute from your own script; remove it to go back to the OS setting.

## Compact density
`@ketpsi-net/ui-theme-base/compact.css` (`src/compact.css`) makes controls, spacing and text smaller for data-entry screens, on top of **any** theme. Load it after the theme and set `data-kp-density="compact"` on `<html>` for the whole app, or on any element (a form, a dialog, a table) for just that part.

```ts
import { materialTheme } from '@ketpsi-net/ui-theme-material';
import '@ketpsi-net/ui-theme-base/compact.css';

KetPsiUI.theme = materialTheme;
```

```html
<html data-kp-density="compact"> … </html>
<form data-kp-density="compact"> … </form>
```

How it works: inside `@layer kp.theme` (the layer order is declared first, like in a theme), `:root[data-kp-density='compact'], [data-kp-density='compact']` override these tokens: `--kp-font-size-xs|sm|md|lg` (11, 12, 13 and 16px), `--kp-space-1` to `-6` (0.125rem to 1.5rem) and `--kp-control-height-sm|(default)|lg` (1.5, 1.75 and 2.25rem). For a subtree (`:not(:root)`) it also sets `font-size: var(--kp-font-size-md)`. Colors, corners, shadows and the font family stay the theme's. Without the attribute the file changes nothing.

### Decisions and why (compact density)
- **An overlay for any theme, not a fourth token set.** One file and one attribute make every theme compact, and a subtree can be compact inside a normal page.
- **It sets no `font-size` on the root.** `rem` is measured from the root's font size, so it would shrink every size in the library; on `<html>` the `body` picks up the smaller `--kp-font-size-md` through the theme's own `body` rule instead.
- **Subtrees get an explicit `font-size`.** Text there inherits its size from the page, not from the overridden token, so it is set again for the compact part.
- **It is in `kp.theme`.** It overrides tokens exactly as a theme does, and an app can still override them unlayered.

### Pitfalls (compact density)
- The file's header says to load it after the theme; both set tokens in `kp.theme`.
- Only tokens change. Sizes a theme or component sets without these tokens stay as they are.
- Components that use a fixed size (the slider thumb, the busy ring's 3px gap) do not change.

## Decisions and why
- **Tokens are custom properties, not component styles.** A theme replaces values without touching components, and apps can override any token with plain CSS.
- **`light-dark()` and `color-scheme` give light and dark in one declaration per token.** No duplicated token blocks or class toggles; the attribute override is the only hook needed. (Reasoning follows from the file's header comment; no further rationale is stated.)
- **State colors use `color-mix` percentages (`--kp-state-hover`, `--kp-state-pressed`).** Hover and pressed shades derive from any color, so a theme changes one percentage instead of every pair.
- **A plugin next to the stylesheet.** `baseTheme` lets a theme picker offer the default look, and `theme.css` still works for apps that load only CSS. The CSS file is imported as text (`?inline`) into the plugin, so there is one copy.
- **Everything is in `@layer kp.theme`.** The layer comes after `kp.components`, so the theme can restyle any component without raising specificity ([Architecture](../../../docs/architecture.md)).
- **Motion tokens are zeroed for `prefers-reduced-motion`.** Components that use the tokens respect the preference automatically.

## Pitfalls
- `light-dark()` needs a browser that supports it, and `color-scheme` must be set; an override that sets a color without `light-dark()` is the same in both modes.
- `theme.css` and `compact.css` are shipped as they are from `src`; the plugin (`baseTheme`) is built into `dist`. `compact.css` is only a stylesheet, not a plugin.
- The theme restyles `body`; apps with their own body styles should use unlayered CSS to override.
- Vazirmatn is not bundled; load it yourself or the system font is used.

## Related
[Material theme](../../theme-material/doc/README.md) · [Bootstrap theme](../../theme-bootstrap/doc/README.md) · [Fluent theme](../../theme-fluent/doc/README.md) · [@ketpsi-net/ui styles](../../ui/doc/styles.md) · [button](../../ui/doc/button/button.md) · [field](../../ui/doc/field/field.md) · Back to the [root README](../../../README.MD)
