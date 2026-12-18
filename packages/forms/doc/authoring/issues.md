# issues.ts
[Source](../../src/authoring/issues.ts) · Package: @ketpsi-net/ui-forms

## Purpose
The one shape for a problem found in a form's files, shared by the parser and the checker.

## API
| Field | Meaning |
|---|---|
| `severity` | `error`: the form must not be used as it is (unsafe, unreadable, or it would fail at run time). `warning`: it works, but probably not as meant (a name no field has, an attribute no component reads) |
| `code` | A stable kind for filtering and tests: `syntax`, `element`, `script`, `url`, `expression`, ... The full list is in [check](check.md) |
| `message` | What is wrong, in one sentence, in English |
| `at` | `KpSourcePosition` (line, column, offset); absent for markup a designer added, which has no place in a file yet |
| `element` | The `KpHtmlElement` the issue is about, so a designer can select it even when it has no place in a file. Absent for syntax issues, and for a `root` issue when the file holds no element at all |
| `attribute` | The name of the attribute it is about, when it is about one |
| `range` | `{ start, end }` for a formula, URL template or assignment: where in the attribute's value the problem is (0-based, `end` exclusive), so an editor can underline it. Today `check.ts` fills it only for `expression` issues, and the range is one character wide: it starts where the expression error is and ends one character later (clipped to the value, so it can be empty at the end of the value) |

## Decisions and why
- **A stable `code` next to the message**, so a designer can filter or style by kind and tests do not depend on wording (the code comment: "for filtering and tests").
- **`at` is optional.** A tree edited in a designer has no source positions.
- **`element`, `attribute` and `range` next to `at`.** Per the code comments, a designer must be able to select the element even when it has no line (markup it added itself), and an editor needs the place inside a formula to underline it. The `range` is relative to the attribute's value, not to the file.

## Related
[parse](parse.md) · [check](check.md) · [Authoring README](README.md)
