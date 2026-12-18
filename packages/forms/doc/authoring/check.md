# check.ts
[Source](../../src/authoring/check.ts) · Package: @ketpsi-net/ui-forms

## Purpose
Checks a form's HTML before it is used or opened in a designer: that it reads cleanly, holds one form, uses only markup a form needs (no scripts, frames or `on...` handlers, no `javascript:` URLs), and that its formulas, URLs, actions and field names make sense. Each problem comes with its line. It needs no DOM, so a server can check a form it receives before storing or serving it.

## Usage
```ts
const check = checkFormHtml(source, { actions: ['approve'], rules: ['dueAfterIssue'], lookups: ['currencies'] });
if (!check.ok) for (const issue of check.issues) console.log(issue.severity, issue.code, issue.at?.line, issue.message);
const names = check.outline.fields.map(field => field.name); // for a formula box
```

## API
| Member | Meaning |
|---|---|
| `checkFormHtml(source, options?)` | Parses (`parseFormHtml`) and checks. The parse issues and the check issues come back together |
| `checkFormTree(nodes, options?)` | Checks a tree a designer has edited, without writing it out first. Its issues have no positions for markup that has none |
| `outlineForm(nodes)` | The outline alone, without checking |
| `KpFormCheck` | `ok` (no errors; warnings are allowed), `issues` (errors first, then warnings, each in source order; issues with no place go last), `nodes`, `outline` |
| `KpFormCheckOptions` | `actions`: the module's action names; `rules`: its rule names; `lookups`: the registered lookup names. When given, other names are reported as warnings. When omitted, those names are not checked |
| `urls` (option) | The web addresses the form may call (`data-url`, `data-load-url`, `data-submit-url`, `<form action>`): prefixes (`/api/`, `https://api.example.com/`) or `RegExp`s. When given, any other address is an error (`url-not-allowed`). See "Allowed addresses" below. When omitted, addresses are not restricted |
| `KpFormOutline` | `form` (the first `<form>`), `fields`, `ids`, `actions` (module actions used in `data-action` and `data-then`, not `kp.*`), `rules` (names used in `data-validate`) |
| `KpFormField` | `name`, `element` (the control; the first one for a group), `item` (the catalog id, when the catalog knows it). A field is an `input`, `select` or `textarea` with a `name`, or a `kp-list` or `kp-order-list` with a `name` (they submit through a stand-in); radios and checkboxes of one name are one field |
| `BUILT_IN_ACTIONS` | `kp.request`, `kp.submit`, `kp.load`, `kp.set`, `kp.reset` |
| `isUnsafeElement(tag)`, `isUnsafeAttribute(tag, name, value)` | The same tests the checker uses; [dom](dom.md) uses them to leave markup out of a canvas |

## What is checked
- **Structure.** The file holds one `<form>` and nothing but comments and spaces around it; no `<form>` inside a form.
- **Elements.** Only a fixed list of elements is allowed (layout, form controls, text, lists, tables, `details`, `a`, `img`, `progress`, `meter`, `dialog` and the like). A list of unsafe elements (`script`, `style`, `iframe`, `frame`, `frameset`, `object`, `embed`, `applet`, `link`, `meta`, `base`, `template`, `svg`, `math`, `noscript`, `portal`, `slot`) and any custom element (a tag with `-`) are refused.
- **Attributes.** `on...` handlers, `srcdoc` and `is` are refused; URL attributes (`href`, `src`, `action`, `formaction`, `poster`, `cite`, `background`, `ping`, `srcset`, ...) may not be `javascript:` or `vbscript:` (spaces and control characters inside the scheme are ignored, as browsers do), nor `data:` unless it is `src` of an `img` with `data:image/png|jpeg|jpg|gif|webp|avif;`. A `style` with `url(`, `expression(`, `@import`, `behavior:` or `-moz-binding` is refused. Other attributes must be global, `aria-*`, `data-*`, native to the element, a setting the catalog or runtime knows, or in `KNOWN_KP_ATTRIBUTES`; anything else is a warning.
- **Expressions.** `data-compute`, `data-show-if`, `data-enable-if`, `data-required-if` and `data-valid-if` are compiled with `compileExpression`; the names they read must be fields (plus `query`). `data-set` and `data-load-set` are compiled with `compileAssignments`; the target must be a field, and the expression may also read `response` and `query`. `data-url`, `data-load-url`, `data-submit-url` and `<form action>` are URL templates: each `{...}` is compiled as an expression, `{{` and `}}` are skipped. `data-clear-on` and `data-body` (unless `form` or `none`) must list field names. A name with a `.` is a path and is not checked as a field.
- **Actions, rules, lookups.** `data-action` and `data-then`: a `kp.` name must be built in; other names are checked against `options.actions` when given. `data-validate` against `options.rules`; `kp-lookup` against `options.lookups`.
- **Values per component.** An attribute whose spec is a `choice` (for example `data-method`, `span`, `data-action-on`) must have one of its choices, compared also in upper case. The spec is the one of the component the element actually is (see Decisions).
- **Ids, names, labels.** An `id` used twice, two fields with the same `name` (radios and checkboxes excluded), and a `<label for>` with no element of that id.

