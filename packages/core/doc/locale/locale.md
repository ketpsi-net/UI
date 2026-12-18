# locale.ts
[Source](../../src/locale/locale.ts) · Package: @ketpsi-net/ui-core

## Purpose
Holds the active locale (texts, direction, digits, calendar, month and weekday names, number and search rules) and notifies components when it changes. Components never hard-code user-facing text; they read `getLocale().text`. The core is language-neutral and ships only `en`; every other language is a locale plugin, built with `defineLocale`, such as [fa](../../../locale-fa/doc/fa.md) and [ar](../../../locale-ar/doc/ar.md). Apps switch with `KetPsiUI.locale = fa` ([ketpsi-ui](../plugins/ketpsi-ui.md)).

## How it works
- `KpText` lists the texts components use: `ok`, `cancel`, `yes`, `no`, `close`, `search`, `noResults`, `all`, `loading`, `loadFailed`, `pathSeparator` (between the names of a chosen tree item's ancestors, ` › `; the bidi algorithm mirrors it in right-to-left text, so the Persian and Arabic locales keep the same character), `notifications` (the accessible name of the toast region, [toast](../../../ui/doc/toast/toast.md)), `required`, `invalid` and the validation texts `tooShort`, `tooLong`, `rangeUnderflow`, `rangeOverflow`, `patternMismatch`, `typeMismatch`, `badInput`. `tooShort`, `tooLong`, `rangeUnderflow` and `rangeOverflow` contain a placeholder (`{min}` or `{max}`) that `formatText` fills. Phase 4 added the date texts `invalidDate` (a typed date that does not exist), `chooseDate`, `today`, `previousMonth`, `nextMonth`, `previousYear`, `nextYear` ([date-picker](../../../ui/doc/date/date-picker.md)); date-time inputs added `invalidTime`, `time`, `hour`, `minute`, `second` and `now` ([date](../../../ui/doc/date/date.md)); date ranges added the quick picks `datePresets` (their group's name), `thisWeek`, `thisMonth`, `lastMonth` and `thisYear` ([date-range](../../../ui/doc/date/date-range.md)) and the navigation texts `breadcrumb`, `pagination`, `previousPage`, `nextPage` and `page` (placeholder `{page}`) ([navigation](../../../ui/doc/navigation/navigation.md)). Phase 5 added the table texts ([data-table](../../../ui/doc/data-table/data-table.md)): `rowNumber` (header of the row-number column), `selectRow`, `selectAllRows`, `filterColumn` (placeholder `{column}`), `noRows`, `rowsPerPage`, `rowRange` (placeholders `{from}`, `{to}`, `{total}`), `columns`, `resetColumns`, `exportExcel`, `removeRowsConfirm`, `total` and `resizeColumn` (placeholder `{column}`). The file input added `chooseFile`, `chooseFiles`, `dropFile`, `dropFiles`, `removeFile` (placeholder `{name}`), `fileTypeNotAllowed` (`{name}`), `fileTooLarge` (`{name}`, `{max}`) and `tooManyFiles` (`{max}`) ([file](../../../ui/doc/file/file.md)).
- `KpLocale`:
  - `code`: BCP 47, for `Intl` and `lang`. `dir`: `rtl` or `ltr`.
  - `digits` (`KpDigits`): any `Intl` numbering system, such as `latn`, `arabext` (Persian) or `arab` (Arabic) ([digits](../text/digits.md)).
  - `calendar`: the id of the calendar dates are typed and shown in (a string; an input can choose another with its `calendar` attribute).
  - `firstDayOfWeek`: first column of the calendar popup, 0 = Sunday to 6 = Saturday.
  - `weekdayNames`: `{ long, short, narrow }`, each seven names starting with **Sunday**.
  - `monthNames?`: optional, 12 names per calendar id in the locale's language. They win over the calendar's own names, so a locale can name the months of calendars it doesn't bring.
  - `number?`: `{ decimalSeparator?, decimalInputs? }`: the decimal mark `kp-number` shows, and other characters typed as one ([number](../../../ui/doc/number/number.md)).
  - `normalizeSearch?`: extra search rules, applied by [normalize-search](../text/normalize-search.md).
  - `calendars?`: calendars the locale brings; they are registered with it ([get-calendar](../dates/get-calendar.md)).
  - `text`: all `KpText` keys.
