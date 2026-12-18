# @ketpsi-net/ui-locale-ar

Arabic for KetPsi.UI: the `ar` locale and the Hijri (lunar) calendar. It is a plugin on top of [@ketpsi-net/ui-core](../../core/doc/README.md); the core ships only `en`. Its only runtime dependency is the core.

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { ar } from '@ketpsi-net/ui-locale-ar';

KetPsiUI.use(ar);
KetPsiUI.locale = ar;
```

## Rules
- Everything language-specific lives here, not in the core.
- The Hijri calendar uses no browser `Intl`.
- Every `KpText` key is translated.

## Layout
| Folder | Contents |
|---|---|
| `src` | `ar.ts` (locale and `normalizeArabic`), `hijri-calendar.ts`, `index.ts` |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public API list |
| [ar](ar.md) | `ar` locale (rtl, Arabic-Indic digits, Gregorian, Saturday first, Arabic texts) and `normalizeArabic` |
| [hijri-calendar](hijri-calendar.md) | `islamic` (tabular Hijri), `configureHijri`, `isHijriLeapYear` |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
