# tree.ts
[Source](../../src/authoring/tree.ts) · Package: @ketpsi-net/ui-forms

## Purpose
A form's markup as a plain tree a designer can edit: elements with their attributes in source order, text and comments, each with where it came from. It needs no DOM, so it works on a server too; [dom](dom.md) turns it into DOM for a canvas.

## Types
| Type | Meaning |
|---|---|
| `KpSourcePosition` | `line` and `column` (1-based) and `offset` (0-based) |
| `KpHtmlAttribute` | `name` (lower case), `value` (decoded; `null` when written without one, like `required`), `at` (absent for attributes a designer added) |
| `KpHtmlElement` | `type: 'element'`, `tag` (lower case), `attributes`, `children`, `at` |
| `KpHtmlText` | `type: 'text'`, decoded `text` |
| `KpHtmlComment` | `type: 'comment'`, `text` |
| `KpHtmlNode` | the union of the three |

## API
| Member | Meaning |
|---|---|
| `VOID_ELEMENTS` | Elements with no content or closing tag (`input`, `br`, `img`, ...) |
| `RAW_TEXT_ELEMENTS` | Elements whose content is text, not markup: `script`, `style`, `textarea`, `title` |
| `createElement(tag, attributes?, children?)` | A new element; names are lower-cased; a `null` value writes the attribute without a value |
| `createText(text)` | A new text node |
| `getAttribute(el, name)` | The value, `''` for an attribute with no value, `null` when absent |
| `hasAttribute`, `removeAttribute` | As named |
| `setAttribute(el, name, value)` | Keeps the attribute's place when it exists, else adds it last; `null` writes it without a value |
| `attributeMap(el)` | A `Map` of name to value (`''` for none), the shape `findCatalogItem` takes |
| `walkElements(nodes)` | Generator of `{ element, parent }`, depth first in document order; `parent` is `null` at the top |
| `textContent(node)` | The text a user reads; comments give `''` |
| `usedNames(nodes)` | The `ids` and `names` in use, so new ones can be made unique |
| `uniqueName(base, taken)` | `base`, else `base2`, `base3`, ... |

## Decisions and why
- **Attributes are an ordered list, not a map**, "in source order" (code comment), so writing the tree back keeps the order a person wrote.
- **`at` is optional.** Nodes and attributes a designer adds have none.
- **Names are lower case.** The parser and `createElement` lower-case them, so lookups are plain string comparisons. (The reason is not written in the code; HTML names are case-insensitive.)

## Related
[parse](parse.md) · [write](write.md) · [dom](dom.md) · [Authoring README](README.md)
