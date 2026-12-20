# Languages
Sources: [web/html.ts](../src/web/html.ts), [web/css.ts](../src/web/css.ts), [web/javascript.ts](../src/web/javascript.ts), [json/index.ts](../src/json/index.ts), [csharp/index.ts](../src/csharp/index.ts) · Package: @ketpsi/ui-code

## Purpose
The built-in languages. Each entry exports plain language objects to pass to `defineLanguage`.

| Language | Entry | Aliases | Colours |
|---|---|---|---|
| `html` | `/web` | `htm`, `xml`, `svg`, `xhtml` | Tags, attributes (written as they are, so `kp-field`, `(click)` and `[value]` too), values, comments, doctype, entities; the CSS in `<style>` and the JavaScript in `<script>` |
| `css` | `/web` | `scss`, `less` | Selectors (classes and ids as types, pseudo-classes, attributes), at-rules, properties, custom properties, numbers with units, colours, functions, `!important`; nesting |
| `javascript` | `/web` | `js`, `mjs`, `cjs`, `jsx` | Keywords, constants, strings, template literals with their expressions, regex literals, numbers (with separators and `n`), comments, calls, decorators, capitalized names as types |
| `typescript` | `/web` | `ts`, `mts`, `cts`, `tsx` | JavaScript plus the TypeScript keywords and built-in types |
| `json` | `/json` | `jsonc`, `json5` | Keys as properties, strings, numbers, `true` / `false` / `null`; comments too |
| `csharp` | `/csharp` | `cs`, `c#` | Keywords and contextual keywords, built-in types, raw, verbatim and interpolated strings with the code inside them, numbers with suffixes, comments, `#` preprocessor lines, calls and declarations (generic too), capitalized names as types |

`web` (from `/web`) is the four web languages together: `defineLanguage(...web)`.

## Notes
- JSX tags and TypeScript type arguments are not coloured as tags; generic calls such as `get<Order>(` are still coloured as calls.
- In C#, contextual keywords that are common names (`value`, `file`, `add`, `remove`, `alias`, `on`, `by`, `equals`) stay uncoloured.
- A name after `.` is never coloured as a type, so `order.Total` reads as a member.
