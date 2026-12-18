# date.ts / date.css
[Source (ts)](../../src/date/date.ts) · [Source (css)](../../src/date/date.css) · Package: @ketpsi-net/ui

## Purpose
`<input type="text" kp-date>` (`KpDate`): a date typed and shown in the locale's calendar (Jalali for `fa`, Gregorian for `en`; an input can choose any registered calendar with `calendar`: Gregorian, Persian from `@ketpsi-net/ui-locale-fa`, Hijri from `@ketpsi-net/ui-locale-ar`) with a calendar popup ([date-picker](date-picker.md)). The **value is always a Gregorian ISO date** (`YYYY-MM-DD`), so servers and forms never see Jalali. It replaces the old app's Jalali date adapters. With `time` it is a date-time input: `1403/05/12 14:30`, value `2024-08-02T14:30`.

```html
<input type="text" kp-date name="issueDate" min="2024-03-20" required>
<input type="text" kp-date time name="departure" min="2024-08-02T08:00">
```

```ts
const date = getBehavior(input, KpDate)!;
date.value;    // '2024-08-02' or null
date.date;     // local-midnight Date or null
input.value = '2024-08-02'; // shown as 1403/05/12 under the fa locale
```

## How it works
`attribute = 'kp-date'`, `hosts = ['input']`, `observedAttributes = ['min', 'max', 'calendar', 'time', 'disabled', 'readonly']`. Implements `KpFormValueProvider` ([form-value](../../../core/doc/forms/form-value.md)).

| Member / attribute | Meaning |
|---|---|
| `digits` (here or on an ancestor) | The digits of the input, the calendar grid and the time fields: the `digits` attribute of the element or its nearest ancestor, else the locale's (`digitsFor`, [locale](../../../core/doc/locale/locale.md)). So `۱۴۰۳/۰۵/۱۲` in Persian by default, rewritten when the locale changes; `digits="latn"` keeps Latin digits for one input (a Gregorian date in a Persian page). The `digits` getter gives the resolved system |
| `min`, `max` | ISO dates. Out-of-range days cannot be picked; a typed one gets the localized `rangeUnderflow` / `rangeOverflow` message with the limit shown in the calendar and digits of the locale |
| `calendar` | The id of a registered calendar: `gregory`, `persian` ([persian-calendar](../../../locale-fa/doc/persian-calendar.md)), `islamic` (lunar Hijri, [hijri-calendar](../../../locale-ar/doc/hijri-calendar.md)) or one an app added ([get-calendar](../../../core/doc/dates/get-calendar.md)): overrides the locale's calendar. Any other value is ignored and the locale's calendar is used |
| `time` | Present: a date and time, typed `1403/05/12 14:30` (24-hour). `time="seconds"` adds seconds (`14:30:05`). Removing it drops the time |
| `value`, `formValue` | `YYYY-MM-DD` or `null` (empty or invalid). With `time`, a local ISO date-time: `YYYY-MM-DDTHH:mm` (`…:ss` with seconds) |
| `date` | A local `Date` (midnight without `time`) or `null` |
| `seconds` | The time of day in seconds since midnight (0 without `time`) |
| `day`, `minDay`, `maxDay` | Day numbers ([calendar](../../../core/doc/dates/calendar.md)) |
| `setValue(value)` | From an ISO date or date-time, a `Date`, text in the shown calendar, or `null`. Without `time` the time part is dropped. Fires no events |
| `open()`, `close()`, `isOpen` | The calendar popup |
| `linkRange(link)`, `rangeLink` | Makes the date one end of a range (`{ role: 'start' \| 'end', other }`, set by [kp-date-range](date-range.md)) or unlinks it (`null`). The other end then acts as `max` (for the start) or `min` (for the end), whichever is tighter than the own attribute, and the popup marks the range. Fires no events |

`connected()`:
1. Warns in the console when the input is not `type="text"` and sets `autocomplete="off"` when none is given.
2. Listens for `input` in the **capture** phase: the text is read with Latin digits (any digits may be typed), a `/` is added after the year and after the month while typing forward at the end of the text, the text is parsed with `parseDay` ([format](../../../core/doc/dates/format.md)) and the input is validated. Accepted forms: `1403/05/12`, `1403-5-12`, `۱۴۰۳/۰۵/۱۲`, `14030512`; a two-digit year means the current century of the calendar.
   With `time`, a space is added after the day and a `:` after the hour (and after the minute with seconds). The text is split at the first space (or `T`): the date part goes to `parseDay`, the rest to `parseTime` ([format](../../../core/doc/dates/format.md)). A date with no time means midnight.
3. On `blur` a valid value is written in full (`1403/05/12`, with `time` `1403/05/12 14:30`).
4. Alt+ArrowDown opens the calendar.
5. `observeProperty` on `value` ([observe-property](../../../core/doc/dom/observe-property.md)): `input.value = '2024-08-02'` (or a text in the shown calendar) from code goes through `setValue`. Writes by the component use `setPropertySilently`.
   After a form reset ([onFormReset](../../../core/doc/forms/form-reset.md)) it calls `setValue(input.defaultValue)`: the browser puts back the `value` attribute (ISO text) without telling the component, so without this the box would show the ISO date (a Gregorian date in a Hijri or Jalali box) and the component would keep the last chosen day.
6. On locale change the same day is written again in the (new) calendar.
7. Creates the `DatePicker`; an initial `value` attribute is read through `setValue`.

