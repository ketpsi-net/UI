# form.ts
[Source](../../src/form/form.ts) · Package: @ketpsi-net/ui

## Purpose
`kp-form` adds keyboard-first data entry to a native `<form>`: Enter moves to the next field, Enter on the last field submits, an invalid submit is blocked and the first invalid field is focused, and `formValue` returns typed values. It replaces the old app's `[totalForm]` Enter navigation ([roadmap](../../../../docs/roadmap.md)).

```html
<form kp-form>
  <div kp-field><label>Amount</label><input type="text" kp-number name="amount" required></div>
  <div kp-field><label>Currency</label><select kp-lookup="currency" name="currency" required></select></div>
  <button kp-button type="submit">Save</button>
</form>
```

## How it works
`KpForm`: `attribute = 'kp-form'`, `hosts = ['form']`. It implements `KpFormValueProvider` ([form-value](../../../core/doc/forms/form-value.md)).

`connected()`:
1. Remembers `noValidate`, then sets it to `true` (the browser bubbles are off; [kp-field](../field/field.md) shows localized messages). `disconnected()` restores the remembered value.
2. Adds a `keydown` listener (Enter navigation).
3. Adds a **capture** `submit` listener: when `validate()` is false it calls `preventDefault()` and `stopImmediatePropagation()`.
4. Calls `guardReadOnly(form, signal)`: read-only controls in the form, including bare checkboxes and switches outside a `kp-field`, are sent but can't be reached or changed ([read-only](../internal/read-only.md)).

`validate()`: `checkValidity()` (which fires `invalid` events, so every field shows its message); when invalid it focuses the first invalid control and returns `false`.

`fields()`: the controls Enter moves between, in document order, taken from `form.elements`. A control is skipped when it is disabled, `tabindex` is below 0, it is inside `[hidden]` or `[inert]`, or `checkVisibility()` is false. In addition:
- buttons are skipped, except the lookup trigger (`[kp-lookup-trigger]`);
- inputs of type `hidden`, `submit`, `reset`, `button`, `image`, read-only inputs and textareas, and anything with a negative tabindex (every read-only control) are skipped;
- a radio group is one stop: the checked radio, or the first one;
- the search box inside a lookup popup (`[kp-lookup-popup]`) is skipped.

Enter handling (`#onKeydown`): acts only on a plain Enter (not composing, no Ctrl, Alt or Meta, not already prevented). It ignores textareas, buttons and submit-like inputs, which keep their native Enter. For a target that is in `fields()` it prevents the default and focuses the next field (Shift+Enter the previous one), selecting the text of text inputs. After the last field, Enter calls `requestSubmit()` unless the form has `enter-submit="false"`. Shift+Enter on the first field does nothing.

`formValue`: `getFormValue(form)`.

## Decisions and why
- **`noValidate` is set and restored on detach.** The form shows its own messages through `kp-field`; the native bubble would show twice. Restoring leaves the element as the author wrote it.
- **The submit listener is in the capture phase and stops other listeners.** An invalid form must not reach the app's `submit` handler (or Angular's `ngSubmit`).
- **`requestSubmit()` instead of `submit()`.** It runs validation and fires the `submit` event, so the guard above applies.
- **Textarea and buttons keep native Enter.** Enter in a textarea means a new line; on a button it means "click".
- **Lookup triggers are fields, the lookup's search box is not.** The visible control of an enhanced select is its button; the select itself is hidden with `tabindex="-1"`, and the popup's search box is internal.
- **One stop per radio group.** Arrow keys move inside a group natively; Enter should go to the next question.
- **`enter-submit="false"` opts out.** Some forms must not submit by accident from the last field.

## Pitfalls
- `fields()` is computed on each Enter, so fields added later are included, but the cost grows with the form size.
- `focus()` on a lookup select is redirected to its trigger by the lookup picker ([lookup](../lookup/lookup.md)).
- The submit guard runs `validate()` and shows all errors; custom async validation is not part of it.
- A submit started from a button outside the form with the `form` attribute is still guarded (the event is on the form).

## Related
[field](../field/field.md) · [lookup](../lookup/lookup.md) · [number](../number/number.md) · [form-value](../../../core/doc/forms/form-value.md) · [index](../index.md) · [read-only](../internal/read-only.md)
