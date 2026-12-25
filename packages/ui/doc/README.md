# @ketpsi/ui

The components of KetPsi.UI. Each component is a `kp-*` attribute on a native element, implemented as a behavior class from [@ketpsi/ui-core](../../core/doc/README.md) plus structural CSS. It contains `kp-button`, `kp-field`, `kp-form`, `kp-number`, `kp-lookup` (also multiple), `kp-autocomplete`, `kp-icon`, field prefix and suffix, the CSS-only choice controls (`kp-checkbox`, `kp-switch`, `kp-radio`, `kp-radio-group`, `kp-checkbox-group`) the phase 4 components `kp-date` (with its calendar popup), `kp-tabs`, `kp-toolbar`, `kp-menu` (with the context menu `kp-context-menu`), `kp-breadcrumb`, `kp-pagination`, `kp-stepper`, and the CSS-only `kp-card`, `kp-fieldset` and `kp-accordion`, the phase 5 data components `kp-data-table` (with its column chooser, editing and Excel export), `kp-list` and `kp-tree`, and the feedback components: `kp-dialog` and `openDialog`, `messageBox`, `kp-toast-region` and `toast`, `kp-tooltip`, `kp-spinner`, `kp-progress`, `kp-alert`, `kp-badge`, `kp-loading` and `withLoading`. Phase 9 adds `kp-busy` (a progress ring around any element, with `markBusy` and `withBusy`), `kp-slider`, the CSS-only `kp-grid`, richer `kp-card` forms (variants, accent, media, clickable, collapsible) and a richer `kp-tooltip`. `kp-date time` is a date-time input, and `kp-time` a time without a date. `kp-skeleton` shows a group's content as placeholder blocks while it loads. `kp-file` is a file input in a field-style box, with drop, chips, checks and image previews. Visual values come from a theme such as [@ketpsi/ui-theme-base](../../theme-base/doc/README.md). Depends only on `@ketpsi/ui-core`.

## Rules
- Components are attributes on native elements and declare `hosts`.
- One folder per component: `x.ts`, `x.css`, `x.html` (only when it adds DOM), `x.spec.ts`.
- CSS in `@layer kp.components`, selectors in `:where()`, only `--kp-*` tokens and logical properties.
- Listeners use `{ signal: this.signal }`; no user-facing text in components, it comes from the locale.

