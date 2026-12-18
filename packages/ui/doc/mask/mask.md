# mask.ts / mask.css
[Source (ts)](../../src/mask/mask.ts) · [Source (css)](../../src/mask/mask.css) · Package: @ketpsi-net/ui

## Purpose
`KpMask` (`<input kp-mask>`) makes an ordinary text input follow a pattern: a card number grouped as `1234 5678 …`, a code such as `ABC-1234`. It is an option on the text input, not a separate control. The library ships no masks; `kp-mask` holds the name of a mask the app registered ([mask registry](../../../core/doc/masks/mask.md)) or a pattern written in place.

```html
<div kp-field>
  <label>Product code</label>
  <input type="text" name="sku" kp-mask="aaa-9999" transform="upper">
</div>
<input type="text" name="card" kp-mask="card">  <!-- KetPsiUI.mask('card', { pattern: '9999 9999 9999 9999' }) -->
```

## How it works
Hosts: `input`. Attribute: `kp-mask`, also watching `transform`.

1. **Which mask:** a mask registered under the attribute's value, else the value itself as a pattern. `transform="upper|lower"` applies when the mask has no `transform` of its own. A mask registered after the input attached is picked up then. A pattern of digits and literals only sets `inputmode="numeric"` unless the input has one.
2. **Typing:** on `input` (capture, before a framework's listener reads the value) the text is fitted with `applyMask`: characters that don't fit are dropped, literals are added, extra text is cut, and the caret goes right after the same number of typed characters as before.
3. **Code and resets:** a value set by code, a form reset and a locale change are fitted the same way.
4. **Digits:** the text shows in the digits of the page (`digitsFor`), so Persian digits on a Persian page. `kp-field` leaves the input to `kp-mask` instead of applying its own local digits.
5. **Value:** `formValue` (read by `getFormValue` and Angular) and the submitted `FormData` entry are the typed characters with Latin digits; with `keepLiterals` they keep the literals. `setValue(text)` sets it from code.
6. **Errors:** through `setCustomError(input, 'kp-mask', …)`: an empty input has none (leave that to `required`); an unfinished value gets the locale's `maskIncomplete`; a finished one gets the mask's `validate` result (`false` gives the locale's `invalid`). `kp-field` shows the message.

The CSS makes a masked input read left to right and line up on the left in every language, on RTL pages too (like `kp-date` and `kp-time`); an input with its own `dir` keeps it.

`complete` tells whether every place is filled; `definition` is the mask in use.

In Angular, `KpValueAccessor` (in `KpForms`) binds it, so the form value is the bare text.

## Pitfalls
- In a written-in-place pattern every `9`, `a` and `*` is a place; a literal letter `a` must be written `\a`. A registered name wins over the same text as a pattern.
- Literals after the last typed character are only added once the next character is typed.
