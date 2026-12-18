# number.ts / number.css
[Source (ts)](../../src/number/number.ts) · [Source (css)](../../src/number/number.css) · Package: @ketpsi-net/ui

## Purpose
`kp-number` turns `<input type="text">` into a numeric input: only digits, an optional minus and an optional decimal part are accepted, digits of any numbering system can be typed and are shown in the digits of the page (the locale's; see `digits`), and thousands can be grouped (`1,250,000`). `formValue` is a real `number` (or `null`), so `kp-form` ([form](../form/form.md)) and the Angular accessor ([kp-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-value-accessor.md)) give numbers, not strings.

```html
<input type="text" kp-number name="amount" precision="2" group-separator="," min="0">
<input type="text" kp-number name="rate" precision="3" group-separator="." decimal-separator=",">
```

## How it works
`KpNumber`: `attribute = 'kp-number'`, `hosts = ['input']`, observed attributes `precision`, `decimal-separator`, `group-separator`, `group-size`, `min`, `max`, `negative`, `digits`. It implements `KpFormValueProvider` ([form-value](../../../core/doc/forms/form-value.md)).

Options (attribute, or the matching part of the `options` property):
| Attribute | `options` | Meaning |
|---|---|---|
| `precision` | `decimal.precision` | Allowed fraction digits, default `0` (whole numbers) |
| `decimal-separator` | `decimal.separator` | Decimal mark shown. Default: the locale's `number.decimalSeparator`, else `.` |
| `group-separator` | `grouping.separator` | Presence turns grouping on; an empty value means `,` |
| `group-size` | `grouping.size` | Digits per group, default `3` |
| `min`, `max` | none | Range; checked as custom validity |
| `negative` | none | Allows a leading minus |
| `digits` (here or on an ancestor) | `digits` | Digits shown: the `digits` attribute of the element or its nearest ancestor, else the locale's (`digitsFor`, [locale](../../../core/doc/locale/locale.md)). So by default Persian `۱۲۳` in `fa`, Arabic `١٢٣` in a locale with `digits: 'arab'`, Latin in `en`, rewritten when the locale changes; `latn`, `arabext` (Persian) or `arab` (Arabic) fix them. The option takes precedence (`'locale'` there means the locale's). The `digits` getter gives the resolved system |

`options: KpNumberOptions = { grouping?: false | { separator?, size? }, decimal?: { precision?, separator? } }`. It wins over the attributes; `grouping: false` turns grouping off even when `group-separator` is present. Setting `options` rewrites the last known number.

`connected()`:
1. Warns when the host is not `type="text"`.
2. Sets `inputmode` (unless present) to `decimal` when precision is above 0, else `numeric`; sets `autocomplete="off"` when empty.
3. Adds `input` (reformat keeping the caret) and `blur` (tidy) listeners, a locale-change listener (re-validate, so messages switch language), and `observeProperty(host, 'value', ...)` ([observe-property](../../../core/doc/dom/observe-property.md)). After a form reset ([onFormReset](../../../core/doc/forms/form-reset.md)) it formats the restored value, which the browser puts back unformatted.
4. Formats the initial value.

A native submit (or `new FormData(form)`) gets the text in Latin digits (`submitLatinDigits`, [latin-form-data](../internal/latin-form-data.md)), as before digits followed the locale.

Reformatting (`#format`): the typed text is converted to Latin digits; only digits, `-` and the accepted decimal characters are kept (the group separator and everything else are dropped). Formatting works on Latin digits; the text is then written with the chosen digits (`toLocalDigits`, [digits](../../../core/doc/text/digits.md)), and the caret is placed from the Latin text, since each digit is one character in every system. A change of `digits` (attribute, option, or the locale with `digits="locale"`) only rewrites the digits, so a trailing decimal mark being typed is kept. A minus is kept only with `negative` and only at the start. Extra decimal marks and fraction digits beyond `precision` are cut, leading zeros are removed, the integer part is grouped, and a typed `.` first becomes `0.`.

Caret: before rewriting, the code counts the significant characters (digits, minus, decimal mark) before the caret; after rewriting it places the caret after the same count (`positionAfterSignificant`). Only when the input has focus.

