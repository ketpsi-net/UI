# @ketpsi-net/ui-forms

Forms for KetPsi.UI written as HTML, CSS and TS, as an optional package on top of [@ketpsi-net/ui-core](../../core/doc/README.md) and [@ketpsi-net/ui](../../ui/doc/README.md). A form is a folder:

- `form.html`: the markup, with `kp-*` components and `data-*` attributes.
- `form.css` (optional): the form's own styles, scoped to it (for example with `@scope`) and using `--kp-*` tokens.
- `form.ts` (optional): a module from `defineFormModule` with `setup`, `actions` and `rules`. Plain functions, no framework.

`<form kp-form-module="name">` runs the markup and the module registered with `registerFormModule(name, module)`. The plugin is `kpForms`. Most forms need no code: computed fields, conditions, rules and calls to a web API are written as attributes, in a small safe expression language that is parsed and never run as JavaScript.

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { kpForms, registerFormModule, defineFormModule, configureFormRequests } from '@ketpsi-net/ui-forms';

KetPsiUI.use(kpForms);
configureFormRequests({ baseUrl: 'https://host', headers: () => ({ Authorization: `Bearer ${token()}` }) });
registerFormModule('invoice', defineFormModule({
  rules: { dueAfterIssue: ({ get }) => (get('due') < get('issued') ? 'Due date is before the issue date' : '') },
}));
```

```html
<form kp-form-module="invoice" data-load-url="/api/invoices/{query.id}" data-submit-url="/api/invoices">
  <div kp-field><label>Amount</label><input name="amount" kp-number required></div>
  <div kp-field><label>Rate</label><input name="rate" kp-number></div>
  <div kp-field><label>Total</label><input name="total" kp-number readonly data-compute="round(amount * rate, 2)"></div>
  <div kp-field data-show-if="total > 1000"><label>Approver</label><input name="approver" data-required-if="total > 1000"></div>
  <button type="submit" kp-button data-success="Saved">Save</button>
</form>
```

## Attributes
| Attribute | On | Meaning |
|---|---|---|
| `data-compute="expr"` | field | Keeps the field equal to the expression |
| `data-show-if`, `data-enable-if` | field or section | Shows (otherwise `hidden`, and the controls inside are disabled) or enables while the expression is true |
| `data-required-if` | field | Sets `required` while the expression is true |
| `data-valid-if` + `data-message` | field | The field is invalid while the expression is false and the field is not empty; the message is `data-message` |
| `data-validate="rule"` | field | Runs the module's rule of that name |
| `data-clear-on="a, b"` | field | Empties the field when `a` or `b` is changed |
| `data-action="name"` (+ `data-action-on="input"`) | button or field | Runs an action: on click for a button, on `change` (or `input`) for a field |
| `data-url`, `data-method`, `data-body`, `data-set`, `data-then`, `data-success`, `data-error` | action trigger | Set up the built-in actions, see [form-runtime](form-runtime.md) |
| `data-load-url`, `data-load-set`, `data-submit-url`, `data-submit-method` | `<form>` | Fill the form from a web API when it starts, and send it on submit |

Built-in actions: `kp.request`, `kp.submit`, `kp.load`, `kp.set`, `kp.reset`. Events on the form: `kp-form-loaded` and `kp-form-submitted` (both bubble, with `detail.response`).

## Server errors
When a request fails with an ASP.NET Core validation problem (`errors: { Name: [...] }`), each message shows under its field, with the name camelCased, until the field changes. A message no field can show (a read-only field, or a name the form doesn't have) goes into the toast with the error's title.

## Example
[`fixtures/invoice-form.html`](../src/authoring/fixtures/invoice-form.html) is a sample form: a receipt or payment with a currency whose rate comes from a web API, computed amounts and conditional fields.

## Limits
- There is no visual builder yet and no Angular, Vue or React exporters yet. They are planned next (see the [roadmap](../../../docs/roadmap.md), phase 12). The parser, the checker for the HTML subset a form may use, the writer and the component catalog they need exist in the [authoring](authoring/README.md) subpath.
- `data-compute` runs at most five passes per change; fields that depend on each other in a loop stop there.
- Expression names cannot contain `-` (it is minus). A field called `due-date` cannot be read in an expression.

## Authoring tools
`@ketpsi-net/ui-forms/authoring` is a second entry of the package, for a visual designer or a server that receives forms: it reads a form's HTML into a tree with line numbers, checks it (allowed markup, no scripts, formulas, actions, names), writes it back tidily, draws it on a canvas and offers a catalog of components. Apps that only show forms never load it. See the [authoring README](authoring/README.md).

```ts
import { checkFormHtml } from '@ketpsi-net/ui-forms/authoring';
if (!checkFormHtml(source, { actions: ['approve'] }).ok) throw new Error('Form refused');
```

## Layout
| Folder | Contents |
|---|---|
| `src` | `expression.ts`, `values.ts`, `request.ts`, `form-module.ts`, `form-runtime.ts`, `index.ts`, and specs for the expression language and the runtime |
| `src/authoring` | The `@ketpsi-net/ui-forms/authoring` subpath: `tree.ts`, `parse.ts`, `issues.ts`, `check.ts`, `write.ts`, `dom.ts`, `snippet.ts`, `catalog.ts`, `describe.ts`, `edit.ts`, `mount.ts`, `manifest.ts`, `index.ts` and their specs |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public API list, the `kpForms` plugin and the security model |
| [expression](expression.md) | The safe expression language: syntax, functions, `compileExpression`, `compileAssignments`, `fillTemplate` |
| [values](values.md) | Reading and writing a form's values through its components |
| [request](request.md) | `configureFormRequests`, `formRequest`, `KpRequestError` |
| [form-module](form-module.md) | `defineFormModule`, the context, actions and rules, the module registry |
| [form-runtime](form-runtime.md) | `kp-form-module`: the attributes, the built-in actions, errors |
| [authoring](authoring/README.md) | The `@ketpsi-net/ui-forms/authoring` subpath: parser, checker, writer, canvas helpers, catalog ([index](authoring/index.md), [tree](authoring/tree.md), [parse](authoring/parse.md), [issues](authoring/issues.md), [check](authoring/check.md), [write](authoring/write.md), [dom](authoring/dom.md), [snippet](authoring/snippet.md), [catalog](authoring/catalog.md), [describe](authoring/describe.md), [edit](authoring/edit.md), [mount](authoring/mount.md), [manifest](authoring/manifest.md)) |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
