# time.ts / time.css
[Source (ts)](../../src/time/time.ts) · [Source (css)](../../src/time/time.css) · Package: @ketpsi/ui

## Purpose
`<input type="text" kp-time>` (`KpTime`) is a time of day without a date, such as office hours, a cut-off time or a shift start. It is typed 24-hour (`14:30`) and shown in the digits of the page (`۱۴:۳۰` in Persian). The value is `HH:mm` (or `HH:mm:ss`) with Latin digits, like `<input type="time">`, so forms and servers never see Persian digits. For a date with a time use `kp-date time` ([date](../date/date.md)).

```html
<div kp-field>
  <label for="opens">Opens at</label>
  <input type="text" kp-time id="opens" name="opens" value="08:30" min="07:00" max="12:00" step="900">
</div>
```

## How it works
`attribute = 'kp-time'`, `hosts = ['input']`, `observedAttributes = ['min', 'max', 'step', 'seconds', 'digits']`. Implements `KpFormValueProvider` ([form-value](../../../core/doc/forms/form-value.md)).

| Attribute | Effect |
|---|---|
| `value` | The starting time (`08:30`); a form reset goes back to it |
| `min`, `max` | `HH:mm` or `HH:mm:ss`. A time outside them gets the locale's `rangeUnderflow` / `rangeOverflow` message with the limit in the field's digits |
| `step` | Seconds, as on `<input type="time">` (`900` is 15 minutes). How far ArrowUp/ArrowDown move the minute (or the second, with `seconds`); it is not checked as a rule |
| `seconds` | `HH:mm:ss` instead of `HH:mm`. Removing it drops the seconds |
| `digits` (here or on an ancestor) | The digits shown (`digitsFor`), else the locale's; `digits="latn"` keeps Latin ones |

Members: `formValue` / `value` (`HH:mm`, `HH:mm:ss` or `null`), `seconds` (seconds since midnight or `null`), `precision` (`'minutes'` or `'seconds'`), `digits`, and `setValue(value)`, which takes text (`14:30`, `۱۴:۳۰`, `1430`), seconds since midnight, a `Date` (its local time) or `null`, and fires no events.

`connected()` sets `inputmode="numeric"` and `autocomplete="off"` unless the input has its own, reads the starting value, and listens for:
- **`input`:** keeps only digits and colons, adds the colon after two hour digits (and after the minute with `seconds`) when typing forward at the end; two digits that can't be an hour (above 23) or a minute (above 59) mean the first was it, so 9, 3, 0 gives `09:30`, writes the text in the field's digits keeping the caret, reads it with `parseTime` ([format](../../../core/doc/dates/format.md)) and validates. `9`, `930`, `1430` and `14:30` are all read.
- **`blur`:** a valid time is written in full (`930` becomes `09:30`).
- **`keydown` ArrowUp / ArrowDown:** steps the part under the caret: the hour by an hour, the minute by `step` (at least a minute), the second by `step` (at least a second), wrapping around midnight. An empty field starts from the current time, rounded down to the step. The caret stays in that part, and `input` and `change` fire.
- **Code assigning `.value`** (`observeProperty`): read as `setValue`.
- **Locale change and attribute changes:** the time is written again in the new digits or precision and validated again.
- **Form reset** (next tick): `setValue` of the value attribute.
- **Submit:** `submitLatinDigits` ([latin-form-data](../internal/latin-form-data.md)) puts the full `HH:mm` in the `FormData`, also when the field wasn't left after typing `930`.

Validation uses `setCustomError(host, 'kp-time', …)`: `invalidTime` for text that isn't a time, then `min` and `max`. An empty field is left to `required`.

CSS: the input reads left to right (`direction: ltr`, tabular digits) and lines up on the left in every language, on RTL pages too, like `kp-date` and `kp-mask`. An input with its own `dir` keeps it.

## Decisions and why
- **A text input, not `<input type="time">`.** The native time input shows the browser's own digits and 12/24-hour format, can't show Persian digits, and looks different in every browser.
- **The value is `HH:mm` with Latin digits**, the same as `<input type="time">`, so servers and Angular models get a standard time.
- **`step` only sets the arrows' stride.** A typed time off the step isn't an error, because the locales have no text for it and a stored time may be off the step.
- **Arrows step the part under the caret**, like the native time input, so the hour and the minute can be changed without retyping.

## Pitfalls
- Times are 24-hour only; `2:30 PM` is not read.
- Without `seconds`, typed seconds are dropped (`14:30:05` becomes `14:30`).
- `min` greater than `max` (a night shift across midnight) is not supported: every time gets one of the two errors.
- In Angular bind it with `formControlName` through `KpForms`; the plain text accessor would give the shown text.

## Related
[date](../date/date.md) · [format](../../../core/doc/dates/format.md) · [latin-form-data](../internal/latin-form-data.md) · [index](../index.md)
