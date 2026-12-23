# KetPsi.UI — Release Notes

## 0.2.0

### Breaking changes

- `kp-data-table`: sorting and filters are opt-in per column. A column sorts only with `sortable: true`, and gets a filter box only with `filter: true` (the type's operator) or an operator name. The filter row shows only when a column has a filter. Add these options to tables that relied on the old defaults.
- `kp-data-table`: titles follow the page direction, and number and date values sit on the left in every language. A column's `align` still sets both.
- `kp-busy`: the busy element can't be used while the ring runs. Form controls get `disabled`, other elements `inert` with the disabled look. `kp-busy-interactive`, or `markBusy(element, { interactive: true })`, keeps an element usable.

### New

- `kp-data-table`: `merge: true` or `merge: (previous, row) => boolean` shows neighbouring rows that belong together as one cell. Editing it changes every row in it, and the Excel export writes merged cells (`KpSheet.merges` in `@ketpsi/ui-core`).
- `@ketpsi/ui-core`: `filterOperatorOf(column)` gives the filter operator a column uses.
- `kp-slider` and `kp-range-slider`: `tick-labels` writes the values under the steps, and `hover-value` shows a tooltip with the value under the mouse.

### Fixes

- `kp-data-table`: a `kp-table-command="add"` button is enabled once an editable definition arrives, also when the table is registered after the components start.
- `kp-data-table`: date cells keep their border on the left in right-to-left tables.
- `@ketpsi/ui-charts`: axis labels, category names and values read in the page direction, so Persian and Arabic labels keep their word order.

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
