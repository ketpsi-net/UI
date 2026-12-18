# parse.ts
[Source](../../src/authoring/parse.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Reads a form's HTML into a `KpHtmlNode` tree with line and column positions, without a DOM. What it cannot read is reported as an issue with its line, and the rest is still returned.

## API
| Member | Meaning |
|---|---|
| `parseFormHtml(source)` | Returns `{ nodes, issues }`. `issues` is empty when the markup was read as written; every issue is an `error` with code `syntax` |
| `decodeEntities(text)` | Decodes the named references `amp lt gt quot apos nbsp zwnj zwj lrm rlm` and all numeric ones; unknown names stay as written |

## Behavior
- **Reported as `syntax` errors:** a comment without `-->`; `<!DOCTYPE>`, `<![CDATA[` and `<?xml` (skipped); a closing tag not written `</name>`; a closing tag with no open element; an element still open when a parent closes (reported for each, then the stack is cut back to the matching element); an element never closed; a tag without `>`; an unexpected character inside a tag; an unclosed attribute quote; an attribute written twice (the first is kept); a lone `<` in text (kept as text).
- **`<x/>` on a non-void element is an error.** The element is added with no children, and the error says to write `<x></x>`.
- Void elements (`input`, `br`, ...) need no closing tag; `<input ... />` is read.
- `script`, `style`, `textarea` and `title` hold raw text up to their closing tag. The text of `textarea` and `title` is decoded; that of `script` and `style` is not.
- Tag and attribute names are lower-cased. Attribute values can be quoted, bare, or absent (`null`), and are decoded.
- Whitespace-only text is kept as text nodes; the checker ignores it and the writer drops it.

## Decisions and why
- **Stricter than a browser, on purpose.** The code comment: a form is a small, known kind of file, so every element must be closed and nothing is guessed. A browser repairs bad markup silently, so what a designer reads could differ from what runs. For `<x/>` the code comment gives the reason: a browser ignores `/>` on a non-void element and leaves it open, so reading it as closed would differ from the page.
- **Report and continue.** A file with a mistake still comes back as a tree, so a designer can open it, show the issues with their lines and let the user fix them.
- **No DOM**, so a server receiving forms can parse them.

## Related
[tree](tree.md) · [issues](issues.md) · [check](check.md) · [write](write.md) · [Authoring README](README.md)
