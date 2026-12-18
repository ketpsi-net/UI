# tokens.css
[Source](../src/tokens.css) · Package: @ketpsi-net/ui

## Purpose
The default value of every `--kp-*` design token, for light and dark. It is imported by [styles](styles.md) into the first cascade layer, `kp.tokens`, so components look right when no theme is loaded.

## How it works
- Everything is inside `@layer kp.tokens`, on `:root`, with `color-scheme: light dark` and `light-dark()` values.
- The values are the same as the base theme's ([theme-base](../../theme-base/doc/README.md)). `themes.spec.ts` keeps the two equal.
- A theme (`KetPsiUI.theme = …`, or its `theme.css`) sets the same tokens in `kp.theme`, a later layer, so it wins.

## Decisions and why
- **Defaults in a layer of their own, before `kp.components`.** Any theme, and any app CSS, overrides them whatever the load order; and a theme is an addition, not a requirement.
- **Same values as the base theme.** Choosing "no theme" and choosing the base theme look the same; the base theme stays a plain file for apps that load only CSS.
- **Kept equal by a test, not generated.** The code shows two copies and a spec that compares them.

## Pitfalls
- Changing a token's default means changing both files; the spec fails if they differ.

## Related
[styles](styles.md) · [theme](../../core/doc/themes/theme.md) · [theme-base](../../theme-base/doc/README.md)
