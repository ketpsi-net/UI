# @ketpsi/ui-core

The framework-free foundation of KetPsi.UI. It provides the attribute behavior registry that turns `kp-*` attributes into live components, the plugin API, the locale (language-neutral: only `en` ships, other languages are locale plugins such as [@ketpsi/ui-locale-fa](../../locale-fa/doc/README.md) and [@ketpsi/ui-locale-ar](../../locale-ar/doc/README.md)), themes as plugins (`defineTheme`, `KetPsiUI.theme`), text helpers (digit conversion for any `Intl` numbering system, search normalization with a locale hook), calendar arithmetic (Gregorian day numbers and a calendar registry; Persian and Hijri come with the locale packages; no dependency on the browser's `Intl`), the table definition model with its filter, sort, total and Excel-export functions, and small DOM helpers. It has no DOM structure and no CSS; components live in [@ketpsi/ui](../../ui/doc/README.md) and use it. Framework adapters depend on this package; it never depends on them. Zero runtime dependencies.

## Rules
- Behaviors attach to native elements by attribute and declare their allowed `hosts`.
- Behaviors add listeners with `{ signal: this.signal }`.
- No user-facing text in code that components share: texts come from the locale.
- Strict TypeScript, no `any`, no prototype patching. Every helper has a spec.

## Layout
| Folder | Contents |
|---|---|
| `src/behaviors` | `KpBehavior` base class and the registry |
| `src/dates` | calendar arithmetic on day numbers (Gregorian), the calendar registry, and date text formatting and parsing |
| `src/dom` | id helpers, template helper, property observer, floating placement and popover helpers, roving focus, type-ahead |
| `src/forms` | typed form values |
| `src/icons` | icon registry (SVG to CSS data URL) |
| `src/locale` | locale type, `defineLocale`, `en`, locale registry, change notification, text formatting |
| `src/lookups` | lookup definitions and registry |
| `src/plugins` | `KetPsiUI` entry point and `KpPlugin` |
| `src/tables` | table definitions and registry, filter/sort/total functions, `.xlsx` writer |
| `src/text` | digit conversion and search normalization |
| `src/uploads` | uploader definitions and registry for `kp-file upload` |
| `src/themes` | `defineTheme`, theme registry, `setTheme` |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public API list |
| [behaviors/behavior](behaviors/behavior.md) | Base class with lifecycle hooks and abort signal; behavior type interfaces |
| [behaviors/registry](behaviors/registry.md) | Attribute to behavior mapping, MutationObserver, upgrade and flush |
| [dates/calendar](dates/calendar.md) | Day numbers, the `gregorian` calendar, `KpCalendar`, `isValidDate`, ISO conversion, `addMonths` |
| [dates/get-calendar](dates/get-calendar.md) | Calendar registry: `registerCalendar`, `getCalendar`, `isCalendarId`, `getCalendars` |
| [dates/format](dates/format.md) | `formatDay`, `parseDay`, `monthName` (locale, then calendar names), `weekdayNames` |
| [dates/display](dates/display.md) | `readDate`, `formatDate`, `formatRelativeTime`: a `Date`, number or ISO text as text in the locale's calendar, digits and language |
| [dom/ids](dom/ids.md) | Unique ids and `aria-describedby`-style references |
| [dom/floating](dom/floating.md) | `placeFloating` (flip, RTL, viewport clamp, element or `pointAnchor`) and `showPopover` / `hidePopover` / `isPopoverOpen` |
| [dom/roving](dom/roving.md) | `nextRovingIndex`: arrow/Home/End focus movement for tabs, toolbar, menu |
| [dom/typeahead](dom/typeahead.md) | `createTypeahead`: type-ahead shared by menu, list and tree |
| [dom/virtual-window](dom/virtual-window.md) | `KpVirtualWindow`: renders only the rows on screen (list, lookup popup, data table) |
| [dom/observe-property](dom/observe-property.md) | Observe `input.value = x` made by code, through a shared instance accessor |
| [dom/reflect-attribute](dom/reflect-attribute.md) | `reflectBooleanAttribute`: a boolean property that mirrors an attribute, for frameworks that set `multiple` as a property |
| [dom/template](dom/template.md) | Cached HTML template to fragment |
| [forms/custom-error](forms/custom-error.md) | `setCustomError`, `getCustomError`: one custom validity message per source, so parts don't erase each other's |
| [forms/form-reset](forms/form-reset.md) | `onFormReset`: run code after a form reset has restored the default values |
| [forms/form-value](forms/form-value.md) | `getFormValue`, `getControlValue`, `KpFormValueProvider`: typed form values |
| [icons/icons](icons/icons.md) | `registerIcons`, `getIcon`, `onIconsRegistered`, `KpIconSet`: SVG icons by name for `kp-icon` |
| [locale/locale](locale/locale.md) | `KpLocale`, `defineLocale` (a locale is a plugin), `en`, `registerLocale`, `findLocale`, `setLocale`, change events, `formatText`, defining translations |
| [lookups/lookup](lookups/lookup.md) | `defineLookup`, `registerLookup`, `getLookup`, `onLookupRegistered`, `KpAnyLookup` |
| [lookups/lookup-tree](lookups/lookup-tree.md) | `buildLookupTree`, `lookupTreeRows`, check states: the tree behind a lookup with `parent` / `children` |
| [masks/mask](masks/mask.md) | `defineMask`, `registerMask`, `getMask`, `onMaskRegistered`, `parseMaskPattern`, `applyMask`, `typedCount` |
| [uploads/upload](uploads/upload.md) | `defineUploader`, `registerUploader`, `getUploader`, `onUploaderRegistered`, `KpUploaderDefinition`: where the files of `kp-file upload` go |
| [plugins/ketpsi-ui](plugins/ketpsi-ui.md) | `KetPsiUI`, `use`, `define`, `lookup`, `table`, `icons`, `calendar`, `locale`, `theme` |
| [tables/table](tables/table.md) | `defineTable`, `KpColumn`, `KpTableDefinition` (load and query modes), registry, `KpTableQuery`, `KpTablePage`, `KpTableHandle` |
| [tables/query](tables/query.md) | `parseFilter`, `filterRows`, `sortRows`, `columnTotal`, `formatColumnNumber` |
| [tables/xlsx](tables/xlsx.md) | `createXlsx` (no dependency), `downloadBlob` |
| [text/digits](text/digits.md) | Digit conversion for any `Intl` numbering system |
| [text/normalize-search](text/normalize-search.md) | Search normalization (with the locale's hook) and matching |
| [themes/theme](themes/theme.md) | `defineTheme`, `registerTheme`, `getThemes`, `setTheme`, `onThemeChange`: themes as plugins |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
