# read-only.ts
[Source](../../src/internal/read-only.ts) · Package: @ketpsi-net/ui (not exported)

## Purpose
`guardReadOnly(root, signal)` makes read-only controls look and act read-only. `kp-field` and `kp-form` both call it on their host. HTML honors `readonly` only on text boxes, and even there the box stays a tab stop with a caret and selectable text. On a select, checkbox or radio, HTML ignores `readonly`, and `disabled` drops the value from the form.

```html
<div kp-field><label>Code</label><input name="code" readonly></div>
<div kp-field><label>Status</label><select name="status" readonly>…</select></div>
<fieldset kp-field readonly><legend>Kind</legend>…radios…</fieldset>
<label><input type="checkbox" name="inquiry" readonly> Inquiry</label>   <!-- inside a kp-form -->
```

## How it works
- **What is read-only.** A `kp-field` is read-only when it or an element around it has `readonly` (a date range's `fieldset` makes both its dates read-only), or when its control has it. For a list, `readonly` goes on the `kp-list` element. For a fieldset group, every radio or checkbox in it must have `readonly` (`isReadOnlyField`). Outside a field, any `input`, `select`, `textarea` or `kp-list` with `readonly` is read-only, together with the `label` around it.
- **No tab stop.** Every focusable element in a read-only part gets `tabindex="-1"`: the control, a lookup's button, a date's calendar button, prefix and suffix buttons, list items. The old value is saved in `data-kp-tabindex` and put back when the part stops being read-only, or when the guard ends.
- **No changes.** Capture listeners on the root stop these events inside a read-only part before the control or a component sees them: `pointerdown`, `mousedown`, `click`, `dblclick`, `auxclick`, `beforeinput`, `paste`, `cut`, `drop`, `dragstart`, and every `keydown` except Tab. Each is stopped with `preventDefault` and `stopImmediatePropagation`. As a result:
  - pressing never focuses the control or selects text;
  - a select or lookup never opens;
  - a checkbox or radio doesn't toggle, even through its label;
  - list items can't be picked;
  - typing, paste and drop do nothing.
- **Says so.** Selects, checkboxes and lists get `aria-readonly="true"`. The attribute is only added where it was missing, marked with `data-kp-aria-readonly`, and removed again later. The read-only part gets `data-readonly`, which the field styles use (see [field](../field/field.md)).
- **Follows changes.** A `MutationObserver` on the root watches `readonly` and `tabindex` attributes and added or removed elements. It syncs once per microtask. Each sync writes only values that differ, so its own writes cause no further work.
- **The value is still sent.** Nothing is disabled, so `FormData`, submission and `getFormValue` include read-only values.

## Decisions and why
- **Unreachable, not `inert`.** `inert` would also hide the value from screen readers. With `tabindex="-1"`, a screen reader still reads the label and value in browse mode; it just isn't a Tab stop.
- **The same `readonly` attribute on every control.** Authors already write `readonly`, and frameworks bind it (`[readonly]` in Angular). A select or checkbox that HTML ignores it on now gets the same meaning.
- **Both kp-field and kp-form.** The field covers fields outside a form. The form covers bare checkboxes and switches that sit in a `label`, not a field. When both run, the work is idempotent.
- **Events are stopped at the root, in capture.** Components (lookup, list, tags, date) need no read-only code of their own.

## Pitfalls
- Code can still change a read-only value (`select.value = …`) and can still focus it with `focus()`. Read-only only stops the user.
- A group is read-only only when every option has `readonly`, or the fieldset does. One read-only radio among editable ones stays reachable through its group.
- `required` still applies to a read-only select or checkbox. An empty read-only required field blocks submission with no way for the user to fix it.

## Related
[field](../field/field.md) · [form](../form/form.md)
