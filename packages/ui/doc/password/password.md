# password.ts / password.css
[Source](../../src/password/password.ts) · [Styles](../../src/password/password.css) · Package: @ketpsi-net/ui

## Purpose
`kp-password` adds a button to a password input that shows and hides what was typed. It replaces PrimeNG's `p-password` with `toggleMask`.

```html
<div kp-field>
  <label>رمز عبور</label>
  <input type="password" kp-password name="password" autocomplete="new-password">
</div>
```

## How it works
`KpPassword` (`hosts`: `input`):
- **The button:** `connected()` puts a `button[kp-suffix][kp-password-toggle]` right after the input. In a `kp-field` that makes it a suffix at the end of the box ([adornments](../field/adornments.md)). It has `aria-controls` (the input's id, made when missing) and the localized `showPassword` name. `aria-pressed` tells whether the text shows.
- **Showing:** a click switches the input's `type` between `password` and `text`; `revealed` reads or sets the same. The value, the selection and the field's validation stay as they are.
- **Focus:** `pointerdown` and `mousedown` on the button are cancelled, so the focus and the caret stay in the input.
- **Hiding again:** before the input's form submits (a capturing `submit` listener) and after it resets, the text is hidden, so a browser saving the password never sees it as plain text.
- **State:** the button is disabled with the input, also when that changes later (a `MutationObserver`, for Angular's `disable()`). Its name follows the locale.
- **Type:** an input that is neither `password` nor `text` becomes `password`.
- `disconnected()` removes the button and hides the text.

## Styles
In `@layer kp.components`:
- **Button:** a 2rem square, no border or background, `--kp-color-on-surface-variant`, tinted on hover, with the focus ring inside its edge, and dimmed when disabled.
- **Icon:** an eye drawn with a CSS mask (`::before`); struck out while the text shows (`aria-pressed="true"`). It doesn't need icons to be registered.
- **Edge:** its own reveal button in password inputs (`::-ms-reveal`) is hidden, so there's only one.

## Decisions and why
- **A toggle with one name, not two labels.** "Show password" with `aria-pressed` is the usual pattern for this button; screen readers say whether it's on.
- **Hidden on submit.** A password manager or the browser's form history reads the input as it is sent; as `text` it could be stored in plain form.
- **No strength meter.** It can come later as its own option.
- **Digits:** the input keeps the digits as typed. `kp-field` decides which inputs show Persian digits when it connects, and a password input isn't one of them ([local-digits](../field/local-digits.md)), also while it shows as `text`.

## Pitfalls
- Outside a `kp-field` the button is just placed after the input; position it yourself.
- Set `type="password"` in the markup, so the text never shows before the behavior connects.

## Related
[field](../field/field.md) · [adornments](../field/adornments.md) · [index](../index.md)
