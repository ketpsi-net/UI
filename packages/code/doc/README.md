# @ketpsi/ui-code

Code blocks, as an optional package on top of [@ketpsi/ui-core](../../core/doc/README.md): `pre[kp-code]` shows code with syntax colours, a copy button and optional line numbers. The colours come from the package's own small tokenizer, with no other dependency. Languages are separate entries, so an app loads only the ones it shows:

| Entry | Languages |
|---|---|
| `@ketpsi/ui-code` | The block, the tokenizer and `defineLanguage`; no language |
| `@ketpsi/ui-code/web` | `html` (with the CSS in `<style>` and the JavaScript in `<script>`), `css`, `javascript`, `typescript` |
| `@ketpsi/ui-code/json` | `json` (comments and trailing commas tolerated) |
| `@ketpsi/ui-code/csharp` | `csharp` |

```ts
import { KetPsiUI } from '@ketpsi/ui-core';
import { defineLanguage, kpCode } from '@ketpsi/ui-code';
import { web } from '@ketpsi/ui-code/web';
import { csharp } from '@ketpsi/ui-code/csharp';
import '@ketpsi/ui-code/styles.css';

KetPsiUI.use(kpCode);
defineLanguage(...web, csharp);
```

```html
<pre kp-code language="csharp" line-numbers><code>public sealed record Order(int Id, decimal Total);</code></pre>
```

## Rules
- The code stays plain text in its `<code>`. Colours are drawn with the browser's CSS Custom Highlight API (`::highlight()`), so selecting, searching and copying work as on any text, and a framework that binds the text (`<code>{{ source }}</code>`) keeps working. A browser without the API shows the code uncoloured.
- Code always reads left to right, also on right-to-left pages.
- The tokenizer colours code for reading; it is not a parser. A few rare cases come out wrong, such as a regex literal right after `)`.
- New languages are plain data: `defineLanguage({ name, aliases, states })`. See [tokenizer](tokenizer.md).

## Layout
| Folder | Contents |
|---|---|
| `src` | `code.ts` (`pre[kp-code]`), `tokenizer.ts` (the tokenizer and the language registry), `styles.css`, `index.ts` |
| `src/web` | `html.ts`, `css.ts`, `javascript.ts` (JavaScript and TypeScript), `index.ts` |
| `src/json`, `src/csharp` | One language each, in `index.ts` |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public API list and the `kpCode` plugin |
| [code](code.md) | `pre[kp-code]`: markup, attributes, copying, line numbers, methods |
| [tokenizer](tokenizer.md) | `tokenize`, `defineLanguage`, writing a language |
| [languages](languages.md) | The built-in languages and what they colour |
| [styles](styles.md) | `styles.css`: the code tokens, the syntax colours and the block styles |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
