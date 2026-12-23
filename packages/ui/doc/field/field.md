# field.ts / field.css
[Source (ts)](../../src/field/field.ts) · [Source (css)](../../src/field/field.css) · Package: @ketpsi/ui

## Purpose
`kp-field` wraps a label, one native control (`input`, `select` or `textarea`, or a `kp-list`) and optional hint and error text. It links them for assistive technology and shows a localized validation message after the user has interacted with the control or tried to submit the form. The control remains a native element, so the form, its validation and framework bindings work unchanged.

```html
<div kp-field>
  <label>Cash name</label>
  <input name="cashName" required>
  <small kp-hint>Up to 50 characters</small>
</div>
```

## How it works
`KpField`: `attribute = 'kp-field'`, `hosts = ['div', 'p', 'label', 'fieldset']`. It has no observed attributes.

A `<fieldset kp-field>` with a `<legend>` describes a group of radios or checkboxes (the control is the first `input`, `select` or `textarea` inside it). The hint and error are linked to the fieldset (`aria-describedby` on the fieldset) instead of the control. The legend gets the required `*` when an input inside is `required`, or when the fieldset itself is (`required` on a [kp-segmented](../segmented/segmented.md) group).

```html
<fieldset kp-field>
  <legend>Kind</legend>
  <label><input type="radio" name="kind" value="cash" required> Cash</label>
  <label><input type="radio" name="kind" value="bank"> Bank</label>
</fieldset>
```

`connected()`:
1. Finds the first `input, select, textarea, [kp-list]` in the host. If none yet, it waits: another behavior on the field can make the control right after (`<fieldset kp-field kp-rating>` makes its radios), or a framework can render it later. It sets up when one appears; if none is there after the current task, it warns in the console once and keeps waiting. For a `kp-list` the control is the hidden select that stands in for it ([list-form-control](../list/list-form-control.md)), made now if the list hasn't made it yet: the label's `for` and the field's `aria-describedby` and `aria-invalid` go on that select, which copies them to the list, and the list gets no prefix or suffix handling.
2. A plain text control (text, search or tel input, or a textarea; not kp-number or kp-date) shows its digits in the digits of the page, while its form value stays Latin ([local-digits](local-digits.md)); `digits="latn"` keeps them.
3. If a direct-child `<label>` does not contain the control, sets its `for` to the control's id (generated with prefix `kp-control` when missing).
4. If a direct-child `[kp-hint]` exists, adds its id (prefix `kp-hint`) to the `aria-describedby` of the control (of the host when it is a fieldset). Unless the nearest element with `hint-display` (the field or an ancestor, such as the form) says `inline`, the hint shows as a bubble: see [Hint and error bubble](#hint-and-error-bubble).
5. Uses a direct-child `[kp-error]`, or creates `<small kp-error>` appended to the host. Sets `aria-live="polite"` on it and adds its id (prefix `kp-error`) to `aria-describedby` (control, or fieldset host). Unless the nearest `error-display` says `inline`, the error shows in the same bubble as the hint: by default for as long as it is there, with `error-display="hover"` only on hover and focus.
6. Adds listeners with the behavior signal. Most are on the **host**, so every control of a group, and the parts of a component such as the lookup popup, are covered:
   - `invalid` (capture, because it does not bubble): `preventDefault()` (hides the browser bubble), marks touched, updates.
   - `focusout`: marks touched and updates, unless focus moves to another element inside the host.
   - `change`: marks touched, updates.
   - `input`: update (touched state unchanged).
   - form `reset` ([onFormReset](../../../core/doc/forms/form-reset.md)): once the default values are back, calls `reset()`.
   - locale change ([onLocaleChange](../../../core/doc/locale/locale.md)): update, so the message switches language.
   - `observeProperty(control, 'value', ...)` ([observe-property](../../../core/doc/dom/observe-property.md)): a value assigned by code updates the error state **without** marking the field touched.
6. Runs an initial update.

`#update()`: `valid = control.validity.valid`; the error is shown when touched and invalid. Showing sets `data-invalid` on the host, `aria-invalid="true"` on the control and the message in the error element; otherwise all three are cleared. Returns `valid`.

Message choice, in this order: `customError` gives the control's own `validationMessage` (a component's error is the more specific one, as in the browser, so a refused [kp-tags](../tags/tags.md) tag in an empty required field names the tag instead of saying "required"); `valueMissing` gives `text.required`; `badInput` gives `text.badInput`; `tooShort` gives `text.tooShort` with `{min}` (the `minLength`); `tooLong` gives `text.tooLong` with `{max}`; `rangeUnderflow` and `rangeOverflow` (inputs only) give the texts with the `min` or `max` attribute (a number is written with the locale digits by `formatText`); `patternMismatch` and `typeMismatch` give their texts; anything else gives `text.invalid`.

