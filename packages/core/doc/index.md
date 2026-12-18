# index.ts
[Source](../src/index.ts) · Package: @ketpsi-net/ui-core

## Purpose
The public API of `@ketpsi-net/ui-core`. Everything not listed here (for example `disposeBehavior`) is internal. The package is ESM, has no runtime dependencies and is marked `sideEffects: false`.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `KpBehavior` | class | [behavior](behaviors/behavior.md) |
| `KpBehaviorType`, `KpAnyBehaviorType` | types | [behavior](behaviors/behavior.md) |
| `defineBehavior`, `isBehaviorDefined`, `getBehavior`, `getBehaviors`, `upgrade`, `flushBehaviors` | functions | [registry](behaviors/registry.md) |
| `gregorian`, `isValidDate`, `weekday`, `today`, `dayFromDate`, `dateFromDay`, `isoFromDay`, `dayFromIso`, `addMonths` | value, functions | [calendar](dates/calendar.md) |
| `KpCalendar`, `KpCalendarId`, `KpDateParts` | interface, types | [calendar](dates/calendar.md) |
| `registerCalendar`, `getCalendar`, `getCalendars`, `isCalendarId` | functions | [get-calendar](dates/get-calendar.md) |
| `formatDay`, `formatDayForDisplay`, `parseDay`, `monthName`, `weekdayNames` | functions | [format](dates/format.md) |
| `readDate`, `formatDate`, `formatRelativeTime` | functions | [display](dates/display.md) |
| `KpDateInput`, `KpFormatDateOptions`, `KpRelativeTimeOptions` | types | [display](dates/display.md) |
| `uniqueId`, `ensureId`, `addIdReference` | functions | [ids](dom/ids.md) |
| `renderTemplate` | function | [template](dom/template.md) |
| `placeFloating`, `pointAnchor`, `showPopover`, `hidePopover`, `isPopoverOpen`, `KpPlaceOptions`, `KpPlacement`, `KpVirtualAnchor` | functions, types, interface | [floating](dom/floating.md) |
| `nextRovingIndex`, `KpRovingOptions` | function, interface | [roving](dom/roving.md) |
| `createTypeahead` | function | [typeahead](dom/typeahead.md) |
| `KpVirtualWindow`, `parseVirtual`, `shouldVirtualize`, `VIRTUAL_THRESHOLD`, `KpVirtualWindowOptions` | class, functions, constant, interface | [virtual-window](dom/virtual-window.md) |
| `observeProperty`, `setPropertySilently`, `ObservableProperty` | functions, type | [observe-property](dom/observe-property.md) |
| `onFormReset` | function | [form-reset](forms/form-reset.md) |
| `getFormValue`, `getControlValue`, `KpFormValueProvider` | functions, interface | [form-value](forms/form-value.md) |
| `registerIcons`, `getIcon`, `onIconsRegistered` | functions | [icons](icons/icons.md) |
| `KpIconDefinition`, `KpIconSet`, `KpRegisteredIcon` | interfaces, type | [icons](icons/icons.md) |
| `defineLookup`, `registerLookup`, `getLookup`, `onLookupRegistered` | functions | [lookup](lookups/lookup.md) |
| `KpLookupDefinition`, `KpLookupContext`, `KpAnyLookup` | interfaces | [lookup](lookups/lookup.md) |
| `buildLookupTree`, `isHierarchical`, `lookupTreeRows`, `lookupDescendants`, `lookupPath`, `lookupCheckState`, `lookupSetChecked`, `lookupTopmost` | functions | [lookup-tree](lookups/lookup-tree.md) |
| `KpLookupTree`, `KpLookupTreeNode`, `KpLookupTreeRow`, `KpLookupTreeRowsOptions`, `KpLookupTreeSource`, `KpLookupSelectable`, `KpLookupCheck` | types | [lookup-tree](lookups/lookup-tree.md) |
| `defineMask`, `registerMask`, `getMask`, `onMaskRegistered`, `parseMaskPattern`, `applyMask`, `typedCount` | functions | [mask](masks/mask.md) |
| `KpMaskDefinition`, `KpMaskResult`, `KpMaskSlot` | types | [mask](masks/mask.md) |
| `defineUploader`, `registerUploader`, `getUploader`, `onUploaderRegistered` | functions | [upload](uploads/upload.md) |
| `KpUploaderDefinition`, `KpUploadContext`, `KpUploadRemoveContext`, `KpUploadedFile` | interfaces | [upload](uploads/upload.md) |
| `en`, `defineLocale`, `registerLocale`, `getLocales`, `findLocale`, `getLocale`, `setLocale`, `onLocaleChange`, `formatText`, `digitsFor`, `LOCAL_DIGITS_ATTRIBUTE`, `applyLocaleToDocument` | value, functions, constant | [locale](locale/locale.md) |
| `KpLocale`, `KpLocaleDefinition`, `KpText` | types | [locale](locale/locale.md) |
| `defineTheme`, `registerTheme`, `getThemes`, `getTheme`, `setTheme`, `onThemeChange` | functions | [theme](themes/theme.md) |
| `KpTheme`, `KpThemeDefinition` | interfaces | [theme](themes/theme.md) |
| `KetPsiUI`, `KetPsiUIApi`, `KpPlugin` | instance, class, type | [ketpsi-ui](plugins/ketpsi-ui.md) |
| `toLatinDigits`, `toLocalDigits`, `digitCharacters`, `isDigitSystem`, `KpDigits` | functions, type | [digits](text/digits.md) |
| `normalizeSearch`, `matchesSearch` | functions | [normalize-search](text/normalize-search.md) |
| `defineTable`, `registerTable`, `getTable`, `onTableRegistered`, `columnId`, `columnValue` | functions | [table](tables/table.md) |
| `KpTableDefinition`, `KpAnyTable`, `KpColumn`, `KpColumnType`, `KpColumnTotal`, `KpColumnNumberFormat`, `KpFilter`, `KpFilterOperator`, `KpSort`, `KpTableQuery`, `KpTablePage`, `KpTableHandle`, `KpTableShortcuts` | interfaces, types | [table](tables/table.md) |
| `parseFilter`, `filterRows`, `sortRows`, `columnTotal`, `comparable`, `defaultFilterOperator`, `formatColumnNumber`, `KpQueryColumn`, `KpDisplayText` | functions, types | [query](tables/query.md) |
| `createXlsx`, `downloadBlob`, `columnName`, `KpSheet`, `KpSheetCell` | functions, types | [xlsx](tables/xlsx.md) |

## Decisions and why
- **One flat entry point (`exports["."]`).** Consumers import from `@ketpsi-net/ui-core` only; internal files can move freely.
- **Named exports, no default and no side effects.** Importing the package defines nothing; components are registered explicitly through a plugin.

## Related
[Package README](README.md) · [Architecture](../../../docs/architecture.md)
