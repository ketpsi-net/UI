# persian-calendar.ts
[Source](../src/persian-calendar.ts) · Package: @ketpsi-net/ui-locale-fa

## Purpose
The Persian (Jalali, solar Hijri) calendar for the day-number system of the core ([calendar](../../core/doc/dates/calendar.md)). It is what `<input kp-date calendar="persian">` and the `fa` locale use. Moved here from the core.

## How it works
- `persian` is a `KpCalendar` with `id: 'persian'`.
- Conversion uses the Borkowski algorithm (the same as jalaali-js) over a table of 20 break years, on top of the core's `gregorian` calendar and `isValidDate`.
- Years 1 to 3177 are supported (the first break + 1 to the last break - 1). `toDay` returns `null` outside them, or for a date that does not exist (`1403/12/31` in a non-leap year).
- `daysInMonth`: 31 for months 1-6, 30 for 7-11, and 30 or 29 for month 12 (29 outside the supported years).
- `monthNames` has `en` (`Farvardin`, `Ordibehesht`, ...) and `fa` (`فروردین`, ...), so an English UI can show Persian dates with Latin names.
- It is registered by the `fa` locale (`calendars: [persian]`), or on its own with `KetPsiUI.calendar(persian)`.

## Decisions and why
- **Own conversion, no `Intl`.** Every browser, device and WebView gives the same dates, as for the other calendars ([calendar](../../core/doc/dates/calendar.md)).
- **Month names live on the calendar, by language.** A locale without its own names still shows the calendar's names in its language, else English ([format](../../core/doc/dates/format.md)).
- **Registered by the locale.** Using `fa` is enough; the app does not register the calendar separately.

## Pitfalls
- Importing `persian` alone does not register it; use `KetPsiUI.calendar(persian)` or the `fa` locale. Until then `calendar="persian"` falls back to Gregorian.

## Related
[fa](fa.md) · [calendar](../../core/doc/dates/calendar.md) · [get-calendar](../../core/doc/dates/get-calendar.md) · [Package README](README.md)
