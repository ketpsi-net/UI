# hijri-calendar.ts
[Source](../src/hijri-calendar.ts) · Package: @ketpsi-net/ui-locale-ar

## Purpose
The `islamic` calendar (lunar Hijri) for the day-number system of [calendar](../../core/doc/dates/calendar.md), and `configureHijri` to line it up with an official calendar. It is what `<input kp-date calendar="islamic">` uses ([date](../../ui/doc/date/date.md)).

```ts
import { dayFromIso } from '@ketpsi-net/ui-core';
import { configureHijri, islamic } from '@ketpsi-net/ui-locale-ar';

islamic.toParts(dayFromIso('2025-03-02')!); // a { year, month, day } object; the day depends on the configuration

// Shift every date by a day, and pin two months to the announced start days:
configureHijri({ adjustment: 1, monthStarts: { '1446/09': '2025-03-02', '1446/10': '2025-03-31' } });
```

## How it works
- Without configuration it is the **tabular** Hijri calendar: a 30-year cycle with 11 leap years (2, 5, 7, 10, 13, 16, 18, 21, 24, 26 and 29). In the cycle `1 Muharram 1 AH` is 622-07-18 (day number 1948439). These are the same dates as .NET's `HijriCalendar` and the `islamic-tbla` calendar. Nothing reads the browser's `Intl`.
- `islamic` is a `KpCalendar` (`id: 'islamic'`) with `monthNames` in English (`en`) and Arabic (`ar`). The `ar` locale registers it (`calendars: [islamic]`); without that locale, register it with `KetPsiUI.calendar(islamic)`, otherwise `calendar="islamic"` falls back to Gregorian ([get-calendar](../../core/doc/dates/get-calendar.md)).
  Its parts:
  - `toParts(day)` finds the tabular month of the day (after removing `adjustment`), then steps back or forward until it reaches the month whose start is on or before `day`, so configured month starts are honored.
  - `toDay(parts)` returns `null` for a non-integer, a year outside 1 to 9999, a month outside 1 to 12, or a day outside the month's length.
  - `daysInMonth(year, month)` is the distance between this month's start and the next one's.
- A month's first day is the announced one (`monthStarts`) when there is one, else the tabular first day plus `adjustment`.
- `configureHijri(options = {})` sets the two options below. **Each call replaces the previous settings**; calling it with no argument goes back to the plain tabular calendar. Call it at start-up, before dates are shown.
  - `adjustment`: whole days added to every calculated date, for example `1` when the official calendar starts its months one day later than the formula.
  - `monthStarts`: the officially announced first days of months, `'year/month'` (Hijri, month 1 to 12) to a Gregorian `YYYY-MM-DD`. They win over the calculation; the months next to an announced start get their length from it.
- Validation. `configureHijri` throws a `RangeError` and **keeps the previous settings** when:
  - `adjustment` is not an integer;
  - a `monthStarts` key is not `year/month` with a month from 1 to 12;
  - a `monthStarts` value is not an existing `YYYY-MM-DD` date;
  - an announced start would make the month before it, or the month it starts, shorter than 29 or longer than 30 days.
- `isHijriLeapYear(year)`: whether the year has 355 days in the tabular calculation (its 12th month has 30 days). It ignores `adjustment` and `monthStarts`.

## Decisions and why
- **A calculated calendar, no `Intl`.** The source header and [calendar](../../core/doc/dates/calendar.md) state that nothing in the date code depends on the browser's `Intl`, so every browser, device and WebView gives the same dates.
- **Tabular, with the same dates as .NET `HijriCalendar` and `islamic-tbla`.** The source header names them.
- **`adjustment` and `monthStarts` exist because official lunar dates come from moon sighting.** The source header says so: a country's official dates (Iran's, for example) differ from any formula by a day or two. An app either shifts every date by whole days, or lists the first days the authority announced, month by month.
- **Announced starts win, and the neighbouring lengths follow from them.** A month ends the day before the next one starts, so the calendar has no gaps or overlaps.
- **A bad configuration throws and changes nothing.** The code restores the previous settings before it throws. A month must stay 29 or 30 days long, as a lunar month is.
- **A locale package owns it, not the core.** The core has only Gregorian, so apps that don't need Hijri don't ship it. The reason for putting it in the Arabic package rather than its own is not stated.
- **The settings are module-level state.** `configureHijri` is global for the page, like the locale ([locale](../../core/doc/locale/locale.md)).

## Pitfalls
- Dates in months you did not list use the formula plus `adjustment`; if the official calendar drifts, list more months.
- Nothing notifies components when the configuration changes, so call `configureHijri` before dates are rendered.
- `isHijriLeapYear` follows the formula only; with `monthStarts` the 12th month can have 29 or 30 days whatever it returns.

## Related
[ar](ar.md) · [calendar](../../core/doc/dates/calendar.md) · [get-calendar](../../core/doc/dates/get-calendar.md) · [format](../../core/doc/dates/format.md) · [locale](../../core/doc/locale/locale.md) · [date](../../ui/doc/date/date.md) · [Package README](README.md)