Validation: `#validate()` stores the number as `#lastNumber` and sets custom validity under the source `kp-number` ([custom-error](../../../core/doc/forms/custom-error.md)), so it never clears another part's error: `text.rangeUnderflow` with `{min}` or `text.rangeOverflow` with `{max}`, formatted with the locale digits ([locale](../../../core/doc/locale/locale.md)). An empty input is valid; `required` stays native.

Public API:
- `number` / `formValue`: the parsed number or `null` (empty, or only a sign).
- `setNumber(value)`: rounds to `precision`, writes it formatted, validates, then assigns the finished text through the observed `value` setter, so value observers such as `kp-field` update their filled and error state (no event is fired, and the field is not marked touched). `null` or a non-finite number empties the input.
- `options` get/set.
- Get the instance with `getBehavior(input, KpNumber)`.

Assignment by code: `input.value = 1250.5` (a number) goes to `setNumber`; assigning a string is reformatted like typing.

On blur a trailing decimal mark and a lone minus are removed. On disconnect the custom validity is cleared.

## CSS
`:where(input[kp-number])`: `direction: ltr` (digits and the minus sign always read left to right) and `font-variant-numeric: tabular-nums`, in `@layer kp.components`. The number sits at the end of the line, like a number column in `kp-data-table`: `text-align: right`, and `left` under `:dir(rtl)`. `text-align` on the field overrides it. `:dir()` follows the HTML `dir` attribute, not the CSS `direction` set on the input, so it still sees the page direction. The rest of the look comes from [field](../field/field.md).

## Decisions and why
- **It needs `type="text"`.** `type="number"` rejects Persian digits and separators such as `٫`, so the component could not convert them. It warns on another type.
- **With `precision` 0 a typed decimal mark is ignored.** Cutting at the mark would silently drop the digits typed after it (`12.5` would become `12`); ignoring only the mark keeps `125`.
- **A dot and the locale's `number.decimalInputs` are accepted as the decimal mark while typing, unless one of them is the group separator.** `fa` lists `/` and `٫` because Persian keyboards produce them; `ar` shows and accepts `٫` and also `,`. The core has no hard-coded Persian characters any more ([locale](../../../core/doc/locale/locale.md)). If `.` is the group separator (European format) it must stay a group character.
- **The decimal mark is the attribute, else the locale's, else `.`.** A locale that writes `٫` shows it without every input setting the attribute.
- **Group and decimal separators must differ.** When they are equal the component warns and falls back (decimal `.`, or `,` when the group is `.`), because the text could not be parsed back.
- **`group-separator` presence turns grouping on, and an empty value means `,`.** `<input kp-number group-separator>` is the short form of the common case.
- **The `options` property wins over attributes.** Apps that compute formats in code (from settings or a locale) need one place that overrides markup.
- **`min` and `max` are custom validity with localized messages.** A text input has no native range check, and the browser's messages would not follow the app locale.
- **The caret is kept after the same count of significant characters.** Grouping changes the text length while typing; counting digits keeps the caret where the user is typing.
- **A format change rewrites `#lastNumber`.** The text still holds the old separators, so re-reading it would give a wrong number; the stored number is written in the new format.
- **`setNumber` rounds to `precision`**, so a value from code cannot show more digits than typing allows.
- **A number assigned to `input.value` by code is formatted.** Frameworks write values that way and fire no event.
- **There is deliberately no `kp-currency`.** It is not general: the old app's numpad "+000" shortcut is specific to that app. Use `kp-number` with grouping (user decision, [roadmap](../../../../docs/roadmap.md)).
- **The options (precision, separators, grouping, range, sign) were asked for by the user; the attribute and option names were chosen during implementation** and do not follow an external standard.

## Pitfalls
- `min` and `max` are not native on a text input; `input.min` is only an attribute here, and `validity.rangeUnderflow` is never set (the error is `customError`).
- Very large numbers lose precision (`Number`); `toFixed` is capped at 20 digits.
- `type="number"` hosts still attach but warn; values with Persian digits will not work.
- The caret keeps its place only while the input is focused.

## Related
[field](../field/field.md) · [form](../form/form.md) · [observe-property](../../../core/doc/dom/observe-property.md) · [form-value](../../../core/doc/forms/form-value.md) · [index](../index.md)
