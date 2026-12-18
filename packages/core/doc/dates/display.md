# display.ts
[Source](../../src/dates/display.ts) · Package: @ketpsi-net/ui-core

## Purpose
Turns a date value from an API or a record into text for people: `formatDate` writes it in the locale's calendar and digits, `formatRelativeTime` says how long ago (or until) it is. It is what the Angular pipes `kpDate` and `kpRelativeTime` call ([kp-date-pipes](../../../angular/projects/ui-angular/doc/lib/kp-date-pipes.md)), and it can be used directly in any framework. `formatDay` and the other functions of [format](format.md) work on day numbers and write *input* text; this file starts from the values apps really hold (`Date`, epoch milliseconds, ISO text).

```ts
formatDate('2024-08-02');                         // 2024/08/02 (en)   ۱۴۰۳/۰۵/۱۲ (fa)
formatDate('2024-08-02T14:30', { time: true });   // 2024/08/02 14:30
formatDate('2024-08-02', { month: 'long' });      // 2 August 2024     ۱۲ مرداد ۱۴۰۳ (fa)
formatRelativeTime(Date.now() - 3 * 3600_000);    // 3 hours ago       ۳ ساعت پیش (fa)
formatRelativeTime(lastSeen, { absoluteAfterDays: 7 }); // the date after a week
```

## How it works
- `KpDateInput = Date | number | string | null | undefined`.
- `readDate(value)`: a `Date` or `null`.
  1. `null`, `undefined` and `''` give `null`; an invalid `Date` or a non-finite number give `null`.
  2. A `Date` is returned as it is; a number is epoch milliseconds.
  3. A text that ends with a zone (`Z`, `+03:30`, `+0330`) is an instant and goes through `new Date(text)`.
  4. Any other text is read by `dateTimeFromIso` ([format](format.md)): a local ISO date or date-time (`2024-08-02`, `2024-08-02T14:30`), in local time. Anything else gives `null`.
- `formatDate(value, options?)` (`KpFormatDateOptions`): empty text for no date. The calendar is `options.calendar` (an object or an id) or the locale's; the digits are the locale's. `month: 'numeric'` (default) writes `yyyy/mm/dd`; `month: 'long'` writes `day monthName year` with the name from `monthName` ([format](format.md)). `time: true` adds ` HH:mm`, `time: 'seconds'` adds ` HH:mm:ss` (24-hour, local time). `options.locale` replaces the active locale for language and digits.
- `formatRelativeTime(value, options?)` (`KpRelativeTimeOptions`): empty text for no date. It compares with `options.now` (default the current time) and uses `Intl.RelativeTimeFormat` with the locale's `code`, `numeric: 'auto'` (so `yesterday`, `last year`) and the locale's digits as numbering system.
  1. With `absoluteAfterDays` and a distance of at least that many days, it returns `formatDate(date, { locale })` instead.
  2. Under 45 seconds is `now`.
  3. Otherwise the first unit, from year down to minute, whose size is reached is used: a year, month (30 days), day and hour at 90 % of their length, a week at its full length, a minute at 75 % (45 minutes reads `1 hour ago`, 26 days `1 month ago`).
  4. Days under a week are counted by calendar day (`dayFromDate(date) - dayFromDate(now)`), not by 24-hour periods. Weeks and larger units round the distance.
  5. `style` is `long` (default), `short` or `narrow`.

## Decisions and why
- **Under a day the text says hours, and "yesterday" counts calendar days.** From the spec: 16 hours ago across midnight reads `16 hours ago`, 37 hours ago reads `2 days ago` when the date is two calendar days before today, and the morning of the day before reads `yesterday`. Counting 24-hour periods would call a late-evening event "yesterday" from the next morning's point of view only after 24 hours, which is not how people say it.
- **A local ISO text without a zone is read in local time; one with a zone is an instant.** Matches the rule of `dateTimeFromIso` and `datetime-local` ([format](format.md)), and a server timestamp with `Z` is shown in the viewer's time.
- **Empty text, not an exception, for a missing or invalid date.** Table cells and templates call it with values that may not be there yet.
- **Digits and language come from the locale, the calendar from the locale or the option.** One call writes `۱۴۰۳/۰۵/۱۲` in `fa` and `2024/08/02` in `en` without the caller choosing.
- **The relative text doesn't update itself.** It is a pure function of the two moments; refreshing is the caller's job (the Angular pipe is impure for this reason, see its doc). `options.now` exists to keep a list consistent and to test.
- **Relative text uses the browser's `Intl.RelativeTimeFormat`**, unlike the month names of [format](format.md), which come from the locale and calendars. The reason is not stated in the code. The spec runs it for `en` and `fa`.

## Pitfalls
- The 45 s, 75 % and 90 % thresholds make the unit change early: 50 minutes is `1 hour ago`.
- Between 21.6 and 24 hours the day unit applies by calendar day, so the text can say `today` (`numeric: 'auto'`) for an event earlier the same calendar day.
- `formatDate` shows local time. An instant (`...Z`) near midnight can show another day than the server's.
- `formatRelativeTime` needs `Intl.RelativeTimeFormat` with the locale's code and numbering system; a locale code the browser does not know falls back to the browser's default language.

## Related
[format](format.md) · [calendar](calendar.md) · [get-calendar](get-calendar.md) · [locale](../locale/locale.md) · [digits](../text/digits.md) · [kp-date-pipes](../../../angular/projects/ui-angular/doc/lib/kp-date-pipes.md) · [index](../index.md)