### Hint and error bubble
By default the hint and the error are not lines under the control: `FieldBubble` (`field-bubble.ts`) makes the hint and error elements themselves bubbles, so a message appearing never moves the form. It sets `popover="manual"` and `hidden` on each, `data-hint-bubble` (with a hint) and `data-error-bubble` on the field, and shows one of them, the error over the hint (an empty one is never shown):
- **An error** stays up for as long as the field shows it, without hover or focus, so every invalid field shows its message at once (for example after a failed submit). An `IntersectionObserver` on the field hides it while the field is out of view (scrolled away, in a hidden tab or a closed section) and shows it again when the field is back. With `error-display="hover"` the error shows only like the hint.
- **The hint** shows while the mouse is over the field, after 300 ms (`pointerenter` with `pointerType` `mouse`; leaving hides it unless the field has focus), and while focus is inside the field (`focusout` to outside the field hides it unless the mouse is over it).
- After each validation `#update()` calls `refresh()`, so the bubble shows a new error at once, and switches back to the hint (or closes) when the value becomes valid.

Escape while the field is hovered or focused hides the bubble, a standing error included, until the field is hovered or focused again or the message changes; Escape elsewhere (closing another field's popup) leaves it. It is placed with [placeFloating](../../../core/doc/dom/floating.md) above the box (`top`, flipping below when there is no room), at the box's **end** edge, 6 px away, and follows scroll and resize while shown. The box is the control, or the box an enhanced control shows after it (`[data-kp-enhanced]`: a lookup's button, a file input's box); a group is placed over its options, so the bubble sits on the legend's line. Open bubbles never cover each other: after each placement every open bubble is checked, and one that overlaps a shown bubble is hidden (`data-covered`, `visibility: hidden`) until it no longer does. This happens when a bubble near the top of the screen flips below its field onto the next field's bubble. The field the user is at (hovered or focused) wins, then a bubble in its usual place above its field over a flipped one, then the earlier field. When the control's direction differs from the field's (an LTR code input in an RTL form), the field's direction decides which edge is the end. `disconnected()` puts the hint and error back as plain elements.

`hint-display="inline"` and `error-display="inline"`, on the field or on any ancestor, keep the hint or the error as a line under the control.

Prefix and suffix: unless the host is a fieldset, `connected()` also creates a `FieldAdornments` for the control, so text or buttons can sit inside the box (`<input kp-suffix="ریال">`, `<button kp-suffix>`); `disconnected()` destroys it. See [adornments](adornments.md).

Public API: `control` (the native control or `null`), `validate()` (marks touched, updates, returns validity), `refresh()` (updates without marking touched, returns validity: for a validity changed by code, such as a rule that reads another field), `reset()` (clears touched, updates). Get the instance with `getBehavior(host, KpField)`.

`disconnected()` removes `aria-invalid` from the control and `data-invalid` from the host. It removes the `<small kp-error>` it created itself; an author-written `[kp-error]` is kept and only emptied.

## Attributes and states
| Name | On | Meaning |
|---|---|---|
| `kp-field` | host | Activates the behavior |
| `kp-hint` | child | Helper text, linked with `aria-describedby` |
| `kp-error` | child | Message area (created if missing), `aria-live="polite"`, hidden by CSS when empty |
| `kp-prefix`, `kp-suffix` | control, or direct child | Text or a button before or after the value; see [adornments](adornments.md) |
| `data-adorned` | host | Set while the field has a prefix or suffix piece |
| `data-invalid` | host | Set while an error is shown |
| `hint-display="inline"` | host or ancestor | Keeps the hint as a line under the control instead of a bubble |
| `error-display` | host or ancestor | Where the error shows: default, in the bubble for as long as it is there; `hover`, in the bubble only on hover and focus; `inline`, as a line under the control |
| `data-hint-bubble` | host | Set while the hint is shown as a bubble |
| `data-error-bubble` | host | Set while the error is shown in the bubble |
| `data-filled` | host | Set while the control shows a value: a non-empty value, a select option with a value or text, a checked radio or checkbox. Re-checked on `input`, on a framework's `value` write and when a lookup loads its items. Themes use it to float the label (Material does) |
| `text-align="start\|center\|end"` | host | Where the text sits inside the box (input, text area, select). Start and end follow the page's direction, also for boxes that read left to right (date, number, mask, time) |
| `readonly` | host, or the control (the `kp-list` for a list, every option for a group) | Read-only: shown and sent, but not a tab stop and not changeable by pointer or keyboard; works on selects, checkboxes, radios and lists too. See [read-only](../internal/read-only.md) |
| `data-readonly` | host | Set while the field is read-only. CSS gives it a plain cursor, no caret or text selection, and a dashed box on `--kp-color-surface-variant` |
| `label-position="above"` | host | Read by themes with floating labels (Material): keeps the label above the box |
| `aria-invalid` | control | `true` while an error is shown |
| `required` on the control | control | CSS adds a red ` *` after the label, or after the `legend` in a fieldset group (never after the option labels) |

## CSS
In `@layer kp.components`, all selectors in `:where()`.
- Host: flex column, `gap: --kp-space-1`, `min-inline-size: 0`.
- Label (`[kp-field]:not(fieldset) > label`, or the `legend` of a fieldset group): `--kp-color-on-surface-variant`, `--kp-font-size-sm`, `--kp-font-weight-medium`. `:has(:required)` adds `*` in `--kp-color-danger`. In a fieldset group the labels wrap the options, so they keep normal text and get no star.
- Text controls (everything except checkbox and radio): full inline size, `min-block-size: --kp-control-height`, `--kp-space-2` / `--kp-space-3` padding, `--kp-border-width` border in `--kp-color-outline`, `--kp-radius-control`, surface colors, `--kp-motion-fast` transition. Textarea is twice as tall and resizes vertically.
- Hover border: `--kp-color-on-surface-variant`. Focus-visible: border `--kp-color-primary`, outline `--kp-focus-ring-width` in `--kp-color-focus-ring`. Disabled: `--kp-state-disabled-opacity`.
- Hint and error: `--kp-font-size-xs`; hint `--kp-color-on-surface-variant`; error `--kp-color-danger`; empty error `display: none`.
- Bubble (`[data-hint-bubble] > [kp-hint]`, `[data-error-bubble] > [kp-error]`): fixed, in the top layer, at most `min(20rem, 100vw - 1rem)` wide, `--kp-space-1` / `--kp-space-2` padding, `--kp-radius-control`, `--kp-color-on-surface` background with `--kp-color-surface` text (the tooltip's colors), `--kp-font-size-xs`, `pointer-events: none`, and the tooltip's fade-in. Hidden while not open. The error bubble is `--kp-color-danger` with `--kp-color-on-danger` text.
- `[data-invalid]`: danger border, and a danger-tinted focus ring (`color-mix`).

The text-control rules (box, border, height, hover, focus, disabled, invalid) skip `input[type='range']`, which is styled by [slider](../slider/slider.md), and inputs marked `data-kp-bare`: parts of another control, such as a tag input's text box ([tags](../tags/tags.md)) or a pick list's search boxes ([pick-list](../pick-list/pick-list.md)), which style themselves. The themes skip them too, and give a tag box the same box, hover, focus and error border as a file box. The `[data-adorned]` grid and the prefix and suffix pieces are described in [adornments](adornments.md).

Tokens used are all `--kp-*`; see [theme-base](../../../theme-base/doc/README.md).

## Accessibility
- The label is tied to the control with `for`/`id`; hint and error are tied with `aria-describedby`; the error is a polite live region.
- `aria-invalid` is set only while the error is visible.
- Required state is conveyed natively by `required`; the CSS asterisk is decoration.

## Decisions and why
- **It uses locale texts, not the browser `validationMessage`.** The browser language is not the app locale (a Persian app on an English browser would show English). Message texts come from `KetPsiUI.locale.text` ([locale](../../../core/doc/locale/locale.md)), and the message follows locale changes.
- **Custom validity messages are shown as they are.** `setCustomError(input, 'server', 'Code already exists')` ([custom-error](../../../core/doc/forms/custom-error.md)) or `setCustomValidity(...)` is app-specific (for example from the server) and cannot be replaced by a generic text.
- **Errors appear only after blur, change or submit ("touched").** Showing "required" while the user is still typing the first character is hostile. Validity is still re-evaluated on `input`, so a shown error disappears as soon as the value is valid.
- **Listeners are on the host, and `focusout` ignores moves inside the field.** One field can hold several controls (a radio group) or a control with parts (the lookup's button and its search box, [lookup](../lookup/lookup.md)); moving between them is not leaving the field, so the error must not appear yet. The lookup dispatches a `focusout` on its select when focus leaves it, which is how it counts as touched.
- **A value written by code re-validates but does not mark touched.** Frameworks write initial values this way; showing "required" on a form that was just rendered would be wrong. Only user events and submit set touched.
- **Messages cover the other native constraints and take their limits from the control** (`min`, `max`, `minLength`, `maxLength`) with locale digits, so they follow the app language like the required message.
- **The `invalid` event is prevented.** The localized message replaces the browser bubble; the event still marks the field touched, so `form.checkValidity()`/submit reveals every error.
- **Form `reset` clears touched after the reset.** The reset event fires before values are restored; [onFormReset](../../../core/doc/forms/form-reset.md) runs the update in a later task, so validity and `data-filled` are evaluated on the reset values. A microtask is not enough: after a click the browser runs microtasks before it restores the values.
- **The hint is a bubble on hover and focus, not a line.** Fields with chevrons, calendar buttons or prefix and suffix pieces have no room for another icon, and a line under every field makes forms tall and uneven. The bubble shows the hint when it helps: while the user looks at the field or fills it in. It is the hint element itself, so it stays the control's description (`aria-describedby` reads hidden elements too) and screen readers hear it once. It sits at the end of the top edge, clear of the label, also of a label floated onto the border (Material).
- **The error shows in the same bubble, not as a line, and stays up.** A line that appears under one field pushes every field below it down, and the rows of a grid form out of line. In the bubble nothing moves. It stays up without hover, because an error the user has to find by pointing at fields is easy to miss; it sits at the end of the label line, which is usually empty, so it covers little. The error wins over the hint, because it is what the user must act on.
- **The control stays native.** Native forms, validation and framework value accessors keep working ([roadmap](../../../../docs/roadmap.md)).

## Pitfalls
- Only assignments of `value` on the managed control are observed. `checked` assigned by code, or a `setCustomValidity` call, does not re-validate until `validate()`, `refresh()` or a user event runs.
- In a fieldset group only the first control is managed: `aria-invalid` is set on it, and only its validity is read (radio `required` is shared by the group natively; other constraints on later controls are not shown).
- Only the first `input`, `select` or `textarea` is managed. A control added or replaced later is not picked up; the behavior wires once on `connected()`.
- `connected()` finds the control by `querySelector`, so it must exist when the behavior attaches. Content rendered later by a framework needs the field to be attached after render (`upgrade` or re-add).
- A constraint with no dedicated text (for example `stepMismatch`) shows the generic `text.invalid`.
- Controls outside a `<form>` get no reset handling (`control.form` is `null`).
- The hint bubble needs a mouse or focus: on a touch screen it shows when the control is tapped (focused), not on its own. A hint with links or buttons can't be used in the bubble (`pointer-events: none`); use `hint-display="inline"` for it.
- The bubble covers what is above the box (usually the bottom of the row above) while it is shown.
- A standing error bubble covers the end of its label line, and, with a long label or message, part of the label; use `error-display="hover"` or `"inline"` for such forms. With `hover`, only the field being hovered or focused shows its message and the others show their red border.
- A standing bubble is in the top layer: it is above a popup (a menu, another field's lookup list) that was opened before the error appeared.
- The error element is hidden while its bubble is closed (with `error-display="hover"`, or while the field is out of view), and a live region that is hidden is not announced. A screen reader still reads the error with the control on focus (`aria-describedby`).
- `:has(:required)` (asterisk) needs a browser that supports `:has`.

## Related
[button](../button/button.md) · [styles](../styles.md) · [index](../index.md) · [adornments](adornments.md) · [ids](../../../core/doc/dom/ids.md) · [locale](../../../core/doc/locale/locale.md)
