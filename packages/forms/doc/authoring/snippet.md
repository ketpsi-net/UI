# snippet.ts
[Source](../../src/authoring/snippet.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Turns a catalog item's snippet into tree nodes ready to insert into a form, with a name and an id that are unique in that form.

## Usage
```ts
const item = formCatalog.find(entry => entry.id === 'number')!;
const nodes = fillSnippet(item, formNodes, { name: 'amount', label: 'Amount' });
form.children.push(...nodes);
```

## API
| Member | Meaning |
|---|---|
| `fillSnippet(item, form?, values?)` | Returns the item's markup as nodes. `form` is the tree it is going into (default none). `values.name` and `values.label` are optional |

## Behavior
- `{name}`, `{id}` and `{label}` in the snippet are replaced; the values are HTML-escaped.
- `name` is `values.name`, else the item's id with characters outside `a-z A-Z 0-9 _ $` removed (`date-range` gives `daterange`), and gets a number when the form already uses it (`amount`, `amount2`).
- `id` is `field-<name>`, made unique against the form's ids the same way.
- `label` is `values.label`, else the item's label.
- The snippet is read with `parseFormHtml`; whitespace-only text at the top is dropped. Parse issues are ignored: the catalog's snippets are expected to be well formed (`catalog.spec.ts` parses each with the browser's parser and checks it matches its item).

## Decisions and why
- **Unique against the form** with a number suffix (`amount2`), using `usedNames` and `uniqueName` from [tree](tree.md). The reason for numbered names is not stated in the code.
- **Snippets are parsed with the same parser as files**, so inserted nodes are the same kind of tree and carry no positions.

## Related
[catalog](catalog.md) · [tree](tree.md) · [parse](parse.md) · [Authoring README](README.md)
