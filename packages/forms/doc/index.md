# index.ts
[Source](../src/index.ts) · Package: @ketpsi-net/ui-forms

## Purpose
The public API of `@ketpsi-net/ui-forms`, and the `kpForms` plugin. The package is ESM and depends on `@ketpsi-net/ui-core` and `@ketpsi-net/ui` (it reads and writes values through the components, and uses `kp-form`, `kp-field`, `markBusy` and `toast`). It has no CSS of its own.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `kpForms` | plugin: `KetPsiUI.use(kpForms)` defines `KpFormRuntime` (plugin name `@ketpsi-net/ui-forms`) | this page |
| `KpFormRuntime` | behavior (`kp-form-module`) | [form-runtime](form-runtime.md) |
| `defineFormModule`, `registerFormModule`, `getFormModule` | functions | [form-module](form-module.md) |
| `KpFormModule`, `KpFormContext`, `KpFormAction`, `KpFormRule` | types | [form-module](form-module.md) |
| `compileExpression`, `compileAssignments`, `fillTemplate` | functions | [expression](expression.md) |
| `expressionFunctions` | constant | [expression](expression.md) |
| `KpExpression`, `KpExpressionError` | type, error class | [expression](expression.md) |
| `readValues`, `writeValue`, `writeValues` | functions | [values](values.md) |
| `configureFormRequests`, `formRequest`, `KpRequestError` | functions, error class | [request](request.md) |
| `KpFormRequest`, `KpFormRequestOptions` | types | [request](request.md) |

`onFormModuleRegistered`, `controlsNamed` and `sameValue` are internal and not exported from the package.

The authoring tools (parser, checker, writer, canvas helpers, catalog) are not exported from here. They are the separate subpath `@ketpsi-net/ui-forms/authoring` (`dist/authoring/index.js`), so apps that only show forms never load them. Its API is listed in [authoring/index](authoring/index.md).

## Decisions and why
- **A separate package, not part of `@ketpsi-net/ui`.** Plain components stay usable without a form runtime. The package depends on `@ketpsi-net/ui` for the components it reads and writes.
- **Importing registers nothing.** `KetPsiUI.use(kpForms)` defines the behavior (`sideEffects: false`).
- **A form's TS is code, so forms are written by trusted developers.** A `form.ts` can do anything any module of the app can. Forms are therefore authored by trusted developers, reviewed and built with the app like any other source; they are not data that a user, a tenant or a server may send in. The expression language exists so that the markup itself never needs code: an attribute such as `data-compute` or `data-show-if` is parsed into a tree and evaluated against the form's values, with no `eval`, no `Function` and no access to globals.
- **No framework in the form.** A form is HTML, CSS and plain functions, so the same folder can later be exported to Angular, Vue or React instead of being rewritten (the exporters are not built yet).

## Related
[Package README](README.md)
