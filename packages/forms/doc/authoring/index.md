# index.ts
[Source](../../src/authoring/index.ts) · Package: @ketpsi-net/ui-forms (subpath `@ketpsi-net/ui-forms/authoring`)

## Purpose
The public API of `@ketpsi-net/ui-forms/authoring`: what a form designer or a server needs to read, check, write and draw forms written as HTML, and the catalog of components to offer. Importing it registers nothing.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `parseFormHtml`, `decodeEntities`, `KpParseResult` | function, function, type | [parse](parse.md) |
| `KpHtmlNode`, `KpHtmlElement`, `KpHtmlText`, `KpHtmlComment`, `KpHtmlAttribute`, `KpSourcePosition` | types | [tree](tree.md) |
| `createElement`, `createText`, `getAttribute`, `hasAttribute`, `setAttribute`, `removeAttribute`, `attributeMap`, `walkElements`, `textContent`, `usedNames`, `uniqueName` | functions | [tree](tree.md) |
| `VOID_ELEMENTS`, `RAW_TEXT_ELEMENTS` | constants | [tree](tree.md) |
| `KpFormIssue` | type | [issues](issues.md) |
| `checkFormHtml`, `checkFormTree`, `outlineForm`, `isUnsafeElement`, `isUnsafeAttribute`, `BUILT_IN_ACTIONS` | functions, constant | [check](check.md) |
| `KpFormCheck`, `KpFormCheckOptions`, `KpFormField`, `KpFormOutline` | types | [check](check.md) |
| `writeFormHtml`, `KpWriteOptions` | function, type | [write](write.md) |
| `createFormDom`, `treeNodeAt`, `KpFormDom` | functions, type | [dom](dom.md) |
| `fillSnippet` | function | [snippet](snippet.md) |
| `describeElement`, `catalogByCategory`, `KpElementDescription` | functions, type | [describe](describe.md) |
| `findPlace`, `ancestorsOf`, `contains`, `insertNodes`, `removeNode`, `moveNode`, `wrapNode`, `unwrapNode`, `setGridSpan`, `cloneNode`, `duplicateNode` | functions | [edit](edit.md) |
| `KpNodePlace`, `KpInsertPosition`, `KpCellSpan` | types | [edit](edit.md) |
| `mountForm`, `KpMountOptions`, `KpMountResult` | function, types | [mount](mount.md) |
| `formManifest` | function | [manifest](manifest.md) |
| `KpFormManifest`, `KpFieldManifest`, `KpFieldCondition`, `KpFieldValueType` | types | [manifest](manifest.md) |
| `formCatalog`, `behaviorProperties`, `actionProperties`, `formProperties`, `findCatalogItem` | constants, functions | [catalog](catalog.md) |
| `KpCatalogItem`, `KpCatalogCategory`, `KpCatalogMatch`, `KpPropertySpec`, `KpPropertyKind` | types | [catalog](catalog.md) |

## Decisions and why
- **A subpath, not part of the main entry.** The comment in `packages/forms/vite.config.ts`: apps that show forms never load the authoring tools (parser, checker, writer, catalog). It is a second build entry of the same package (the `entries` option of `libraryConfig`), not a separate package.
- **No DOM except in [dom](dom.md) and [mount](mount.md).** Parsing, checking, writing and the catalog work on a plain tree, so a server can use them (the comments of `check.ts` and `tree.ts`).

## Related
[Authoring README](README.md) · [Package index](../index.md)