- `defineLocale(definition)`: returns `KpLocale & KpPlugin`. Only `code` is required.
  - Missing `dir`, `digits`, `firstDayOfWeek` and `weekdayNames` come from the browser's `Intl` for that code (computed on first need); `calendar` defaults to `gregory`.
  - Texts not given are English.
  - The plugin name is `locale:<code>`; `install()` calls `registerLocale`. So `KetPsiUI.use(locale)` registers it.
  - The locale's `calendars` are registered right away, even before the locale is registered or active.
- Registry: `registerLocale(locale)` (by code, with its calendars), `getLocales()` (registration order, English first), `findLocale(code)` (the exact code, else the first locale with the same language: `fa` finds `fa-IR`).
- `en`: en-US, ltr, Latin digits, Gregorian, week starts on Sunday. The default and the only locale in core.
- `getLocale()`: the current locale.
- `setLocale(locale | code)`: a code is looked up with `findLocale`; an unknown code logs a warning and changes nothing. A locale object is registered if it is not (with its calendars). The same locale is ignored; otherwise it is stored and a `change` event is dispatched on a private `EventTarget`.
- `onLocaleChange(listener, signal?)`: adds a listener called with the new locale; removed when `signal` aborts.
- `formatText(template, values, locale = current)`: replaces `{name}` placeholders. A number is written with the locale's digits (`toLocalDigits`), so `formatText(fa.text.tooShort, { min: 3 })` gives `حداقل ۳ نویسه وارد کنید`. A string is inserted as it is. A placeholder with no value is left as written.
- `digitsFor(element, locale = current)`: the digits an element shows. The `digits` attribute of the element or its nearest ancestor (any `Intl` numbering system; `locale` or an unknown value means the locale's), else `locale.digits`. Every component that shows digits uses it, so `<html digits="latn">` keeps Latin digits in the whole page and `digits="latn"` on one input keeps them there.
- `LOCAL_DIGITS_ATTRIBUTE` (`data-kp-local-digits`): marks a plain text control that shows local digits (set by `kp-field`); `getFormValue` and the Angular adapter read its text with Latin digits.
- `applyLocaleToDocument(locale = current, doc = document)`: sets `lang` and `dir` on `<html>`.

## Defining translations
**(a) A new language.** Give the code and the texts you translate; the rest comes from `Intl` or English:
```ts
import { defineLocale, KetPsiUI } from '@ketpsi-net/ui-core';

export const de = defineLocale({
  code: 'de-DE',
  text: { ok: 'OK', cancel: 'Abbrechen', yes: 'Ja', no: 'Nein' /* … the other texts */ },
});
KetPsiUI.use(de); // for a language picker
KetPsiUI.locale = de; // or KetPsiUI.locale = 'de-DE' once registered
```
Add `monthNames`, `firstDayOfWeek`, `number`, `normalizeSearch` or `calendars` when the language needs them; `@ketpsi-net/ui-locale-fa` is a full example.

**(b) Override some texts of an existing locale.** Spread it into a new definition:
```ts
import { defineLocale, KetPsiUI } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';

const myFa = defineLocale({ ...fa, text: { ...fa.text, noRows: 'موردی وجود ندارد' } });
KetPsiUI.locale = myFa;
```
The spread keeps the calendars, so they are registered again.

**(c) Placeholders.** Some texts contain `{name}` placeholders that components fill with `formatText`: `{min}`, `{max}`, `{page}`, `{column}` and, in `rowRange`, `{from}`, `{to}` and `{total}`. Keep them in your translation: `rowRange: '{total} Zeilen, {from} bis {to}'`. Numbers are written with the locale's digits.

**(d) Switching at runtime.** `KetPsiUI.locale = other` notifies every component, which writes its texts, names and digits again (the data table renders its header, rows and footer again; `kp-date` writes its value in the new calendar). `setLocale` does not change `<html lang dir>`; call `applyLocaleToDocument()` for that.

**(e) Your own strings are not covered.** The locale holds the texts the library shows itself. Labels, headings and messages of your application are not part of it; use your framework's i18n for them. That includes the column titles of a table definition.

## English UI with another calendar
The language and the calendar are separate. To show Persian dates in an English UI:

- **One input:** `<input kp-date calendar="persian">`, with the Persian calendar registered (`KetPsiUI.use(fa)` or `KetPsiUI.calendar(persian)`, from `@ketpsi-net/ui-locale-fa`). The input types, parses and shows Persian dates with English month names (`Mordad`); its value stays a Gregorian ISO date.
- **The whole app:**
```ts
import { defineLocale, en, KetPsiUI } from '@ketpsi-net/ui-core';
import { persian } from '@ketpsi-net/ui-locale-fa';

KetPsiUI.locale = defineLocale({ ...en, code: 'en-IR', calendar: 'persian', firstDayOfWeek: 6, calendars: [persian] });
```
Date inputs without a `calendar` attribute, the date columns of a data table and the date filters then all follow it. The same works with `calendar: 'islamic'` ([hijri-calendar](../../../locale-ar/doc/hijri-calendar.md)).

## Decisions and why
- **The core ships only English.** It is language-neutral, so an app pays only for the languages it uses; Persian and Arabic are the packages `@ketpsi-net/ui-locale-fa` and `@ketpsi-net/ui-locale-ar`.
- **A locale is a plugin.** `defineLocale` returns something `KetPsiUI.use` accepts, so a language picker can list `getLocales()` and switch by code, and a locale registers the calendars it needs itself.
- **`defineLocale` fills the gaps from `Intl` and English.** A new language needs only a code and its texts; the layout fields (direction, digits, first day, weekday names) have sensible defaults. The code gives no further reason.
- **Calendars are registered with the locale, immediately.** Using a locale is enough to use its calendar, even before it is registered or active.
- **Search and typing rules are locale fields** (`normalizeSearch`, `number`), so the core holds no Persian or Arabic special cases.
- **A private `EventTarget`, not `document`.** The locale module works without a `document` (SSR, tests, workers) and does not pollute the page's event space.
- **`setLocale` does not touch the document.** Changing the text language and changing the page `lang`/`dir` are separate choices; apps call `applyLocaleToDocument` when they want both.
- **`onLocaleChange` takes an `AbortSignal`.** Behaviors pass `this.signal` so subscriptions end with the behavior ([behavior](../behaviors/behavior.md)).
- **Locale texts replace browser texts.** The browser's validation message follows the browser language, not the app locale, so components such as [KpField](../../../ui/doc/field/field.md) use `required` and `invalid` from here.
- **Validation texts have `{placeholders}` filled by `formatText`, and numbers are written with the locale's digits.** A Persian message with Latin digits looks wrong, and the limit comes from the control, so it cannot be part of a fixed text.
- **Month and weekday names are data, not read from `Intl`.** Nothing in the date code depends on the browser's `Intl`, so every browser, device and WebView gives the same names, and an app can change a name by defining its own locale. (Weekday defaults in `defineLocale` do come from `Intl`, but only when a locale doesn't give them.) Month names are looked up in the locale, then the calendar ([format](../dates/format.md)).
- **`firstDayOfWeek` is a field of the locale.** The calendar popup needs it next to the calendar and the digits; the code gives no further reason.
- **Same-locale `setLocale` is ignored** so listeners do not re-render for nothing.

## Pitfalls
- Locales are compared by reference. A new object with the same content triggers a change event.
- A locale that is not registered cannot be set by code. `KetPsiUI.locale = 'fa'` warns and does nothing until `KetPsiUI.use(fa)` ran.
- Changing `dir`/`lang` on the document must be done by the app (`applyLocaleToDocument`).
- Importing `fa` or `ar` does not register them; use `KetPsiUI.use(fa)` or set `KetPsiUI.locale = fa`.
- `defineLocale` reads the browser's `Intl` for the defaults; a locale that gives them all avoids that.
- `typeMismatch` and `patternMismatch` have the same text in `en`; the message cannot say which format is expected.

## Related
[digits](../text/digits.md) · [normalize-search](../text/normalize-search.md) · [get-calendar](../dates/get-calendar.md) · [theme](../themes/theme.md) · [ketpsi-ui](../plugins/ketpsi-ui.md) · [fa](../../../locale-fa/doc/fa.md) · [ar](../../../locale-ar/doc/ar.md) · [index](../index.md) · [Architecture](../../../../docs/architecture.md)
