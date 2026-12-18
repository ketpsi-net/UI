# @ketpsi-net/ui-forms/authoring

Everything a visual form designer, or a server that receives forms, needs to work with a form written as HTML, without being a designer itself. It is published as the subpath `@ketpsi-net/ui-forms/authoring`, built as a second entry of the package (see "Build" below). Apps that only show forms import `@ketpsi-net/ui-forms` and never load it.

| Piece | What it does |
|---|---|
| [parse](parse.md) | `parseFormHtml`: reads a form's HTML into a plain tree with line and column positions, no DOM, strict |
| [tree](tree.md) | The tree types and the helpers to read and edit it |
| [issues](issues.md) | `KpFormIssue`: a problem with its severity, code, message and place |
| [check](check.md) | `checkFormHtml`, `checkFormTree`: is the form allowed, safe and consistent; plus an outline of its fields, ids, actions and rules |
| [write](write.md) | `writeFormHtml`: the tree back as tidy HTML |
| [dom](dom.md) | `createFormDom`, `treeNodeAt`: draw a tree on a canvas and map clicks back to tree nodes |
| [snippet](snippet.md) | `fillSnippet`: a catalog item as nodes with a unique name and id |
| [catalog](catalog.md) | `formCatalog` and the property lists: the components to offer and the settings each has |
| [describe](describe.md) | `describeElement`: what a clicked element is and which settings to show; `catalogByCategory` for a palette |
| [edit](edit.md) | `insertNodes`, `moveNode`, `removeNode`, `wrapNode`, `setGridSpan`, `duplicateNode` and the other tree edits of a designer |
| [mount](mount.md) | `mountForm`: check a form that comes from elsewhere and draw it safely |
| [manifest](manifest.md) | `formManifest`: the fields a form sends and their fixed rules, as JSON for a server to validate submissions |

## Using it from a designer
1. `parseFormHtml(source)` (or `checkFormHtml(source)`, which parses and checks). The parse issues and the checker's issues come back with their lines.
2. Show the issues (errors first; `checkFormHtml` sorts them) and `outline` (field names for a formula box, module actions for a list).
3. `createFormDom(nodes)` and append `fragment` to the canvas. The real components draw it.
4. **Select.** `treeNodeAt(dom, event.target)` maps a click to the tree node; `describeElement(nodes, node)` says which item it is, what to select (`root`) and which settings to show for the root and the control. `catalogByCategory()` gives the palette's groups.
5. **Edit** the **tree**, not the canvas: `setAttribute` and `removeAttribute` for settings, `fillSnippet(item, nodes)` with `insertNodes` for a component dragged from the palette, and `moveNode`, `removeNode`, `wrapNode`, `unwrapNode`, `setGridSpan`, `duplicateNode` from [edit](edit.md). Draw again. For undo, keep the `writeFormHtml` text of each step.
6. `checkFormTree(nodes)` after each edit; it needs no text and no positions. Highlight each issue with `issue.element` (select it on the canvas) and `issue.attribute`, and underline `issue.range` in the formula box. `expressionFunctions` (from `@ketpsi-net/ui-forms`) and `outline.fields` feed the box's suggestions, and `KpExpressionError.reason` is the message without the place.
7. **Publish.** `writeFormHtml(nodes)` gives the form's HTML and `formManifest(nodes)` its manifest, plain JSON: the builder sends the manifest next to the HTML. A server validates each submission against the manifest (field names, value types, `required`, `min` / `max`, lengths, `pattern`, lookups, options). Rules that depend on other fields or on code (`data-show-if`, `data-required-if`, `data-valid-if`, `data-validate`, `data-compute`) stay client-side: the manifest lists them as `conditions` and a field that can be hidden is not plainly `required` (see [manifest](manifest.md)).
8. Save the text. Reading that text again gives the same meaning, and writing it again gives the same text, so a person editing `form.html` and the designer can take turns.

```ts
import { checkFormHtml, checkFormTree, createFormDom, describeElement, fillSnippet, formCatalog, treeNodeAt, writeFormHtml } from '@ketpsi-net/ui-forms/authoring';

const { ok, issues, nodes, outline } = checkFormHtml(source, { actions: ['approve'], rules: ['dueAfterIssue'], lookups: ['currencies'] });
const dom = createFormDom(nodes);
canvas.append(dom.fragment);
canvas.addEventListener('click', event => {
  const node = treeNodeAt(dom, event.target as Node);
  if (node?.type === 'element') select(describeElement(nodes, node));
});

outline.form!.children.push(...fillSnippet(formCatalog.find(item => item.id === 'number')!, nodes, { label: 'Amount' }));
if (checkFormTree(nodes).ok) save(writeFormHtml(nodes));
```

## Using it on a server or in an admin screen
Call `checkFormHtml(source, { actions, rules, lookups, urls })` before storing or serving a form and refuse it when `ok` is false. It needs no DOM, so it runs in Node. Pass the module's action and rule names and the registered lookup names to have unknown ones reported, and `urls` (prefixes or patterns) so a stored form can call only those addresses.

To show a stored form in a page, `mountForm(host, html, { actions, rules, lookups, urls })` does the check and, only when it passes, draws the form in the host through `createFormDom`. A refused form leaves the host as it was and `result.issues` say why; with `strict: true` warnings refuse it too. See [mount](mount.md).

## Build
`packages/forms/vite.config.ts` passes `entries: { index: 'src/index.ts', 'authoring/index': 'src/authoring/index.ts' }` to `libraryConfig` in the root `vite.lib.ts`. With `entries`, each key becomes `dist/<key>.js` (the key `index` stays `index.js`); without it the config builds the single `src/index.ts` as before. `package.json` `exports` maps `./authoring` to `dist/authoring/index.js` and `dist/authoring/index.d.ts`. The root `tsconfig.json`, and `vitest.config.ts` alias `@ketpsi-net/ui-forms/authoring` to the source (before `@ketpsi-net/ui-forms`, which would otherwise take its prefix).

## Limits
- The checker does not run or check `form.ts` or `form.css`. `kp-mask` values and module code are not checked either.
- The catalog has English labels and descriptions only; a designer translates them.
- A few attributes of a component's parts are accepted from a fixed list (`KNOWN_KP_ATTRIBUTES`) instead of per component. See [check](check.md).

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | The public API of the subpath, and why it is separate |
| [tree](tree.md) | `KpHtmlNode` and the helpers |
| [parse](parse.md) | `parseFormHtml`, `decodeEntities` |
| [issues](issues.md) | `KpFormIssue` |
| [check](check.md) | `checkFormHtml`, `checkFormTree`, `outlineForm`, the issue codes |
| [write](write.md) | `writeFormHtml` |
| [dom](dom.md) | `createFormDom`, `treeNodeAt` |
| [snippet](snippet.md) | `fillSnippet` |
| [catalog](catalog.md) | `formCatalog`, `findCatalogItem`, the property lists |
| [describe](describe.md) | `describeElement`, `catalogByCategory` |
| [edit](edit.md) | `findPlace`, `insertNodes`, `moveNode`, `setGridSpan`, `duplicateNode` and the rest of the tree edits |
| [mount](mount.md) | `mountForm` |
| [manifest](manifest.md) | `formManifest`, `KpFormManifest`, `KpFieldManifest`, `KpFieldCondition`, `KpFieldValueType` |

Back to the [package README](../README.md) · [root README](../../../../README.MD).