## Layout
| Folder | Contents |
|---|---|
| `src/button` | `kp-button` |
| `src/field` | `kp-field` and its prefix and suffix pieces |
| `src/form` | `kp-form` |
| `src/number` | `kp-number` |
| `src/choice` | CSS-only checkbox, switch, radio and groups |
| `src/lookup` | `kp-lookup` (single or `multiple`) and its searchable popup |
| `src/autocomplete` | `kp-autocomplete` |
| `src/icon` | `kp-icon` and the `basicIcons` set |
| `src/date` | `kp-date` and its calendar popup |
| `src/tabs`, `src/toolbar`, `src/menu` | `kp-tabs`, `kp-toolbar`, `kp-menu` and context menu |
| `src/navigation`, `src/layout` | `kp-breadcrumb`, `kp-pagination`, `kp-stepper`; CSS-only `kp-card`, `kp-fieldset`, `kp-accordion` |
| `src/grid` | CSS-only `kp-grid` (`grid.css` only) |
| `src/slider` | `kp-slider` |
| `src/range-slider` | `kp-range-slider` and its styles: a from–to range with two thumbs |
| `src/time` | `kp-time` and its styles: a time of day without a date |
| `src/splitter` | `kp-splitter` and its styles: resizable panes |
| `src/file` | `kp-file` |
| `src/busy` | `kp-busy`, `markBusy`, `withBusy` |
| `src/data-table` | `kp-data-table` with its layout, cell, column-chooser, header and tree helpers |
| `src/list`, `src/tree` | `kp-list` and `kp-tree` (`tree.css` styles both) |
| `src/dialog`, `src/message-box` | `kp-dialog` (also as a drawer), `openDialog`, `messageBox` |
| `src/confirm-popup` | `confirmPopup`: a yes/no question in a `kp-overlay` next to a button |
| `src/toast`, `src/tooltip` | `kp-toast-region` with `toast`; `kp-tooltip` |
| `src/spinner`, `src/progress`, `src/alert`, `src/badge`, `src/loading`, `src/skeleton`, `src/timeline` | Busy and status components, loading overlay, skeleton, timeline |
| `src/segmented` | `kp-segmented` and its styles |
| `src/rating` | `kp-rating` and its styles |
| `src/split-button` | `kp-split-button` and its styles |
| `src/password` | `kp-password` and its styles |
| `src/autosize` | `kp-autosize` and its styles: a textarea that grows with its text |
| `src/pick-list` | `kp-pick-list` and its styles |
| `src/order-list` | `kp-order-list` and its styles |
| `src/tags` | `kp-tags` and its styles |
| `src/avatar` | `kp-avatar` and its styles |
| `src/divider` | CSS-only `kp-divider` |
| `src/empty` | CSS-only `kp-empty` |
| `src/design` | `kp-design` and its styles: design mode for a form builder's canvas |
| `src/app-shell` | `kp-app-shell` and its styles: header, navigation and content frame |
| `src/filter-bar` | `kp-filter-bar`, `filter-values.ts` and its styles |
| `src/tristate` | `kp-tristate` |
| `src/overlay` | `kp-overlay` and its styles |
| `src/mask` | `kp-mask` and its styles: a text input that follows a pattern the app defines |
| `src/otp` | `kp-otp` and its styles: a one-time code input shown as one box per character |
| `src/internal` | `ensureDefined`, not exported |
| `src` | `index.ts` (exports, plugin) and `styles.css` |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Exports, `components` list, `kpComponents` plugin |
| [styles](styles.md) | Layer order and CSS imports |
| [tokens](tokens.md) | Default values of the `--kp-*` tokens, in the `kp.tokens` layer |
| [button/button](button/button.md) | `kp-button`: variants, colors, sizes, loading state |
| [field/field](field/field.md) | `kp-field`: label, hint, error, localized validation; also fieldset groups |
| [field/adornments](field/adornments.md) | `kp-prefix` / `kp-suffix`: text on the control or buttons inside the field's box |
| [form/form](form/form.md) | `kp-form`: Enter navigation, blocked invalid submit, typed `formValue` |
| [form/control-value](form/control-value.md) | `readKpValue`, `writeKpValue`, `sameKpValue`, `hasLateKpItems`: a control's typed value, for framework adapters |
| [number/number](number/number.md) | `kp-number`: numeric text input with grouping, decimals, range |
| [choice/choice](choice/choice.md) | CSS-only `kp-checkbox`, `kp-switch`, `kp-radio`, groups |
| [lookup/lookup](lookup/lookup.md) | `kp-lookup`: select filled from a lookup, searchable popup, `multiple` with chips, tree mode (`parent` / `children`) |
| [autocomplete/autocomplete](autocomplete/autocomplete.md) | `kp-autocomplete`: free text with suggestions from a lookup, optional server search, ARIA combobox |
| [icon/icon](icon/icon.md) | `kp-icon`: registered SVG as a masked, text-colored, RTL-aware icon; `basicIcons` |
| [date/date](date/date.md) | `kp-date`: typed Jalali/Gregorian/Hijri date, ISO value, `min`/`max`, localized messages |
| [date/date-range](date/date-range.md) | `kp-date-range`: two `kp-date` inputs as a from–to pair, range in the calendar, quick picks |
| [date/date-picker](date/date-picker.md) | The calendar popup of `kp-date`: month grid, keyboard, `firstDayOfWeek` |
| [tabs/tabs](tabs/tabs.md) | `kp-tabs`: ARIA tabs, roving focus, `kp-tab-change` |
| [toolbar/toolbar](toolbar/toolbar.md) | `kp-toolbar`: one Tab stop, arrow keys |
| [menu/menu](menu/menu.md) | `kp-menu`, `kp-menu-trigger`, `kp-context-menu`, `kp-menu-select`, nested submenus |
| [menu/menu-tree](menu/menu-tree.md) | `KpMenuTree`: the submenu logic shared by `kp-menu` and `kp-menubar` |
| [menubar/menubar](menubar/menubar.md) | `kp-menubar`: a horizontal bar of top items with dropdown menus |
| [data-table/data-table](data-table/data-table.md) | `kp-data-table`: definition-driven grid, sort, filter, paging, selection, totals, pinned columns, resize/reorder, editing, row details, tree rows, commands, Excel export |
| [data-table/layout](data-table/layout.md) | `ColumnLayout`: column order, visibility and widths, saved in `localStorage` |
| [data-table/cells](data-table/cells.md) | Cell text, Excel values, cell rendering and editors |
| [data-table/column-chooser](data-table/column-chooser.md) | The column chooser popup |
| [data-table/header](data-table/header.md) | The header above a table: title, actions and search panel |
| [data-table/tree](data-table/tree.md) | `TableTree`: the rows of a tree table, their order, open state and rollups |
| [field/local-digits](field/local-digits.md) | Plain text inputs in `kp-field` show local digits; form value stays Latin |
| [list/list](list/list.md) | `kp-list`: ARIA listbox, single or multiple, `kp-list-change` |
| [list/list-form-control](list/list-form-control.md) | `listFormControl`: hidden select that puts a `kp-list` in its form and `kp-field` |
| [list/list-items](list/list-items.md) | Reading a `kp-list`'s items, parents and children |
| [tree/tree](tree/tree.md) | `kp-tree`: ARIA tree of nested lists, RTL-aware arrows, optional `checkboxes`, `kp-tree-select`, `kp-tree-toggle`; also the CSS of `kp-list` |
| [navigation/navigation](navigation/navigation.md) | `kp-breadcrumb`, `kp-pagination` (`pageList`), `kp-stepper` |
| [layout/layout](layout/layout.md) | CSS-only `kp-card` (variants, accent, media, clickable, collapsible), `kp-fieldset`, `details[kp-accordion]` |
| [grid/grid](grid/grid.md) | CSS-only `kp-grid`: 12 columns, `span` and container-query breakpoints, `auto` columns |
| [slider/slider](slider/slider.md) | `kp-slider`: native range input with filled track, value bubble, ticks, `<output for>` |
| [time/time](time/time.md) | `kp-time`: a 24-hour time typed and shown in the page's digits, value `HH:mm`; arrows step the part under the caret |
| [range-slider/range-slider](range-slider/range-slider.md) | `kp-range-slider`: two native range inputs on one track, kept apart by `min-gap`, with bubbles and ticks |
| [splitter/splitter](splitter/splitter.md) | `kp-splitter`: resizable panes with separator handles, keyboard, drag, collapse, saved sizes |
| [file/file](file/file.md) | `kp-file`: native file input in a field-style box; drop, chips, `accept`/`max-size`/`max-files` checks, image previews |
| [dialog/dialog](dialog/dialog.md) | `<dialog kp-dialog>` on native `showModal`, drawer option; `openDialog<T>()` returning a promise |
| [message-box/message-box](message-box/message-box.md) | `messageBox.show/alert/confirm/ask`; replaces `MessageBoxService` |
| [confirm-popup/confirm-popup](confirm-popup/confirm-popup.md) | `confirmPopup`: yes/no next to a button, built from `kp-overlay` and `kp-button` |
| [toast/toast](toast/toast.md) | `kp-toast-region` and the `toast` service: top-layer region, live announcements, pausable timer, countdown bar, `configure()` |
| [tooltip/tooltip](tooltip/tooltip.md) | `kp-tooltip`: tooltip on hover, focus, click or from code; rich content, colors, sizes, arrow; describes or names the element |
| [spinner/spinner](spinner/spinner.md) | `kp-spinner`: localized progressbar ring |
| [tags/tags](tags/tags.md) | `kp-tags`: a `<select multiple>` shown as a box of typed tags |
| [pick-list/pick-list](pick-list/pick-list.md) | `kp-pick-list`: a `<select multiple>` shown as two lists to move options between |
| [order-list/order-list](order-list/order-list.md) | `kp-order-list`: items the user puts in order, with buttons, keys and drag and drop |
| [password/password](password/password.md) | `kp-password`: a show/hide button in a password field |
| [autosize/autosize](autosize/autosize.md) | `kp-autosize`: a textarea whose height follows its text |
| [split-button/split-button](split-button/split-button.md) | `kp-split-button`: a main kp-button joined to a button that opens a `kp-menu` |
| [segmented/segmented](segmented/segmented.md) | `kp-segmented`: radios or checkboxes as joined buttons; one checkbox is a toggle button |
| [rating/rating](rating/rating.md) | `kp-rating`: stars over a radio group, with hover preview, clearing and a readonly display |
| [skeleton/skeleton](skeleton/skeleton.md) | `kp-skeleton`: a group shown as shimmering placeholder blocks while `loading` |
| [progress/progress](progress/progress.md) | CSS-only `<progress kp-progress>` |
| [alert/alert](alert/alert.md) | `kp-alert`: inline message, dismissible with `kp-dismiss` |
| [badge/badge](badge/badge.md) | CSS-only `kp-badge` and `dot` |
| [timeline/timeline](timeline/timeline.md) | CSS-only `kp-timeline`: events or steps on a vertical line |
| [divider/divider](divider/divider.md) | CSS-only `kp-divider`: a line between parts of a page, with an optional label |
| [empty/empty](empty/empty.md) | CSS-only `kp-empty`: the empty, error and warning state of a list or page (`size="sm"`, `tone`) |
| [design/design](design/design.md) | `kp-design`: design mode for a builder canvas; nothing is used, a click selects (`kp-design-select`) |
| [app-shell/app-shell](app-shell/app-shell.md) | `kp-app-shell`: the frame of an app, with a header, a navigation drawer and scrolling content |
| [filter-bar/filter-bar](filter-bar/filter-bar.md) | `kp-filter-bar`: filter fields of a list with Apply, Clear and saved filters |
| [avatar/avatar](avatar/avatar.md) | `kp-avatar`: a picture in a circle, with initials as the fallback |
| [tristate/tristate](tristate/tristate.md) | `kp-tristate`: a checkbox for yes / no / either |
| [overlay/overlay](overlay/overlay.md) | `kp-overlay`: a small panel opened next to its button |
| [mask/mask](mask/mask.md) | `kp-mask`: a text input that follows a registered or written-in-place pattern |
| [otp/otp](otp/otp.md) | `kp-otp`: a one-time code input drawn as one box per character over a single real input |
| [loading/loading](loading/loading.md) | `kp-loading` overlay and `withLoading` |
| [busy/busy](busy/busy.md) | `kp-busy`: progress ring around any element (endless or 0 to 100), `markBusy`, `withBusy` |
| [internal/ensure-defined](internal/ensure-defined.md) | Services define their behavior when the app did not |
| [internal/latin-form-data](internal/latin-form-data.md) | `submitLatinDigits`: controls showing local digits submit Latin ones |
| [internal/read-only](internal/read-only.md) | `guardReadOnly`: read-only controls (also selects, checkboxes, radios, lists) are sent but can't be reached or changed |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
