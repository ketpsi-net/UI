# code.ts
[Source](../src/code.ts) · Package: @ketpsi/ui-code

## Purpose
`pre[kp-code]`: shows code with syntax colours, a copy button and optional line numbers, without changing the code's text.

## Markup
```html
<pre kp-code language="typescript"><code>const total = lines.reduce((sum, line) => sum + line.amount, 0);</code></pre>
<pre kp-code class="language-json"><code>{ "id": 12 }</code></pre>
<pre kp-code language="csharp" line-numbers no-copy><code>var order = await orders.ReadByIdAsync(id, cancellationToken);</code></pre>
```

Text placed straight in the `<pre>` is moved into a new `<code>` child. Browsers drop the first newline after `<pre>`, so the code can start on the next line.

## Attributes
| Attribute | On | Meaning |
|---|---|---|
| `kp-code` | `pre` | Turns it on |
| `language` | `pre` | The language name or alias, e.g. `ts`, `c#`. Without it, a `language-x` (or `lang-x`) class on the `<code>` or the `<pre>` is used. An unknown language shows the code uncoloured |
| `line-numbers` | `pre` | A gutter with the line numbers. The numbers are not part of the text: they are not selected or copied |
| `wrap` | `pre` | Wraps long lines instead of scrolling. Ignored with `line-numbers`, whose numbers would no longer line up |
| `no-copy` | `pre` | No copy button |

## Behavior
- **Colours:** every token is a `Range` over the code's text nodes, added to a shared `Highlight` named `kp-code-<type>` (see [styles](styles.md)). Ranges span text nodes, so code split over several nodes (a framework's bindings) is coloured too.
- **Changes:** a `MutationObserver` re-colours the code when its text changes, and `language` and `line-numbers` are followed.
- **Copy:** the button copies the code's text. Once copied, it shows a check and its label becomes "Copied" for two seconds, which a hidden status element also announces. When the clipboard refuses (no permission, an insecure page), the code is selected instead, so the user can copy it with the keyboard.
- **Button:** shown on hover and keyboard focus, and always on touch screens. It stays at the top of the block while the block scrolls.
- **Direction:** the block is always left to right.
- **Texts:** `codeCopy` and `codeCopied` from the active locale, updated when the locale changes. A locale without them (a core older than this package) gets the English texts.

## Members
| Member | Kind | Description |
|---|---|---|
| `code` | property | The text shown. Setting it replaces the `<code>`'s text and re-colours |
| `tokens` | getter | The tokens of the last colouring; empty without a language |
| `language` | getter | The name of the language used, or `''` |
| `refresh()` | method | Reads and colours the code again, e.g. after `defineLanguage` registered its language late |
| `copy()` | method | Copies the code; resolves to `false` when the clipboard refused |

## Notes
- `::highlight()` only takes colours and text decorations, so comments are coloured but not italic.
- Font ligatures are off, so `=>` and `!=` show as typed even in fonts such as Cascadia Code. Set `font-variant-ligatures` on the block to turn them on.
- Inside a `kp-field` in a Persian or Arabic page, give a textarea that feeds a code block `digits="latn"`, or the field shows its digits in the page's script.
- Removing `kp-code` removes the colours, the gutter and the copy button, and leaves the `<code>`.
