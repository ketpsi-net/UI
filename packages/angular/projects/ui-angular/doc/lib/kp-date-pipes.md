# kp-date-pipes.ts
[Source](../../src/lib/kp-date-pipes.ts) · Package: @ketpsi-net/ui-angular

## Purpose
Two pipes that show dates in the active KetPsi locale: `kpDate` writes the date in the locale's calendar and digits (`۱۴۰۳/۰۵/۱۲` in Persian), `kpRelativeTime` says how long ago it is (`۳ ساعت پیش`). They are thin wrappers over `formatDate` and `formatRelativeTime` of [display](../../../../../core/doc/dates/display.md), which has the accepted inputs and options. Angular's own `date` pipe cannot write Persian or Hijri calendars.

```html
{{ order.createdAt | kpDate }}
{{ order.createdAt | kpDate: { time: true } }}
{{ order.createdAt | kpDate: { month: 'long' } }}
{{ order.updatedAt | kpRelativeTime }}
{{ order.updatedAt | kpRelativeTime: { absoluteAfterDays: 7 } }}
```

Import `KpDatePipe` and `KpRelativeTimePipe` in a standalone component's `imports` (exported from `public-api.ts`, they are not part of `KpForms`).

## How it works
- `KpDatePipe` (`name: 'kpDate'`) `transform(value, options?)`: `formatDate(value, options)`. `value` is a `Date`, epoch milliseconds or an ISO text; the result is empty for `null`.
- `KpRelativeTimePipe` (`name: 'kpRelativeTime'`) `transform(value, options?)`: `formatRelativeTime(value, options)`.
- **Locale version signal.** A module-level `signal` counts locale changes (`onLocaleChange`). Each `transform` reads it, so a template that uses a pipe depends on the signal and is drawn again when the locale changes.
- **Cache.** Each pipe instance keeps its last input and output. It returns the kept text while the value, the options object (by reference), for `kpRelativeTime` also `options.now`, and the locale version are all the same; otherwise it computes again.

## Decisions and why
- **The pipes are impure (`pure: false`) with their own cache.** A pure pipe would not run again after a locale change, and the text would stay in the old language. Impure pipes run on every check; the cache makes that cheap.
- **The locale is followed through a signal, not through zone.js.** The code comment says the signal read inside the pipe works without zone.js: apps with zoneless change detection (`provideZonelessChangeDetection`) still redraw the template on a locale change. The spec checks it without zone.js.
- **`kpRelativeTime` doesn't tick by itself.** The cache holds the text until an input changes. The comment's way to keep it fresh: pass `now` in the options, a signal's value that a timer updates, so the text is recomputed when `now` changes.

## Pitfalls
- A literal options object in the template (`{ time: true }`) is created once by Angular's pure-function memoization, so the cache works; an options object built in the component on each call defeats the cache (it recomputes every check, still correct).
- Without `now`, `kpRelativeTime` text goes stale as time passes: `3 minutes ago` stays until the value, options or locale change.
- `kpRelativeTime` compares `options.now` by value (`===`): pass a number or a string, not a new `Date` each time, or the cache is missed.

## Related
[display](../../../../../core/doc/dates/display.md) · [locale](../../../../../core/doc/locale/locale.md) · [public-api](../public-api.md) · [Package README](../README.md)
