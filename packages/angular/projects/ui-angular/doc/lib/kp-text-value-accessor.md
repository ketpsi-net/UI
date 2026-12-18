# kp-text-value-accessor.ts
[Source](../../src/lib/kp-text-value-accessor.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpTextValueAccessor` binds `formControlName`, `formControl` and `ngModel` on plain text inputs (no type, `text`, `search`, `tel`) and textareas. In a `kp-field` these show their digits in the digits of the page: Persian in a Persian locale ([local-digits](../../../../../ui/doc/field/local-digits.md)). The accessor gives Angular the text with **Latin** digits, so the form value is the same whatever the user typed or sees. Elsewhere it behaves like Angular's `DefaultValueAccessor`, which it replaces when `KpForms` is imported.

```html
<div kp-field>
  <label>Related document</label>
  <input formControlName="doc">   <!-- shows ۱۴۰۳-۱۲۵, form value '1403-125' -->
</div>
```

## How it works
- **Selector:** `input` with no type or `type=text` (not `kp-number`, `kp-date`, `kp-mask` or `kp-time`, which have [KpValueAccessor](kp-value-accessor.md)), `input[type=search]` and `input[type=tel]` (not `kp-mask`) and `textarea`, each with `formControlName`, `formControl` or `ngModel`.
- `writeValue(value)`: `null`/`undefined` become `''`, anything else `String(value)`, assigned through the input's `value` setter so `kp-field` sees it and shows its digits.
- `(input)`: calls the change callback with the text, converted to Latin digits (`toLatinDigits`) when the control has `data-kp-local-digits` (set by `kp-field`); otherwise as it is. `kp-field` rewrites the digits in a capture listener, before this one runs.
- `(blur)`: the touched callback. `setDisabledState` sets `disabled`.

## Decisions and why
- **Replace the default accessor rather than convert after it.** Angular reads the value in its own `input` listener; only an accessor decides what the form control receives. Angular prefers a custom accessor over `DefaultValueAccessor`, so the two don't conflict.
- **Latin digits in the form value.** Servers and validators (patterns, lengths) expect one form; what is shown is a matter of the page's language.

## Pitfalls
- It doesn't handle IME composition events as `DefaultValueAccessor` can (`COMPOSITION_BUFFER_MODE`); each `input` event updates the control.
- Outside a `kp-field` the text is passed as typed, Persian digits included.

## Related
[kp-forms](kp-forms.md) · [kp-value-accessor](kp-value-accessor.md) · Back to the [adapter docs](../README.md)
