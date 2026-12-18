# otp.ts / otp.css
[Source (ts)](../../src/otp/otp.ts) · [Source (css)](../../src/otp/otp.css) · Package: @ketpsi-net/ui

## Purpose
`KpOtp` (`<input kp-otp length="6">`) shows a one-time (verification) code as one box per character. It is an option on a text input: the input stays the one real control, so `name`, `FormData`, `required`, form reset, the field's label and Angular's built-in accessor need no extra code.

```html
<div kp-field>
  <label>Verification code</label>
  <input type="text" name="code" kp-otp length="6">
</div>
<input type="text" name="serial" kp-otp length="8" kind="alphanumeric" transform="upper">
```

## How it works
Hosts: `input`. Attribute: `kp-otp`, also watching `length`, `kind` and `transform`.

1. **One input, boxes drawn from its value:** the input is kept visually hidden (still focusable, so labels, `autofocus`, "focus the first invalid control" and phone autofill work) and a `span[kp-otp-boxes][aria-hidden]` right after it draws one box per character from `input.value`, highlighting the box under the caret. The browser keeps doing the editing (caret, selection, Backspace, arrows, Home/End, IME, SMS autofill); there is no focus juggling between several inputs. The input gets `data-kp-bare` (field and theme input styles leave it alone) and `data-kp-enhanced` (the field's error bubble points at the boxes; `kp-field` leaves its digits alone).
2. **Attributes set for you** unless present: `autocomplete="one-time-code"` and `inputmode` (`numeric`, or `text` for letters).
3. **Characters:** `length` (default 6, at most 32). `kind`: `numeric` (default), `alphanumeric` or `letters`. `transform="upper|lower"` changes the case. Anything else is dropped as it is typed, set or pasted; so are spaces and dashes.
4. **Typing:** fills the next box. A character typed in the middle replaces the one under the caret (a `beforeinput` step). Backspace clears the previous box and moves back, as in any input. Clicking a box puts the caret in front of its character (or at the end of the code).
5. **Paste and autofill:** a pasted text is cleaned; a whole code replaces the value, a shorter one overwrites from the caret. A value that is too long (autofill, a code set by code) is cut to `length`.
6. **Digits:** the boxes show the digits of the page (`digitsFor`, Persian digits on a Persian page) but the input's value is always Latin digits (typed Persian or Arabic digits are converted). So `input.value`, `FormData`, `getControlValue` and Angular all see Latin digits and no value provider is needed.
7. **Errors:** through `setCustomError(input, 'kp-otp', …)`: an empty code has none (leave that to `required`); an unfinished one gets the locale's `maskIncomplete` ("Enter the whole value"). `kp-field` shows it.
8. **Event:** `kp-otp-complete` (bubbles, `detail: { value }`) fires on the input when the user's typing or paste leaves every box filled.

`value`, `complete`, `length`, `kind` and `setValue(text)` (fitted, no event) are on the behavior.

CSS: boxes read left to right whatever the page direction, use the control height, the primary color for the active box (a blinking caret in the empty one, off with reduced motion), the danger color inside an invalid `kp-field`, and fade when the input is disabled.

## Pitfalls
- Typing in the middle overwrites; to insert, select nothing and use paste.
- Don't set `maxlength`: it would cut a pasted code with separators before it is cleaned.
- The boxes are `aria-hidden`; screen readers use the input and its label.
