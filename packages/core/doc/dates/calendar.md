# calendar.ts
[Source](../../src/dates/calendar.ts) · Package: @ketpsi-net/ui-core

## Purpose
Date arithmetic on **day numbers**, with the Gregorian calendar built in and the `KpCalendar` shape other calendars implement. The Persian (Jalali) calendar is in [@ketpsi-net/ui-locale-fa](../../../locale-fa/doc/persian-calendar.md) and the Hijri one in [@ketpsi-net/ui-locale-ar](../../../locale-ar/doc/hijri-calendar.md); apps can add their own. It is the base of `kp-date` ([date](../../../ui/doc/date/date.md)) and the calendar popup ([date-picker](../../../ui/doc/date/date-picker.md)). Text parsing and formatting are in [format](format.md).

```ts
const day = gregorian.toDay({ year: 2024, month: 8, day: 2 }); // a number, or null when the date doesn't exist
isoFromDay(day!);                                              // '2024-08-02'
addMonths(day!, 1, gregorian);                                 // 2024/09/02
```

## How it works
- A day is an integer: the Julian Day Number. It is the same in every calendar, so adding days, comparing and sorting are plain integer operations, and converting between calendars is `toDay` of one and `toParts` of the other.
- `KpCalendar` (`id`, `toParts(day)`, `toDay(parts)`, `daysInMonth(year, month)`); `KpDateParts` is `{ year, month (1 to 12), day }`; `KpCalendarId` is a `string` (`gregory`, `persian`, `islamic`, or any id a calendar package defines). `KpCalendar` also has an optional `monthNames` keyed by language (`{ en: [...], fa: [...] }`).
- `gregorian`: the proleptic Gregorian calendar, with English `monthNames`.
- `isValidDate(parts, calendar)`: whether a date exists (whole numbers, month 1 to 12, a day within the month). Exported for calendar authors to use in `toDay`.
- `toDay` returns `null` when the date does not exist (`1403/12/31` in a non-leap Jalali year, month 13, day 0, non-integers).
- Other calendars are registered with `registerCalendar` ([get-calendar](get-calendar.md)): `persian` by the `fa` locale, `islamic` (tabular Hijri, adjustable with `configureHijri`) by the `ar` locale.
- Nothing in the date code (`calendar`, [format](format.md), the calendars of the locale packages) depends on the browser's `Intl`, so every browser, device and WebView gives the same dates and names.
- `weekday(day)`: 0 = Sunday to 6 = Saturday.
- `today()`: the day number of today in local time. `dayFromDate(date)` reads a `Date` in local time; `dateFromDay(day)` gives local midnight (it sets the year with `setFullYear`, so years below 100 are not read as 19xx).
- `isoFromDay(day)`: `YYYY-MM-DD` (Gregorian, year padded to 4 digits). `dayFromIso(iso)`: the reverse; `null` for anything that is not an existing `YYYY-MM-DD` date (the string is trimmed first).
- `addMonths(day, months, calendar)`: moves by whole months in the given calendar and keeps the day of month where it exists (31 becomes 30 at the end of a short month). Returns the input day if the result cannot be converted.

## Decisions and why
- **Day numbers instead of `Date` or `{ y, m, d }` objects.** The source header gives the reason: one integer is the same in every calendar, so adding days, comparing and converting are plain integer operations. It also avoids the time-zone and DST traps of `Date` (this second point is not stated in the code).
- **Own calendar calculations, no `Intl`.** The source header says nothing here depends on the browser's `Intl`, so every browser, device and WebView gives the same dates. Month names come from the locale or the calendar, weekday names from the locale ([format](format.md), [locale](../locale/locale.md)).
- **Only Gregorian lives in core; `KpCalendarId` is a string.** Core is language-neutral. Jalali and Hijri moved to the locale packages that need them, and an app can register more (`KetPsiUI.calendar`). Calendars carry `monthNames` by language so a locale does not have to list them.
- **`isValidDate` is exported.** Calendars in other packages need the same date check as Gregorian.
- **Values stay Gregorian ISO.** `isoFromDay` / `dayFromIso` are the form used in values and `min`/`max`, so servers and forms never see Jalali ([date](../../../ui/doc/date/date.md)).
- **`toDay` returns `null`, it does not throw or roll over.** A typed `1403/12/31` must be reported as invalid, not silently turned into the next year.

## Pitfalls
- `weekday` takes a day number; passing a `Date` gives wrong results, use `dayFromDate` first.

## Related
[get-calendar](get-calendar.md) · [persian-calendar](../../../locale-fa/doc/persian-calendar.md) · [hijri-calendar](../../../locale-ar/doc/hijri-calendar.md) · [format](format.md) · [locale](../locale/locale.md) · [date](../../../ui/doc/date/date.md) · [index](../index.md)
