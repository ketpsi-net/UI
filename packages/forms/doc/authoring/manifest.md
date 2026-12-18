# manifest.ts
[Source](../../src/authoring/manifest.ts) · Package: @ketpsi-net/ui-forms (subpath `@ketpsi-net/ui-forms/authoring`)

## Purpose
`formManifest(nodes)` describes the fields a form sends and the fixed rules on each (name, value type, `required`, `min` / `max`, lengths, `pattern`, lookup, `multiple`), as plain JSON. A builder publishes it next to the form's HTML, and a **server validates a submission against it**. Like the rest of authoring it works on the tree of [parse](parse.md) and needs no DOM, so it runs in Node.

```ts
const { nodes } = parseFormHtml(source);
if (checkFormTree(nodes).ok) {
  publish({ html: writeFormHtml(nodes), manifest: formManifest(nodes) });
}
```

## How it works
`formManifest(nodes): KpFormManifest` is `{ fields: KpFieldManifest[] }`.
1. It walks the tree and collects every `input`, `select`, `textarea` and `kp-list` / `kp-order-list` element that has a `name`, grouped by name (radios and checkboxes of one name are one field). Buttons (`button`, `submit`, `reset`, `image` inputs) are not fields.
2. For each name it reads the first control, and `has(attribute)` over all controls of the name.
3. **Value type** (`KpFieldValueType`): `string` (text, radio group, static select, mask, free text), `number` (`kp-number`, `type="number"`, range, rating), `boolean` (a lone checkbox; `nullable` with `kp-tristate`), `date`, `datetime`, `time` (`kp-date`, `kp-date` with `time`, `kp-time`, the native types), `file` (the uploader's reference with `upload`, a multipart part without), `lookup` (a select with `kp-lookup`; the value is the lookup's own type). With `multiple` the value is an array: a `multiple` select or file, several checkboxes with one name, `kp-tags`, a multiple or order list.
4. **Fixed rules**: `required`, `min` / `max` (numbers for `number` fields, the trimmed text for dates and times), `minLength`, `maxLength`, `pattern` (matched against the whole value), `mask` (the pattern or registered name; the value is the bare text without literals), `lookup`, `options` (the values of a static select's options, a radio group, a checkbox group, a list's `data-value`s), `accept`, `maxSize`, `maxFiles` for `kp-file`, `readonly` (still sent; set when every control of the name has `readonly`, or the field or a section around it does, as at runtime), and `disabled` when every control of the name is disabled (never sent).
5. **Conditions** (`KpFieldCondition { rule, expression, message?, from }`): the rules that depend on other fields or on code. From the field's own controls: `show-if`, `enable-if`, `required-if`, `valid-if` (with `message` from `data-message`), `validate` (the module rule's name), `compute`; `from: 'field'`. From each ancestor up to the `form` (a `kp-field` wrapper, fieldset, card): its `data-show-if` and `data-enable-if`, with `from: 'section'`.
6. **`required` with a condition.** `required` is `true` only when the field is `required` and no `show-if` or `enable-if` applies to it (on the field or around it) and it is not a checkbox group. Otherwise it is `false`; when the field is `required` and switchable, `requiredWhenShown` is `true`: it is required while it is shown and enabled.

## Decisions and why
- **A manifest for the server, next to the HTML.** The comment: "Plain JSON: send it next to the form's HTML." The builder saves the form as HTML; a server that receives submissions should not parse markup, so it gets the fixed facts as data and checks each submitted value against them.
- **Conditions stay on the client.** What depends on other fields or code (`data-required-if`, `data-valid-if`, the show/enable rules, `data-validate`, `data-compute`) is listed in `conditions` for the server to read, not evaluated or turned into a fixed rule. The manifest doesn't run the expression language, and `validate` rules are code of the form module, which runs in the browser.
- **A required field that can be hidden is not plainly `required`.** A hidden or disabled field isn't sent ([form-runtime](../form-runtime.md)), so a server that rejected its absence would refuse valid submissions. Hence `required: false` plus `requiredWhenShown`, and the conditions to evaluate (the comments of `required` and `requiredWhenShown`: the server then needs the form's own logic).
- **Run it on a form that passed `checkFormTree`.** The comment says so; the manifest trusts the checker's guarantees (known names, values per component) instead of checking again ([check](check.md)).
- **The first control of a name decides its type.** Controls of one name are one field; the radios and checkboxes of a group share a type, and `has(...)` looks across all of them for flags like `required`.

## Pitfalls
- The manifest says nothing about the form's `data-*` URL or action settings: only fields.
- `required` on a checkbox group (several checkboxes with one name) is never reported as `required`; a group of checkboxes sends the checked ones only.
- Only the first control of a name is read for `min`, `max`, `pattern`, `kp-mask`, the lookup and the options of a select; a name used by controls of different kinds gets the type of the first.
- A condition's `expression` is text in the form expression language ([expression](../expression.md)); the server needs its own evaluator, or the conditions are checked in the browser only.

## Related
[check](check.md) · [parse](parse.md) · [tree](tree.md) · [write](write.md) · [index](index.md) · [form-runtime](../form-runtime.md) · [values](../values.md) · [README](README.md)