## Allowed addresses (`urls`)
- The part of the address before the first `{` (trimmed) is the fixed start. A string rule matches when the fixed start begins with it; a `RegExp` is tested on the whole template, braces included.
- A prefix that does not end with `/` must end at a path boundary: `/api` allows `/api`, `/api/x`, `/api?x` and `/api#x`, but not `/apix`.
- A relative prefix (`/api/`) never allows an absolute address (`https://...`) or a `//host` one, even though `//host` starts with `/`. Only a prefix that is itself absolute or `//` can allow them.
- A template that starts with a placeholder (`{base}/x`) has an empty fixed start, so no string prefix allows it; only a `RegExp` can.
- An address that is empty is not checked. An address already refused as `url` (`javascript:` and the like) is reported only as `url`.

## Issue fields
Issues from the checker (not the parser's `syntax` ones) have `element` (the element it is about) and, when it is about an attribute, `attribute`; `expression` issues also have `range`, the place inside the attribute's value. For a URL template the range is shifted to the placeholder's position, for `data-set` and `data-load-set` to the failing part. See [issues](issues.md). A designer selects `issue.element` on the canvas and underlines `range` in the formula box.

## Issue codes
| Code | Severity | Meaning |
|---|---|---|
| `syntax` | error | The parser could not read the markup as written (see [parse](parse.md)) |
| `root` | error | The file does not hold exactly one `<form>` at the top |
| `module` | warning | `<form>` has no `kp-form-module`, so its `data-*` attributes do nothing |
| `element` | error | A custom element, an element not in the allowed list, or a `<form>` inside a form |
| `script` | error | An unsafe element (script, frame, `template`, ...), an `on...` handler or `srcdoc`; also the `is` attribute |
| `style` | error | A `style` attribute with `url(`, `expression(`, `@import`, `behavior:` or `-moz-binding` |
| `url` | error | An unsafe URL (`javascript:`, `vbscript:`, a `data:` that is not an image on `img src`), in an attribute or a URL template. |
| `url-not-allowed` | error | With the `urls` option: a URL attribute whose address matches none of the allowed prefixes or patterns. Not reported for an address already refused as `url` |
| `expression` | error | A formula, assignment or URL placeholder the expression language cannot compile. Carries a `range` |
| `unknown-field` | warning | A formula, assignment, `data-clear-on` or `data-body` names a field the form does not have |
| `attribute` | warning | An attribute neither the element nor the library reads (a `kp-` one says it is not an attribute of the library) |
| `action` | error / warning | Error: a `kp.` name that is not built in. Warning: a name the module's `actions` list does not have |
| `rule` | warning | `data-validate` names a rule the module's `rules` list does not have |
| `lookup` | warning | `kp-lookup` names a lookup not in the `lookups` list |
| `value` | error / warning | A value that is not one of the choices: error on a `data-*` attribute (it would fail at run time), warning on any other |
| `duplicate-id` | error | An `id` is used twice |
| `duplicate-name` | warning | Two fields have the same `name`; only one is read |
| `label-for` | warning | `<label for>` names an id that does not exist |

## Decisions and why
- **The parser is stricter than a browser.** See [parse](parse.md): every element must be closed and nothing is guessed, so what the checker and a designer see is what runs. `<x/>` on a non-void element is an error because a browser would leave the element open.
- **Errors versus warnings.** The `KpFormIssue` comment: an error means the form must not be used as it is (unsafe, unreadable, or it would fail at run time); a warning means it works but probably not as meant (a name no field has, an attribute no component reads). So `ok` ignores warnings, and a server can refuse on `ok` alone. A wrong `data-*` choice value is an error because the runtime would fail on it; a wrong plain attribute value is a warning. Names from the module (`actions`, `rules`, `lookups`) are warnings, since the caller may pass an incomplete list. The reason for that last point is not written in the code.
- **Values are checked per component.** The code comment on `propertiesOf`: `variant` means one thing on a button and another on a card, so each element is checked against the settings of the catalog item it is (found with `findCatalogItem`), plus the runtime's settings, which mean the same everywhere. For a field item the control's settings apply to the control and the host's to the `kp-field`.
- **Unsafe markup is reported, not removed.** The checker never changes the tree; [dom](dom.md) separately leaves unsafe markup out of a canvas.
- **The checker and the designer share the catalog.** The checker takes the list of known attributes from [catalog](catalog.md), so the designer and the checker always agree (code comment).
- **No DOM.** So a server can check what it receives (code comment).
- **`urls` is an allow list, and it is optional.** The code comment: a stored form must not be able to send its values elsewhere. Why it is off by default is not written in the code. A prefix needs a path boundary and a relative prefix never allows an absolute address so that `/api` does not allow `/apix` and `/api` does not allow `//evil.example`.
- **The place of an error is one character.** `expressionError` puts `range` at the expression's error position and makes it one character wide; the error carries a position, not a span.

## Pitfalls
- A `RegExp` is used through a copy without its `g` and `y` flags, so its `lastIndex` never changes the answer.
- The `urls` rules read the attribute as written, so an address built only from placeholders cannot be judged by a prefix.

## Limits
- It does not run or check `form.ts` or `form.css`; module code is not checked.
- `kp-mask` values (a registered mask name or a pattern) are not checked.
- Some attributes of a component's parts (`kp-card-header`, `kp-tab`, `kp-timeline-marker`, `kp-checkbox`, `kp-radio`, ...) are accepted from a fixed list, `KNOWN_KP_ATTRIBUTES`, instead of per component. A misspelled one among them is not found.
- Issue messages are English only.

## Related
[parse](parse.md) · [issues](issues.md) · [catalog](catalog.md) · [dom](dom.md) · [mount](mount.md) · [expression](../expression.md) · [form-runtime](../form-runtime.md) · [Authoring README](README.md)
