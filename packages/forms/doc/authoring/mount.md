# mount.ts
[Source](../../src/authoring/mount.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Shows a form whose HTML comes from somewhere else (a server, a database) safely. `mountForm(host, html, options)` checks the HTML first and draws it only when it passes. It is for forms edited at run time by people who are not developers: give it the module's action and rule names and the addresses the form may call. It needs a DOM.

## Usage
```ts
const result = mountForm(document.querySelector('#host')!, html, {
  actions: ['approve'], rules: ['dueAfterIssue'], lookups: ['currencies'],
  urls: ['/api/', /^https:\/\/api\.example\.com\//],
});
if (!result.form) showIssues(result.issues); // the host is unchanged
```

## API
| Member | Meaning |
|---|---|
| `mountForm(host, html, options?)` | Returns a `KpMountResult` |
| `KpMountOptions` | The [check](check.md) options (`actions`, `rules`, `lookups`, `urls`) plus `strict` |
| `strict` | Also refuse a form that has warnings. Default `false`: warnings are reported but the form is shown |
| `KpMountResult` | A `KpFormCheck` (`ok`, `issues`, `nodes`, `outline`) plus `form`, the `<form>` now in the host; absent when the form was refused |

## How it works
1. `checkFormHtml(html, options)`.
2. If the check has errors, or `strict` is set and there is any issue, it returns the check and does nothing else: the host keeps its content.
3. Otherwise it draws the tree with `createFormDom` (see [dom](dom.md)) in the host's document, replaces the host's children with the fragment, and returns the check plus `form`.
The behaviors (`kp-form-module` and the components) start as soon as the form is in the page.

## Decisions and why
- **Check, then draw through `createFormDom`.** The file comment says the form is checked first and drawn through `createFormDom`, "which never runs scripts". The checker refuses unsafe markup and the canvas builder leaves it out as well.
- **A refused form leaves the host as it was** (code comment), so a failed update does not blank a form that is already showing.
- **Warnings do not refuse by default.** A warning means it works but probably not as meant; `strict` is for callers that want a clean form.
- **`urls` travels in the same options**, so the server flow and the browser flow use the same rules; see [check](check.md) for what it allows and why.

## Pitfalls
- **With `strict`, `ok` is `false` when warnings refused the form**, even though the check found no errors; `result.form` is set only when the form is shown.
- The checker does not check module code (see [check](check.md), Limits); the module the form names must be registered by the app.

## Related
[check](check.md) · [dom](dom.md) · [Authoring README](README.md)
