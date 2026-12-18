# index.ts
[Source](../src/index.ts) · Package: @ketpsi-net/ui-locale-ar

## Purpose
The public API of `@ketpsi-net/ui-locale-ar`. The package is ESM, depends only on `@ketpsi-net/ui-core` and is marked `sideEffects: false`.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `ar` | locale plugin | [ar](ar.md) |
| `normalizeArabic` | function | [ar](ar.md) |
| `islamic`, `configureHijri`, `isHijriLeapYear`, `KpHijriOptions` | calendar, functions, interface | [hijri-calendar](hijri-calendar.md) |

## Decisions and why
- **Importing does not make `ar` active.** Use `KetPsiUI.use(ar)` or `KetPsiUI.locale = ar`.

## Related
[Package README](README.md)