A native submit (or `new FormData(form)`) gets the text in Latin digits (`submitLatinDigits`, [latin-form-data](../internal/latin-form-data.md)), as before digits followed the locale.

Validation (`#validate`) sets custom validity under the source `kp-date` ([custom-error](../../../core/doc/forms/custom-error.md)), so it never clears another part's error: `invalidDate` when text is typed but is not a date, `invalidTime` when the date is fine but the time after it is not, otherwise `rangeUnderflow` / `rangeOverflow` for a value outside `min`/`max` (or the other end of a linked range, [date-range](date-range.md)), otherwise empty. With `time`, `min` and `max` may be date-times (`2024-08-02T08:00`) and the check includes the time; a `max` without a time includes its whole day, a `min` without one starts at midnight. The limit in the message is written with its time. `kp-field` then shows it like any native error ([field](../field/field.md)).

Choosing a day in the popup writes the text, closes the popup and dispatches `input` and `change` (bubbling). With `time` the popup stays open after a day is picked and keeps the time; each change in its time fields writes the value and dispatches `input` and `change` too (a time set before a day applies to today). Its Now button picks the current day and time and closes it ([date-picker](date-picker.md)). `disconnected()` destroys the picker and clears the custom validity.

### CSS
The input is `direction: ltr` and `text-align: left` in every language (a date reads left to right, so it lines up on the left on RTL pages too) with tabular digits, and has room at its inline end for the calendar button (`[kp-date-trigger]`), which is pulled over the input, also inside a `kp-field`.

## Decisions and why
- **The value is Gregorian ISO; Jalali and Hijri are display and typing only.** Stated in the source header: servers and forms never see Jalali.
- **Month and weekday names come from the locale, not from `Intl`.** The popup, the typed forms and the calendar arithmetic give the same result on every browser, device and WebView ([calendar](../../../core/doc/dates/calendar.md), [locale](../../../core/doc/locale/locale.md)). `<input kp-date calendar="islamic">` shows the tabular Hijri calendar, which can be shifted to an official calendar with `configureHijri`; an English UI can show Persian dates with `calendar="persian"` ([locale](../../../core/doc/locale/locale.md)).
- **Date-time is an attribute of `kp-date`, not another component.** The calendar, typing, Jalali and Hijri support, limits and the Angular accessor are the same; only the value and the popup's time row differ.
- **The date-time value has no zone (`2024-08-02T14:30`).** It is what `<input type="datetime-local">` gives, and the server decides the zone; `date` gives the local `Date` for code that needs one.
- **A typed date without a time is midnight.** Users who only care about the day can type it as before; the time is added on blur so the value shown is the value kept.
- **`type="text"`, not `type="date"`.** The warning in the code says `type="date"` has no Jalali calendar.
- **`input` is handled in the capture phase.** The text must be parsed before other `input` listeners (a framework binding) read `value` (code comment).
- **`min`/`max` are checked twice.** The popup disables out-of-range days, and typed dates get a localized message through `setCustomValidity`, so native form validation and `kp-field` apply.
- **The text is read in Latin digits and written in the chosen ones.** One form is parsed; every write goes through `toLocalDigits` with the input's `digits`, and since each digit is one character in every system the caret positions hold. A change of the `digits` attribute or of the locale rewrites only the digits, so a half-typed date is kept. Messages use the locale's digits.
- **`setValue` accepts an ISO string, a `Date`, or text in the shown calendar.** The Angular accessor writes ISO or `Date`; plain code may write what a user would type ([kp-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-value-accessor.md)).
- **The popup is a separate class** ([date-picker](date-picker.md)) that gets what it needs through a small `DatePickerOwner` object, so the input logic and the grid logic stay apart.

## Pitfalls
- `setValue` with text that is not a date leaves that text in the input and the value `null`; the input is then invalid (`invalidDate`).
- A `min`/`max` that is not `YYYY-MM-DD` (or a date-time `YYYY-MM-DDTHH:mm[:ss]`) is ignored.
- Times are 24-hour only; there is no AM/PM form.
- Without `time`, a date-time given to `setValue` keeps only its day.
- Jalali years supported are limited by the calendar table ([persian-calendar](../../../locale-fa/doc/persian-calendar.md)); the Hijri calendar supports years 1 to 9999.
- Hijri dates follow `configureHijri` at the time they are converted; call it before the inputs render ([hijri-calendar](../../../locale-ar/doc/hijri-calendar.md)).
- A calendar must be registered (by its locale, or `KetPsiUI.calendar`) before `calendar="id"` works; an unregistered id is ignored.
- The popup and the trigger button are added to the DOM (the button right after the input, the popup in `<body>`); a CSS rule that targets `input + *` will meet the button.
- The input's CSS fixes its `direction` to `ltr`; the popup takes the direction of the input's parent instead ([date-picker](date-picker.md)).

## Related
[date-picker](date-picker.md) · [calendar](../../../core/doc/dates/calendar.md) · [hijri-calendar](../../../locale-ar/doc/hijri-calendar.md) · [persian-calendar](../../../locale-fa/doc/persian-calendar.md) · [format](../../../core/doc/dates/format.md) · [field](../field/field.md) · [number](../number/number.md) · [KpValueAccessor](../../../angular/projects/ui-angular/doc/lib/kp-value-accessor.md) · [index](../index.md)
