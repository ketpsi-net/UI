# KetPsi.UI — Release Notes

## 0.4.0

### Features

- `kp-data-table`: custom cells. `render(value, row, { signal, text })` on a column shows an element (buttons, badges, links) or text. Sorting, filtering, totals and the Excel export still use the column's value. A click or key on a control in the cell stays with it; Enter goes into the cell and Escape comes back. The docs show an Angular template, a React component and a Vue component in a cell.
- `kp-data-table`: `digits: 'latn'` and `dir: 'ltr'` on a column keep IP addresses, codes and keys in Latin digits, left to right, in every language.
- `kp-data-table`: `--kp-data-table-cell-padding` sets the space above and below each cell, so the row height.
- `kp-tree`: `checkboxes` gives every item a checkbox. Checking a branch checks everything under it, and a branch shows a dash when only some of it is checked. The values are the checked leaves. `name` and `required` make the tree part of its form.
- `kp-tree checkboxes` binds to a `string[]` with `formControl` and `ngModel` in Angular (`KpListValueAccessor`) and with `useKpValue` in React and Vue.

### Fixes

- `@ketpsi/ui-theme-material`: fields, floated labels and tables in a dialog use the dialog's color, not the page's, so labels show no dark box.

## 0.3.2

### Fixes

- `@ketpsi/ui-react`, `@ketpsi/ui-vue` and `@ketpsi/ui-angular` are published again. The 0.3.1 release stopped before them, so the 0.3.1 changes below reach these three packages in 0.3.2. The other packages are the same as in 0.3.1.

## 0.3.1

### Features

- `kp-size` and `kp-span`: the components read them as well as `size` and `span`. React removes `size` and `span` unless the value is a number, so `size="sm"` and `span="full"` did nothing there. Write `kp-size="sm"` and `kp-span="full"` in React.

### Fixes

- `@ketpsi/ui-react`: the JSX types accept `type` (`kp-alert`), `value` (`kp-rating`), `transform`, `wrap`, `htmlFor`, `placeholder` and `pattern`. `size`, `span` and `rows` now accept numbers only, so a value React would remove is a type error.
- `@ketpsi/ui-vue`: strict templates (`vue-tsc` with `strictTemplates`) accept the components' markup without a `dataAttributes` setting: hyphenated attributes, `@kp-*` listeners and the attributes missing before.
- `@ketpsi/ui-vue`: `DataTable` accepts the table's attributes and listeners in strict templates, and a template ref gives `table` as the `<table>` element.
- `kp-tooltip`: `tooltip-content` works with a `<template>` rendered by React or Vue, which showed an empty popup.
- `kp-tags`: the text box's accessible name separates the tags with `, `, not the Arabic comma, except in languages written with the Arabic script.

## 0.3.0

### New packages

- `@ketpsi/ui-react`: React 19 support. The components need no wrappers in React; the package adds what React can't do on its own:
  - `useKpValue(value, setValue)` binds a control to React state with typed values: a number from `kp-number`, the item value from `kp-lookup`, an array from a multiple `kp-list` or `kp-tags`, `true`, `false` or `null` from `kp-tristate`.
  - `useKpEvent(ref, type, handler)` listens to the components' custom events, such as `kp-page-change`. React 19 ignores `on…` props for them on native elements.
  - `<DataTable table="name" />` puts `kp-data-table` in a wrapper React owns, so React can remove it.
  - `openModal(<Content />, options)` and `useDialogRef()` open React content in a dialog and close it with a result.
  - JSX types for the components' own attributes, such as `variant`, `size` and `pages`, so strict TypeScript accepts `<nav kp-pagination="" pages="12">`.
  
  Write every `kp-*` attribute and every flag with a value in JSX (`kp-button=""`, `collapsed=""`): React drops a bare one.
- `@ketpsi/ui-vue`: Vue 3.5 support. Vue renders the components and listens to their events (`@kp-page-change`) as they are; the package adds:
  - `useKpValue(ref)` binds a control to a Vue ref with typed values, as `v-model` does for native inputs.
  - `<DataTable table="name" />` puts `kp-data-table` in a wrapper Vue owns. Vue can't insert a node before a bare data table, which moves its `<table>` into a frame.
  - `useModal()`, `openModal(Component, options)` and `useDialogRef()` open a Vue component in a dialog, with the app's plugins, and close it with a result.
  - Template types for the components' own attributes, for `vue-tsc` with strict templates and TSX.

  Turn a flag off with `null`, not `false`: Vue writes `false` on an attribute it doesn't know as `"false"`.

### Features

- `@ketpsi/ui`: `readKpValue(element)` and `writeKpValue(element, value)` read and write a control's typed value through its component, as a form does. The React and Vue adapters bind state with them.
- `kp-list` and `kp-tree`: a `multiple` property (`list.multiple = true`) sets the `multiple` attribute, as on a native select. React writes `multiple` as a property, so it now works from JSX. `@ketpsi/ui-core` has the helper, `reflectBooleanAttribute`.

## 0.2.2

### Fixes

- `@ketpsi/ui-theme-material`: a floated label on a read-only field no longer shows a dark box over the field's fill. The label stays solid, so the outline never shows through its text: its upper half is in the surface color and its lower half in the box's fill.

## 0.2.1

### Visible changes

- `kp-number`: the number sits on the left in both page directions, like number columns in `kp-data-table` and the `kp-date`, `kp-time` and `kp-mask` inputs. In left-to-right pages it was on the right. `text-align` on the `kp-field` still overrides it.

### Fixes

- `hidden` hides every element, also one whose component CSS sets `display`: `<div kp-field hidden>`, `data-show-if` on a `kp-field`, and the filter bar's name box and saved row. `@ketpsi/ui`, `@ketpsi/ui-charts`, `@ketpsi/ui-flow` and `@ketpsi/ui-code` carry the rule.
- `kp-time`: typing 9, 3, 0 gives `09:30`. Two digits that can't be an hour (above 23) or a minute (above 59) mean the first digit was it.
- `kp-pagination`: focus stays on the pagination when its buttons are rebuilt, also when the app cancels `kp-page-change` and sets `page` after loading.
- `kp-field`: it sets up once its control appears, so `<fieldset kp-field kp-rating>` works without a warning, and so does a control a framework renders later.
- `kp-app-shell`: a shell's drawer and rail state reaches only its own `kp-app-nav` (a direct child), not that of a shell nested in its main content.
- `kp-tristate` and `kp-filter-bar`: a tri-state's either (`null`) is no longer read as no (`false`). `kp-tristate` has `formValue`, `getFormValue` reads it for a lone checkbox, and the filter bar keeps the two apart in applied and saved values, the count badge and the table filter.
- `withLoading`: it removes `kp-loading` only when it set it, so an attribute the page had set stays.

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
