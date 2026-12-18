# form-runtime.ts
[Source](../src/form-runtime.ts) · Package: @ketpsi-net/ui-forms

## Purpose
`KpFormRuntime` (`kp-form-module`, on `<form>`): runs a form from its markup and, when one is registered under the attribute's name, its code. It reacts to edits, keeps computed fields, conditions and rules up to date, runs actions and shows errors.

## Usage
```html
<form kp-form-module="invoice" data-load-url="/api/invoices/{query.id}" data-submit-url="/api/invoices">
  <select name="currency" kp-lookup="currencies" data-action="kp.request"
          data-url="/api/rates/{currency}" data-set="rate = response.rate"></select>
  <input name="rate" kp-number>
  <input name="total" kp-number readonly data-compute="round(amount * rate, 2)">
  <input name="end" type="date" data-valid-if="end >= start" data-message="End is before start">
  <button type="submit" data-success="Saved" data-error="Could not save">Save</button>
</form>
```
```ts
getBehavior(form, KpFormRuntime)?.context.refresh();
```

## Design mode
Inside a `kp-design` surface (a builder's canvas, [design](../../ui/doc/design/design.md)) the runtime does not run: `connected()` returns at once when the form has a `[kp-design]` ancestor. The form is drawn from its markup, but no computed field, condition, rule or action works, and `kp-form-module` code is not started.

## Scope of expressions
Every expression reads the form's typed values, `query` (the page's query string as an object, `query.id`) and, in `data-set`, `response` (the answer). See [expression](expression.md).

## Attributes
| Attribute | Behavior |
|---|---|
| `data-compute` | The field is set to the expression. Runs until nothing changes, at most five passes |
| `data-show-if` | `hidden` while false; the controls inside are disabled too, so they are not submitted |
| `data-enable-if` | The controls inside are disabled while false |
| `data-required-if` | Sets `required` on a field control (not on a section) |
| `data-valid-if` + `data-message` | Invalid while false; skipped while the field is empty. The message is `data-message`, else the browser's message, else `Invalid` |
| `data-validate="rule"` | Calls the module's rule; a message makes the field invalid. A rule that throws is logged and counts as valid |
| `data-clear-on="a, b"` | Writes `null` into the field when `a` or `b` changes (on `change`) |
| `data-action="name"` | A button (any non-field element) runs it on click, and a click on a submit button runs the action instead of submitting. A field runs it on `change`, or on `input` with `data-action-on="input"` |
| `data-then="a, b"` | Actions to run in order after the action succeeds |
| `data-success="text"` | A success toast after `kp.request`, `kp.submit` |
| `data-error="text"` | The toast title when the action fails; `none` shows no toast |
| `data-url` | The request URL; `{expression}` placeholders are filled and URL-encoded (`{{` `}}` for braces) |
| `data-method` | Default `GET` for `kp.request` and `kp.load`, `POST` for `kp.submit` |
| `data-body` | `form` (all values), a comma list of field names, or `none`. Default: `form`, but `none` for `GET` and `HEAD` |
| `data-set` | `field = expression` pairs separated by `;`, applied to the answer (`response`). Also for `kp.set`, with no request |
| `data-load-url`, `data-load-set` | On the form: loaded once the form starts (after `setup`); `data-load-set` maps the answer, otherwise its properties are written to the fields of the same name |
| `data-submit-url`, `data-submit-method` | On the form: submit is sent there (POST by default). Without `data-submit-url` the form submits natively (unless a button runs `kp.submit` through `data-action`, which then uses the trigger's `data-url`, else the form's `action`) |

A `disabled` field that was disabled by the runtime is re-enabled only for the reason the runtime gave (`data-kp-disabled-by` records `show` or `enable`), so a field disabled in the markup stays disabled.

## Built-in actions
| Action | Does |
|---|---|
| `kp.request` | Calls the trigger's `data-url`, then `data-set`, then `data-success` |
| `kp.submit` | Validates the form (through `kp-form` when present), then sends it to the trigger's `data-url`, else the form's `data-submit-url`, else `action`; applies `data-set`; shows `data-success`; fires `kp-form-submitted` with `detail.response`. An invalid form stops it without a toast, since its fields show why |
| `kp.load` | Fills the form from a web API (the form's `data-load-url`/`data-load-set`, or the trigger's own attributes), then fires `kp-form-loaded` with `detail.response` |
| `kp.set` | Writes fields from `data-set` with no request |
| `kp.reset` | Resets the form and refreshes |

An action name without `kp.` is looked up in the module's `actions`; an unknown one logs a warning. An action that returns a promise marks its trigger busy (`markBusy`) and ignores repeated runs until it ends.

## Errors
A failed action shows field messages from the server's validation problem under their fields (until the field changes), and a toast: the `data-error` text, else the error's message. Messages no field can show (read-only, or not in the form) are added to the toast. An abort is silent. Errors that are not request errors are also logged.

## Public API
`module` (the registered module or `undefined`), `context` (the `KpFormContext`), `refresh()`. Get the instance with `getBehavior(form, KpFormRuntime)`.

## Decisions and why
- **No runtime inside `kp-design`.** On a builder's canvas the form is drawn but doesn't run (code comment): `data-show-if` would hide the very fields the designer is placing and `data-compute` would rewrite them. The check is `host.closest('[kp-design]')`, made once when the runtime connects.
- **Listeners on the capture phase.** Rules and computed fields are up to date before `kp-field`, on the way down to the field, shows a message (code comment).
- **A module that is not registered yet.** The form keeps working from its markup and starts the module when `registerFormModule` is called; the markup alone starts at once.
- **Writes made by the runtime are not edits.** While it writes, `input` and `change` events are ignored, so a computed field does not clear server errors, trigger `data-action` or loop.
- **A server message holds until the field changes.** It clears on the next `input` or `change` of that field.
- **A rule's change is pushed to `kp-field`** through `refresh()`, so a message appears or goes away when another field changes, without an edit of its own to the field.
- **Messages no field can show go into the toast**, so a server error is never lost.
- **Disabled reasons are remembered**, so only what the runtime disabled is re-enabled.
- **`kp.submit` aborts quietly when invalid**, since fields already show their messages.
- **Declarative first, code second.** The attributes cover common cases without code; a module is for the rest. A module is trusted code; see the security model in [index](index.md).
- **At most five compute passes**: a limit so fields that depend on each other in a loop cannot hang the page. A longer chain does not settle in one change.

## Related
[expression](expression.md) · [values](values.md) · [request](request.md) · [form-module](form-module.md) · [design](../../ui/doc/design/design.md) · [Package README](README.md)
