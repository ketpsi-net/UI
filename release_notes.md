# KetPsi.UI — Release Notes

## 0.1.2

- New package `@ketpsi/ui-code`: `pre[kp-code]` shows code with syntax colours, a copy button and line numbers, and always reads left to right. Its own small tokenizer colours the code with no other dependency, and the text stays plain (CSS Custom Highlight API). Languages are separate entries, so an app loads only what it shows: `@ketpsi/ui-code/web` (HTML, CSS, JavaScript, TypeScript), `/json` and `/csharp`; `defineLanguage` adds more.
- `@ketpsi/ui-core`, `@ketpsi/ui-locale-fa` and `@ketpsi/ui-locale-ar`: the copy texts for code blocks.
- The README explains installing behind a private npm mirror.

## 0.1.1

- Number inputs sit at the end of the line, like number columns in `kp-data-table`: on the left in Persian and Arabic, with room kept for a suffix.
- Date, time and mask inputs, and date columns in `kp-data-table` (also while editing), read left to right and line up on the left in every language.
- A double click on an editable `kp-data-table` cell starts editing it, like Enter and F2.
- The packages are published from GitHub Actions with npm trusted publishing and provenance; `@ketpsi/ui-angular` no longer ships a stray `.package-files` file.

## 0.1.0

First public release. Every component is a `kp-*` attribute on a native HTML element, with no framework dependency.

- `@ketpsi/ui-core`: behavior registry, plugin API, language-neutral locale, themes as plugins, calendars, table definitions and an `.xlsx` writer.
- `@ketpsi/ui`: form controls, dates and times, lookups, data table, list and tree, navigation, dialogs, toasts and the other feedback components, layout and the application frame.
- `@ketpsi/ui-charts`: line, area, column, bar and donut charts and sparklines.
- `@ketpsi/ui-flow`: a flow diagram canvas for process designers.
- `@ketpsi/ui-forms`: forms written as HTML, CSS and TS, with tools for a visual designer.
- `@ketpsi/ui-locale-fa` and `@ketpsi/ui-locale-ar`: Persian with the Jalali calendar, Arabic with the Hijri calendar.
- `@ketpsi/ui-theme-base`, `-material`, `-bootstrap` and `-fluent`: themes, light and dark, with a compact density.
- `@ketpsi/ui-angular`: typed form binding and services for Angular.
