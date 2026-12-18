# write.ts
[Source](../../src/authoring/write.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Writes a `KpHtmlNode` tree back as tidy HTML, so a designer's save is readable and a person and the designer can take turns editing `form.html`.

## Usage
```ts
const html = writeFormHtml(nodes, { indent: '    ', width: 100 });
```

## API
| Member | Meaning |
|---|---|
| `writeFormHtml(nodes, options?)` | The HTML text, ending with a newline |
| `KpWriteOptions.indent` | One level of indentation. Default two spaces |
| `KpWriteOptions.width` | A start tag longer than this puts each attribute on its own line. Default 120 |
| `KpWriteOptions.newline` | End of line. Default `\n` |

## Behavior
- One element per line, indented; attributes in their order. A tag too long for `width` gets one attribute per line, with the closing `>` after the last. Void elements are written `<input ... />`.
- An element whose content is only text and inline elements (`a`, `b`, `span`, `strong`, `code`, `br`, ...) stays on one line, with spaces collapsed. This keeps the text of labels and buttons on the tag's line.
- `script`, `style`, `textarea` and `pre` are written exactly as they are: spaces and line breaks are part of the value. The text of `textarea` and `pre` is escaped; that of `script` and `style` is not.
- Whitespace-only text is dropped. Text is escaped (`&`, `<`, `>` and the non-breaking space as `&nbsp;`); attribute values escape `&`, `"` and the non-breaking space. Comments are written as they are in block content and left out inside inline content.
- An attribute with no value is written as its bare name.

## Decisions and why
- **Round trip.** Reading what it writes gives a tree with the same meaning (spaces in text collapse, whitespace between elements goes), and writing that again gives the same text. The tests check this on the sample invoice form: the meaning (tags, attributes, text with collapsed spaces, comments; positions and whitespace-only text ignored) is the same, and writing again gives the same text.
- **Spaces are collapsed outside `pre` and `textarea`**, as HTML shows them. Non-breaking spaces are written as `&nbsp;`, so they are kept.
- **Attributes keep their order** (they are never sorted), as the tree holds them.

## Related
[tree](tree.md) · [parse](parse.md) · [Authoring README](README.md)
