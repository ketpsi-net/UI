# local-digits.ts
[Source](../../src/field/local-digits.ts) · Package: @ketpsi-net/ui

## Purpose
Shows the digits of a plain text control in a `kp-field` in the digits of its place, like every other component: Persian `۱۴۰۳-۱۲۵` in a Persian page, Latin in an English one. Its value for the form stays in Latin digits. Used by [field](field.md).

```html
<div kp-field>
  <label>Related document</label>
  <input name="relatedDoc">          <!-- shows ۱۴۰۳-۱۲۵; the form gets 1403-125 -->
</div>
<div kp-field>
  <label>Code</label>
  <input name="code" digits="latn">  <!-- keeps Latin digits -->
</div>
```

## How it works
- `showsLocalDigits(control)`: `true` for a `textarea` and for an `input` of type `text`, `search` or `tel` that is not `kp-number`, `kp-date`, `kp-mask`, `kp-otp` or `kp-time` (they show their own digits), not hidden behind an enhanced box (`data-kp-enhanced`) and not a part of another control (`data-kp-bare`, such as a tag input's text box). Email, URL, password and number inputs keep their digits.
- `showLocalDigits(control, signal)`:
  - Marks the control `data-kp-local-digits` (`LOCAL_DIGITS_ATTRIBUTE`, [locale](../../../core/doc/locale/locale.md)).
  - Rewrites its text with `toLocalDigits(value, digitsFor(control))`: at once, on `input` (in the capture phase, before a framework reads the value), when code assigns `value` (`observeProperty`), after a form reset and when the locale changes. Each digit is one character in every system, so the selection is put back where it was.
  - The submitted `FormData` gets the Latin text (`submitLatinDigits`, [latin-form-data](../internal/latin-form-data.md)).
  - When `signal` aborts the listeners stop and the mark is removed.
- The mark makes `getFormValue` ([form-value](../../../core/doc/forms/form-value.md)) and the Angular `KpTextValueAccessor` ([kp-text-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-text-value-accessor.md)) read the text with Latin digits.

## Decisions and why
- **In `kp-field`.** The field already manages each control (label, errors, adornments); plain inputs outside a field are left as the browser shows them.
- **What is shown follows the page; what is sent is Latin.** A Persian page with Latin digits looks wrong, and servers expect one form of digits.

## Pitfalls
- A text field for content that mixes Latin letters and digits (an IBAN, a product code) also shows local digits; give it `digits="latn"`.
- A form read in another way (`input.value` directly) gets the shown text.

## Related
[field](field.md) · [digits](../../../core/doc/text/digits.md) · [index](../index.md)
