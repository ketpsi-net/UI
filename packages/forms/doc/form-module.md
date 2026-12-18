# form-module.ts
[Source](../src/form-module.ts) · Package: @ketpsi-net/ui-forms

## Purpose
The shape of a form's code (its `form.ts`), the context the code receives, and the registry that connects a module to the forms that name it.

## Usage
```ts
const invoice = defineFormModule({
  setup({ set }) {
    set('issued', new Date().toISOString().slice(0, 10));
  },
  actions: {
    async fetchRate({ get, request, set }) {
      const { rate } = await request<{ rate: number }>({ url: `/api/rates/${get('currency')}` });
      set('rate', rate);
    },
  },
  rules: {
    dueAfterIssue: ({ get }) => (get('due') < get('issued') ? 'Due date is before the issue date' : ''),
  },
});
registerFormModule('invoice', invoice); // <form kp-form-module="invoice">
```
In the markup: `<button data-action="fetchRate">` and `<input name="due" data-validate="dueAfterIssue">`.

## API
| Member | Meaning |
|---|---|
| `defineFormModule(module)` | Returns the module unchanged; only checks its types |
| `registerFormModule(name, module)` | Registers under a name. Registering again replaces the module and notifies the forms waiting for it |
| `getFormModule(name)` | The module or `undefined` |
| `KpFormModule` | `setup?(context)` (runs once the form is on the page, before `data-load-url` loads), `actions?`, `rules?`; every part is optional |
| `KpFormAction` | `(context, trigger, event) => unknown`. A returned promise marks the trigger busy until it settles |
| `KpFormRule` | `(context, control) => string`: a message when the field is wrong, else `''`, `null` or nothing |
| `KpFormContext` | See below |

`onFormModuleRegistered(name, listener, signal)` is used by the runtime and not exported from the package.

### KpFormContext
| Member | Meaning |
|---|---|
| `form` | The `<form>` element |
| `signal` | Aborted when the form leaves the page; pass it to anything that should stop then |
| `values()`, `get(name)` | The typed values (`get` gives `null` for a missing one) |
| `set(name, value)`, `setValues(values)` | Write through the components, then `refresh()` |
| `setError(name, message)` | A message under the field, as a server error, until the field changes; `''` clears it |
| `request(request)` | `formRequest` with the app's options, and the form's `signal` unless the request has its own |
| `run(action, trigger?, event?)` | Runs an action by name: a built-in `kp.*` one or one of the module's |
| `refresh()` | Recomputes `data-compute` fields and re-checks conditions and rules |

## Decisions and why
- **Plain functions, no framework.** A module is an object of functions, so it works the same in any host and can be tested without one.
- **A registry by name, not an import in the markup.** The markup says `kp-form-module="invoice"` and stays text; the app registers the code. A form whose module is not registered yet starts when it is (see [form-runtime](form-runtime.md)).
- **`defineFormModule` is an identity helper** that only checks types.
- **The context holds the form's `signal`**, so requests a form starts are cancelled when it leaves the page.
- **The module is trusted code**; see the security model in [index](index.md).

## Related
[form-runtime](form-runtime.md) · [request](request.md) · [Package README](README.md)
