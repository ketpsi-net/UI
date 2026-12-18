# fa.ts
[Source](../src/fa.ts) · Package: @ketpsi-net/ui-locale-fa

## Purpose
The Persian locale, as a plugin: `KetPsiUI.use(fa)` or `KetPsiUI.locale = fa`. Also exports `normalizePersian`, its search rule. The same data lived in the core (`fa`) before the core became language-neutral ([locale](../../core/doc/locale/locale.md)).

## How it works
`fa` is `defineLocale({...})` ([locale](../../core/doc/locale/locale.md)) with:
- `code: 'fa-IR'`, `dir: 'rtl'`, `digits: 'arabext'` (۰-۹).
- `calendar: 'persian'` and `calendars: [persian]`, so the calendar is registered together with the locale ([persian-calendar](persian-calendar.md)).
- `firstDayOfWeek: 6` (Saturday), Persian `weekdayNames` (long, short, narrow).
- `monthNames` for the `gregory` and `islamic` calendars in Persian. The Persian calendar's own Persian names come from the calendar.
- `number: { decimalInputs: ['/', '٫'] }`: these are typed as a decimal mark in `kp-number` ([number](../../ui/doc/number/number.md)). No `decimalSeparator`, so `.` is shown.
- `normalizeSearch: normalizePersian`.
- Every `KpText` translated.

`normalizePersian(text)`: Arabic ي and ى become ی, Arabic ك becomes ک, and a zero-width non-joiner becomes a space. The core's `normalizeSearch` applies it after converting digits ([normalize-search](../../core/doc/text/normalize-search.md)).

## Decisions and why
- **A separate package.** The core knows no language; an app that needs only English or another language does not ship Persian data.
- **Persian-specific typing and search rules are locale data.** They used to be hard-coded in the core (`kp-number` aliases, letter folding); now `decimalInputs` and `normalizeSearch` carry them.
- **Arabic letters fold to Persian ones.** Data and keyboards mix them, so "علي" must find "علی" (the old app's ی/ک search idea, [roadmap](../../../docs/roadmap.md)).
- **ZWNJ becomes a space, not removed.** "صندوق‌دار" and "صندوق دار" match each other.

## Pitfalls
- Locales are compared by reference; use the exported `fa` object, or build a variant with `defineLocale({ ...fa, ... })`.
- `typeMismatch` and `patternMismatch` have the same text.

## Related
[persian-calendar](persian-calendar.md) · [locale](../../core/doc/locale/locale.md) · [Package README](README.md)
