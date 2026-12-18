# segmented.ts / segmented.css
[Source](../../src/segmented/segmented.ts) · [Styles](../../src/segmented/segmented.css) · Package: @ketpsi-net/ui

## Purpose
`kp-segmented` shows the radios or checkboxes of a group as a row of joined buttons. It replaces PrimeNG's `p-selectButton` and `p-toggleButton`: a choice between a few options in a form, a view switch, or a list filter.

```html
<!-- One choice, in a form field -->
<fieldset kp-field kp-segmented required>
  <legend>نوع جریمه</legend>
  <label><input type="radio" name="penaltyType" value="fixed"> مبلغ ثابت</label>
  <label><input type="radio" name="penaltyType" value="percent"> درصد</label>
</fieldset>

<!-- Several choices: a filter -->
<fieldset kp-segmented size="sm">
  <legend>وضعیت</legend>
  <label><input type="checkbox" name="status" value="open" checked> باز</label>
  <label><input type="checkbox" name="status" value="done"> انجام شده</label>
</fieldset>

<!-- A view switch with icons, and an on/off toggle button -->
<div kp-segmented aria-label="نمایش">
  <label><input type="radio" name="view" value="sheet" checked> <span kp-icon="menu"></span> جدول</label>
  <label><input type="radio" name="view" value="calendar"> <span kp-icon="calendar"></span> تقویم</label>
</div>
<div kp-segmented><label><input type="checkbox" name="asPercent"> ٪</label></div>
```

## Markup and attributes
- The host is a `<fieldset>` (its `<legend>` names the group) or a `<div>` (it gets `role="group"`; name it with `aria-label`).
- Each option is a `<label>` holding its `<input type="radio">` or `<input type="checkbox">` and its text or `kp-icon`.

| Attribute | Meaning |
|---|---|
| `required` | At least one option must be chosen. The localized `required` message goes on the first input, and a `kp-field` legend gets its `*` |
| `size="sm"` | Smaller buttons (`--kp-control-height-sm`, `--kp-font-size-sm`) |
| `stretch` | As wide as its container, with equal buttons |
| `disabled` (on a fieldset) | Disables every option, natively |

## How it works
The group stays native: radios share a `name` and move with the arrow keys, Space checks, forms submit the inputs, and `getFormValue` reads them ([form-value](../../../core/doc/forms/form-value.md)): a value or `null` for radios, an array for checkboxes, `true`/`false` for a lone checkbox.

`KpSegmented` (`hosts`: `fieldset`, `div`; observes `required`):
- `mode`: `single` (radios), `multiple` (two or more checkboxes) or `toggle` (one checkbox).
- `value`: the checked radio's value or `null`; the checked values in document order; or `true`/`false`. Assigning sets the inputs, compared as text, so `2` checks `value="2"`. A single value is one choice of a checkbox group. It fires no events, like assigning `checked`.
- `inputs`: the group's radios and checkboxes.
- **Validation:** `#validate()` runs on `input` and `change` in the capture phase, so a `kp-field` on the same fieldset reads the right validity. It also runs when code sets `checked` (`observeProperty`, in a microtask), after a form reset, when inputs are added (a `MutationObserver`, for a framework's `@for`), when `required` changes and when the locale changes. It sets the custom error under the source `kp-segmented` ([custom-error](../../../core/doc/forms/custom-error.md)) on the first input.
- `disconnected()` clears the message and removes a `role` it added.

## Styles
In `@layer kp.components`:
- **Layout:** the host is an inline flex row, even on a `kp-field` fieldset, and keeps its own height at the bottom of a grid cell (`align-self: end`), level with the neighbors' controls. The legend sits above it, styled like a radio group's.
- **Buttons:** each label is a button with the `--kp-color-outline` border. Neighbors share one border line, and the outer corners use `--kp-radius-control`.
- **Inputs:** each input covers its label but is invisible (`opacity: 0`, `pointer-events: none`). It stays focusable, and its focus ring is drawn on the label.
- **Checked:** `--kp-color-primary-container` background, `--kp-color-on-primary-container` text and a primary border. A checked checkbox also shows a check mark before its text.
- **States:** hover tints the button; a disabled option is dimmed; with `:user-invalid` the borders turn `--kp-color-danger`. Transitions are off with reduced motion.
- **Material** ([theme-material](../../../theme-material/doc/README.md)) makes the group a pill with the stronger outline, like M3 segmented buttons.

## Decisions and why
- **Native radios and checkboxes under the buttons.** Keyboard, forms, `required`, `disabled` and screen readers already work for them; the component only changes the look, like `kp-radio-group`.
- **One checkbox is the toggle button.** An on/off button is a checkbox, so `kp-button` needs no pressed state, and the form gets `true`/`false`.
- **A check mark only on checkboxes.** A filled button doesn't tell whether more can be chosen; the mark says "this is one of several".
- **`required` on the group, not on each input.** Native `required` on checkboxes would demand every box; on the group it means "choose at least one".

## Pitfalls
- Values are text: a value set to `2` from code reads back as `'2'`.
- Put the inputs directly inside the labels, and the labels directly inside the host; other children break the joined row.
- Long option texts don't wrap. With many options, use `kp-lookup` or a radio group instead.

## Related
[choice](../choice/choice.md) · [field](../field/field.md) · Angular: [kp-segmented-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-segmented-value-accessor.md) · [index](../index.md)
