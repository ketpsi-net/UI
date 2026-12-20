# index.ts
[Source](../src/index.ts) · Package: @ketpsi/ui-code

## Purpose
The public API of the main entry, and the `kpCode` plugin. The languages are in the subpath entries.

## Exports
| Export | Kind | Doc |
|---|---|---|
| `kpCode` | plugin | Defines `pre[kp-code]`: `KetPsiUI.use(kpCode)` |
| `KpCode` | behavior | [code](code.md) |
| `tokenize`, `defineLanguage`, `getLanguage`, `languageNames`, `tokenTypes` | functions, constant | [tokenizer](tokenizer.md) |
| `words`, `wordList`, `previousChar`, `previousWord`, `atLineStart` | helpers for writing languages | [tokenizer](tokenizer.md) |
| `KpLanguage`, `KpLanguageRule`, `KpToken`, `KpTokenType`, `KpTokenPicker` | types | [tokenizer](tokenizer.md) |

| Entry | Exports | Doc |
|---|---|---|
| `@ketpsi/ui-code/web` | `html`, `css`, `javascript`, `typescript`, and `web` (all four) | [languages](languages.md) |
| `@ketpsi/ui-code/json` | `json` | [languages](languages.md) |
| `@ketpsi/ui-code/csharp` | `csharp` | [languages](languages.md) |

`@ketpsi/ui-code/styles.css` has the styles: see [styles](styles.md).

## Notes
- The plugin only defines the behavior. Languages are registered with `defineLanguage`, so the plugin stays the same whichever languages an app shows.
- The language entries import only types from the main entry, so they add no code of their own beyond their rules.
