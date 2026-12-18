# index.ts
[Source](../src/index.ts) · Package: @ketpsi-net/ui-locale-fa

## Purpose
The public API of `@ketpsi-net/ui-locale-fa`. The package is ESM, depends only on `@ketpsi-net/ui-core` and is marked `sideEffects: false`.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `fa` | locale plugin | [fa](fa.md) |
| `normalizePersian` | function | [fa](fa.md) |
| `persian` | calendar | [persian-calendar](persian-calendar.md) |

## Decisions and why
- **Importing registers nothing.** `KetPsiUI.use(fa)` or `KetPsiUI.locale = fa` does it, so the package stays `sideEffects: false`. (`defineLocale` does register the locale's calendars as soon as `fa` exists, which is a side effect of using the package at all.)

## Related
[Package README](README.md)
