# ar.ts
[Source](../src/ar.ts) · Package: @ketpsi-net/ui-locale-ar

## Purpose
The Arabic locale, as a plugin: `KetPsiUI.use(ar)` or `KetPsiUI.locale = ar`. Also exports `normalizeArabic`, its search rule.

## How it works
`ar` is `defineLocale({...})` ([locale](../../core/doc/locale/locale.md)) with:
- `code: 'ar'`, `dir: 'rtl'`, `digits: 'arab'` (٠-٩).
- `calendar: 'gregory'`, `firstDayOfWeek: 6` (Saturday), Arabic `weekdayNames`.
- `calendars: [islamic]`: the Hijri calendar is registered with the locale ([hijri-calendar](hijri-calendar.md)). It is not the default; use `calendar="islamic"` on a date input, or a variant such as `defineLocale({ ...ar, code: 'ar-SA', calendar: 'islamic' })`.
- `monthNames` for the `gregory` and `persian` calendars in Arabic. The Hijri names come from the calendar.
- `number: { decimalSeparator: '٫', decimalInputs: ['٫', ','] }`: `kp-number` shows `٫` and accepts it, `,` and `.` as a decimal mark ([number](../../ui/doc/number/number.md)).
- `normalizeSearch: normalizeArabic`.
- Every `KpText` translated.

`normalizeArabic(text)`: removes diacritics (tashkeel) and tatweel; أ إ آ ٱ become ا; ى ئ and Persian ی become ي; ؤ becomes و; ة becomes ه; Persian ک becomes ك.

## Decisions and why
- **A separate package, like `fa`.** The core stays language-neutral.
- **Gregorian is the default calendar, Hijri is brought along.** `ar` is a language, not a country; Arabic-speaking countries differ in which calendar they use, so the locale supplies the Hijri calendar and leaves the choice to the app. (This reading follows the code's doc comment; no other reason is stated.)
- **Search folds Persian letters to Arabic ones**, the mirror of `normalizePersian`, so mixed data matches.
- **`٫` is the decimal mark and `,` is accepted too.** The reason for allowing `,` is not stated in the code.

## Pitfalls
- The locale code is `ar`, with no country; `findLocale('ar-SA')` finds it by language.
- Locales are compared by reference; use the exported `ar` object.

## Related
[hijri-calendar](hijri-calendar.md) · [locale](../../core/doc/locale/locale.md) · [Package README](README.md)
