# format.ts
[Source](../../src/dates/format.ts) · Package: @ketpsi-net/ui-core

## Purpose
Reading and writing dates and times as text, plus the month and weekday names of the calendar popup. Works on the day numbers of [calendar](calendar.md) and on the active [locale](../locale/locale.md).

## How it works
- `formatDay(day, calendar)`: `yyyy/mm/dd` with **Latin digits**, the form typed into inputs (`formatDay(day, gregorian)` gives `2024/08/02`).
- `formatDayForDisplay(day, locale = current, calendar = the locale's calendar)`: the same text with the locale's digits ([digits](../text/digits.md)), for messages and labels.
- `parseDay(text, calendar)`: reads `1403/5/12`, `1403-05-12`, `۱۴۰۳/۰۵/۱۲` or `14030512`.
  1. Digits are converted to Latin and the text is trimmed; empty gives `null`.
  2. Eight digits are split 4-2-2; otherwise the text is split on any run of non-digits and must give exactly three parts.
  3. A year of one or two digits means the **current century of that calendar**: the century of today's year in `calendar` is added (`03` is 1403 in Persian, 2003 in Gregorian and 1403 in Hijri, as of today). A year of 3 or 5+ digits gives `null`.
  4. `calendar.toDay` validates; the result is `null` for anything that is not an existing date.
- `monthName(year, month, calendar, locale = current)`: the first that exists of
  1. the locale's `monthNames[calendar.id]`,
  2. the calendar's `monthNames` in the locale's language (the part of `code` before `-`),
  3. the calendar's English `monthNames`,
  4. the month number written with the locale's digits.

  So `مرداد` (`fa`, Persian), `Mordad` (`en`, Persian), `August` (`en`, Gregorian). `year` is not used (the parameter is kept for calendars whose month names could depend on it).
- `formatTime(seconds, precision = 'minutes')`: seconds since midnight as `HH:mm`, or `HH:mm:ss` with `'seconds'` (`KpTimePrecision`), 24-hour with Latin digits.
- `parseTime(text)`: a 24-hour time into seconds since midnight, or `null`. Digits are converted to Latin. Accepts `14:30`, `14:30:05`, one or two numbers per part (`9:5`), and digits alone: `9` (hour), `930` and `1430` (hour and minute), `143005`; an odd count of digits gets a leading zero. Hours above 23 or minutes and seconds above 59 give `null`.
- `dateTimeFromIso(iso)`: a local ISO date or date-time into `KpDateTime` (`{ day, seconds }`): `2024-08-02` (midnight), `2024-08-02T14:30`, `2024-08-02 14:30:05`; fractions of a second are ignored and a zone (`Z`, `+03:30`) is not accepted. `null` for anything else.
- `isoFromDateTime(value, precision = 'minutes')`: `2024-08-02T14:30`, or `2024-08-02T14:30:05` with `'seconds'`: the form of `<input type="datetime-local">`.
- `weekdayNames(locale = current, width = 'short')`: a copy of the locale's `weekdayNames[width]` (`narrow`, `short` or `long`): seven names starting with **Sunday**. The popup rotates them with `locale.firstDayOfWeek`.

## Decisions and why
- **Input text uses Latin digits; display text uses the locale's digits.** Typing and parsing then have one form, while messages (for example the `min` limit in a validation text) still show Persian digits in Persian ([locale](../locale/locale.md)).
- **`parseDay` is lenient about separators and digits.** Users type dates in many ways; the doc of `kp-date` lists the accepted forms ([date](../../../ui/doc/date/date.md)).
- **Times are 24-hour and local, without a zone.** Persian and most business forms write 24-hour times, and `datetime-local` (the native date-time value) has no zone either; the server decides what zone the time is in.
- **Month names: locale first, then the calendar, then English.** A locale can name any calendar, a calendar package brings its names in the languages it knows, and a locale without either still shows readable English names or numbers instead of nothing. (The order is the code's; no other reason is stated.)
- **Names come from the locale and calendars, not from `Intl`.** Nothing in the date code depends on the browser's `Intl`, so every browser, device and WebView gives the same names; an app can also change them by defining its own locale ([locale](../locale/locale.md)). Before phase 5 the names came from `Intl.DateTimeFormat`.

## Pitfalls
- `weekdayNames` starts on Sunday whatever the locale; rotate with `firstDayOfWeek`.
- A two-digit year is always in the current century of the calendar (`99` is 1499 in Persian today), not the closest one. The century is read from today's date, so it changes when the century does.

## Related
[calendar](calendar.md) · [locale](../locale/locale.md) · [digits](../text/digits.md) · [date-picker](../../../ui/doc/date/date-picker.md) · [index](../index.md)
