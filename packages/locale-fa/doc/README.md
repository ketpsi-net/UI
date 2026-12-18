# @ketpsi-net/ui-locale-fa

Persian (Iran) for KetPsi.UI: the `fa` locale and the Persian (Jalali) calendar. It is a plugin on top of [@ketpsi-net/ui-core](../../core/doc/README.md), which is language-neutral and ships only `en`. It has no runtime dependency except the core.

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';

KetPsiUI.use(fa); // registered, so a language picker can list it
KetPsiUI.locale = fa; // active (also registers it and the Persian calendar)
```

## Rules
- Everything language-specific lives here, not in the core: texts, names, digits, the calendar and the search rules.
- The calendar uses no browser `Intl`, as in the core.
- Every `KpText` key is translated; a spec checks it.

## Layout
| Folder | Contents |
|---|---|
| `src` | `fa.ts` (locale and `normalizePersian`), `persian-calendar.ts`, `index.ts` |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public API list |
| [fa](fa.md) | `fa` locale (fa-IR, rtl, Persian digits, Saturday first, Persian texts) and `normalizePersian` |
| [persian-calendar](persian-calendar.md) | `persian` (Jalali) calendar |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
