# theme.ts
[Source](../../src/themes/theme.ts) · Package: @ketpsi-net/ui-core

## Purpose
Themes as plugins. `defineTheme` wraps a theme's CSS (and an optional script) in a `KpTheme`; `setTheme` makes one active at run time, so an app can switch looks without swapping `<link>` tags. Theme packages (`@ketpsi-net/ui-theme-material` and the others) export one each; an app can define its own.

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { materialTheme } from '@ketpsi-net/ui-theme-material';

KetPsiUI.use(materialTheme); // registered, for pickers
KetPsiUI.theme = materialTheme; // active; a string id or null also works
```

## How it works
- `KpTheme` extends `KpPlugin` with `id`, `label`, `css` and an optional `setup(doc)`. `setup` may return a function that runs when the theme is replaced.
- `defineTheme({ id, label?, css, setup? })` returns a `KpTheme`. `label` defaults to the id; the plugin name is `theme:<id>`; `install()` calls `registerTheme`.
- `registerTheme(theme)` stores it by id. `getThemes()` lists them in registration order. `getTheme()` is the active one, or `null`.
- `setTheme(theme | id | null, doc = document)`:
  1. A string picks a registered theme; an unknown id logs a warning and changes nothing.
  2. A theme is registered first, so `KetPsiUI.theme = someTheme` works without `use`.
  3. The same theme on the same document is ignored.
  4. The previous theme is removed: its stylesheet, `data-kp-theme` on `<html>`, then its `setup` cleanup.
  5. The new CSS is added as a constructed stylesheet in `doc.adoptedStyleSheets`; where that is missing or fails, a `<style data-kp-theme="id">` goes in `<head>`.
  6. `data-kp-theme="<id>"` is set on `<html>`, then `setup(doc)` runs and its result is kept as the cleanup.
  7. `null` removes the theme, so the components use their own default tokens ([tokens](../../../ui/doc/tokens.md)).
  8. A `change` event is dispatched.
- `onThemeChange(listener, signal?)` calls the listener with the new theme (or `null`); it stops when `signal` aborts.
- `KetPsiUI.theme` is a getter and setter for `getTheme` / `setTheme` ([ketpsi-ui](../plugins/ketpsi-ui.md)).

## Decisions and why
- **A theme is a plugin.** `KetPsiUI.use(theme)` fits the way locales, icons and components are added, and a picker can list `getThemes()`.
- **The CSS is a string, adopted as a stylesheet.** The theme package inlines its `theme.css`, and no `<link>` or bundler-specific URL is needed. Adopted sheets are removed cleanly; the `<style>` fallback covers environments without them (jsdom, old browsers).
- **`setup` returns its own cleanup.** The Material ripple listens on the document only while Material is active; switching away stops it.
- **`null` means no theme.** The components carry default tokens equal to the base theme, so they look right without any theme.
- **The theme id is set on `<html>` as `data-kp-theme`.** The code gives no further reason; it lets CSS or tests tell which theme is active.
- **A private `EventTarget`, like the locale.** No dependency on `document` for events ([locale](../locale/locale.md)).

## Pitfalls
- Theme state is global per page, but `setTheme` takes a `doc`; the previous theme is removed from the document it was applied to.
- A theme's CSS should declare `@layer kp.tokens, kp.components, kp.theme;` first and put its rules in `kp.theme`; otherwise it may not beat the component styles.
- Loading a theme's `theme.css` by hand and also calling `setTheme` applies two themes. Use one way.

## Related
[ketpsi-ui](../plugins/ketpsi-ui.md) · [locale](../locale/locale.md) · [tokens](../../../ui/doc/tokens.md) · [styles](../../../ui/doc/styles.md) · [theme-base](../../../theme-base/doc/README.md) · [index](../index.md)
