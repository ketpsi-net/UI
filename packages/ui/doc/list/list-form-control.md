# list-form-control.ts
[Source](../../src/list/list-form-control.ts) · Package: @ketpsi/ui · Styles: [tree.css](../tree/tree.md)

## Purpose
`listFormControl(list)` gives a [kp-list](list.md) a hidden native `<select>` that stands in for it in its form. The list then takes part like a native control:
- `name`: its selection is submitted and is in `FormData` and `getFormValue` ([form-value](../../../core/doc/forms/form-value.md)).
- `required`: the form is invalid until something is selected, by the browser's own check, so `kp-form` refuses to submit.
- In a [kp-field](../field/field.md): the field's `<label>` names the list, `required` shows the field's required mark, and the hint and error point at the list.

```html
<div kp-field>
  <label>Branches</label>
  <ul kp-list multiple name="branches" required>
    <li data-value="10">Central</li>
    <li data-value="20">Vanak</li>
  </ul>
  <small kp-hint>One or more</small>
</div>
```

`kp-list` and a [kp-tree](../tree/tree.md) with `checkboxes` call it when they have `name` or `required` (a tree's state is `aria-checked`, its event `kp-tree-select`, and it always counts as multiple); `kp-field` calls it when its control is a `kp-list`; the Angular `KpFieldValidation` calls it to put its messages on the list's validity ([kp-field-validation](../../../angular/projects/ui-angular/doc/lib/kp-field-validation.md)). It is exported for code that needs the list's validity or form value itself.

## How it works
- First call: creates `<select data-kp-enhanced data-kp-list-control tabindex="-1" aria-hidden="true" size="2">` right **before** the list, and returns it; later calls return the same select.
  - `size="2"`: a one-line select with nothing chosen picks its first option by itself, so `required` could never fail. A list box leaves the selection empty, like the list.
- Copied from the list, and kept up to date by a `MutationObserver` on its attributes: `name`, `multiple`, `required` (also `aria-required="true"`), and `aria-disabled="true"` as `disabled`, so a disabled list is skipped by the form. With `required` the list gets `aria-required="true"`.
- Options: one per item that holds a value (the list's items without children, nested ones included; parents only group, see [list-items](list-items.md)), with the item's value (`data-value`, else its own text) and its own text. They are rebuilt when items are added or removed, at any depth. At creation each option's `defaultSelected` is its item's selection, so a form reset can put it back.
- Selection, kept in step three ways:
  - by the user: on `kp-list-change` the select is updated and `input` and `change` are fired on it (bubbling), as a native select would, so `kp-field` checks and marks the field touched;
  - by code through `KpList.values = …`: `syncListFormControl(list)` updates the select right away (no event);
  - by anything else that sets `aria-selected` on an item: a second `MutationObserver` (on `aria-selected` in the subtree) updates it a moment later. Two observers are needed: a second `observe()` on the same node would replace the first one's options.
- The field's state on the list: the select's `aria-invalid` and `aria-describedby` (set by `kp-field`) are copied to the list, and the select's label becomes the list's `aria-labelledby`. Only attributes the list doesn't already have are set, and only those are removed again, so the author's own `aria-labelledby` or `aria-describedby` wins.
- Focus: focusing the select (a click on the field's label, a form focusing its first invalid control) focuses the list's current item (`tabindex="0"`), else its first item.
- Form reset ([onFormReset](../../../core/doc/forms/form-reset.md)): the items whose option was `defaultSelected` are selected again.
- `releaseListFormControl(list)` (called by `KpList.disconnected()`): stops the observers and listeners, removes the select and the attributes it added to the list.

CSS (in `tree.css`): `select[data-kp-list-control]` is hidden like an enhanced lookup's select (absolute, 1px, `clip-path: inset(50%)`, `opacity: 0`, `pointer-events: none`), so it stays focusable and in the form. In a field the list is full width, its border turns primary while focus is inside and red with the field's error (`[kp-field][data-invalid] > [kp-list]`).

## Decisions and why
- **A hidden native select, like an enhanced lookup.** A `<ul>` can't be a form control. The select brings everything at once: submission, `FormData`, `required`, custom validity (`setCustomError`), `checkValidity` in `kp-form`, form reset, and `kp-field`'s label, hint and error handling, which already work for a lookup's hidden select.
- **Before the list, with `data-kp-enhanced`.** `kp-field`'s bubble and `kp-busy` point at the element after an enhanced control, which is the list.
- **Made by whichever comes first.** `kp-field`, `kp-list` and the Angular directive can connect in any order (a framework renders them at once), so each asks for the stand-in and gets the same one.
- **`aria-invalid`, `aria-describedby` and the label go on the list.** Assistive technology reads the list (the listbox); the select is `aria-hidden`.

## Pitfalls
- The select is a real form control: CSS or code that counts a form's `select`s or uses `ul + *` / `* + ul` meets it.
- Item text changes don't rebuild the options (only items added or removed do); the values are what count for the form.
- Values are strings (`data-value`), also in `FormData` and `getFormValue`.

## Related
[list](list.md) · [field](../field/field.md) · [lookup](../lookup/lookup.md) · [custom-error](../../../core/doc/forms/custom-error.md) · [kp-field-validation](../../../angular/projects/ui-angular/doc/lib/kp-field-validation.md) · [index](../index.md)
