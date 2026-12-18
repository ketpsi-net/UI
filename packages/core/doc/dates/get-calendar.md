# get-calendar.ts
[Source](../../src/dates/get-calendar.ts) · Package: @ketpsi-net/ui-core

## Purpose
The calendar registry: `registerCalendar(calendar)`, `getCalendar(id)`, `isCalendarId(value)` and `getCalendars()`. Core registers only `gregorian`; locale packages and apps add the others. All four are exported from the package index.

```ts
import { getCalendar, isCalendarId } from '@ketpsi-net/ui-core';

const id = input.getAttribute('calendar');
const calendar = getCalendar(isCalendarId(id) ? id : 'gregory');
```

## How it works
- A private `Map<id, KpCalendar>` starts with `gregorian`.
- `registerCalendar(calendar)` stores it under `calendar.id`; a later call with the same id replaces it. `defineLocale` and `registerLocale` call it for the locale's `calendars`, and `KetPsiUI.calendar(calendar)` calls it too ([locale](../locale/locale.md), [ketpsi-ui](../plugins/ketpsi-ui.md)).
- `getCalendar(id)` returns the registered calendar, and `gregorian` for any other id.
- `isCalendarId(value)` is true only for a string that is registered (`Map.has`, so `'toString'` is not a calendar).
- `getCalendars()` lists the registered calendars, Gregorian first.
- `kp-date` uses `isCalendarId` to read its `calendar` attribute ([date](../../../ui/doc/date/date.md)).

## Decisions and why
- **A registry, not a fixed table.** Core is language-neutral: Persian and Hijri moved to [@ketpsi-net/ui-locale-fa](../../../locale-fa/doc/persian-calendar.md) and [@ketpsi-net/ui-locale-ar](../../../locale-ar/doc/hijri-calendar.md), and an app can add its own calendar. `KpCalendarId` is therefore a plain `string`.
- **A file of its own.** The registry needs `calendar.ts`, and calendar files import from `calendar.ts`; keeping `getCalendar` in `calendar.ts` would make them import each other.
- **Unknown ids fall back to Gregorian,** so untyped JavaScript or a wrong locale value still gets a working calendar. Code that must tell a bad id apart checks it with `isCalendarId` first, as `kp-date` does for its attribute.

## Pitfalls
- A calendar that nobody registered is unknown: `calendar="persian"` gives Gregorian dates until `@ketpsi-net/ui-locale-fa` is used (`KetPsiUI.use(fa)`, or `KetPsiUI.calendar(persian)`).
- A misspelled id (`'persain'`) silently gives Gregorian dates. Check input you don't control with `isCalendarId`.

## Related
[calendar](calendar.md) · [format](format.md) · [locale](../locale/locale.md) · [persian-calendar](../../../locale-fa/doc/persian-calendar.md) · [hijri-calendar](../../../locale-ar/doc/hijri-calendar.md) · [index](../index.md)
