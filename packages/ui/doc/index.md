# index.ts
[Source](../src/index.ts) · Package: @ketpsi-net/ui

## Purpose
The public API of `@ketpsi-net/ui`: the component classes, the list of all of them and the plugin that registers them. Importing the package does not register anything; the app calls `KetPsiUI.use(kpComponents)`.

## How it works
- `KpButton` ([button](button/button.md)), `KpField` ([field](field/field.md)), `KpForm` ([form](form/form.md)), `KpLookup` ([lookup](lookup/lookup.md)) and `KpNumber` ([number](number/number.md)) are re-exported, with the feedback components `KpAlert` ([alert](alert/alert.md)), `KpDialog` and `openDialog` ([dialog](dialog/dialog.md)), `KpLoading` and `withLoading` ([loading](loading/loading.md)), `KpSpinner` ([spinner](spinner/spinner.md)), `KpSkeleton` ([skeleton](skeleton/skeleton.md)), `KpSegmented` ([segmented](segmented/segmented.md)), `KpSplitButton` ([split-button](split-button/split-button.md)), `KpPassword` ([password](password/password.md)), `KpAutosize` ([autosize](autosize/autosize.md)), `KpPickList` ([pick-list](pick-list/pick-list.md)), `KpOrderList` ([order-list](order-list/order-list.md)), `KpTags` ([tags](tags/tags.md)), `KpAvatar` and `initialsOf` ([avatar](avatar/avatar.md)), `KpTriStateCheckbox` and `KpTriState` ([tristate](tristate/tristate.md)), `KpMask` ([mask](mask/mask.md)), `KpOtp` ([otp](otp/otp.md)), `KpOverlay` ([overlay](overlay/overlay.md)), `KpToastRegion` and `toast` ([toast](toast/toast.md)), `KpTooltip` ([tooltip](tooltip/tooltip.md)), and the `messageBox` service ([message-box](message-box/message-box.md)), `confirmPopup` ([confirm-popup](confirm-popup/confirm-popup.md)). Phase 4 adds `KpDate` ([date](date/date.md)), `KpDateRange`, `presetRange` and `DATE_RANGE_PRESETS` ([date-range](date/date-range.md)), `KpTabs` ([tabs](tabs/tabs.md)), `KpToolbar` ([toolbar](toolbar/toolbar.md)), `KpMenu` and `KpMenuSelectDetail` ([menu](menu/menu.md)), `KpMenubar` ([menubar](menubar/menubar.md)), and `KpBreadcrumb`, `KpPagination`, `KpStepper` and `pageList` ([navigation](navigation/navigation.md)). Phase 5 adds `KpDataTable`, `matchesShortcut` and the types `KpCellChange`, `KpRowStatus` and `KpTableChanges` ([data-table](data-table/data-table.md)), `KpList` ([list](list/list.md)), `listFormControl` ([list-form-control](list/list-form-control.md)) and `KpTree` ([tree](tree/tree.md)). Phase 8 adds `KpIcon` and `basicIcons` ([icon](icon/icon.md)) and `KpAutocomplete` ([autocomplete](autocomplete/autocomplete.md)). Phase 9 adds `KpBusy`, `markBusy` and `withBusy` ([busy](busy/busy.md)) and `KpSlider` ([slider](slider/slider.md)) and `KpRangeSlider` ([range-slider](range-slider/range-slider.md)). `KpTime` ([time](time/time.md)) is the time-only input. `KpFile`, `parseSize`, `formatFileSize` and `accepts` are in [file](file/file.md). Option and result types (`KpDialogOptions`, `KpDialogRef`, `KpToastOptions`, `KpToastDefaults`, `KpMessageBoxOptions`, `KpNumberOptions` and others) are exported too.
- `KpRating` ([rating](rating/rating.md)) is exported and listed in `components` too.
- `KpSplitter` and `KpSplitterResizeDetail` ([splitter](splitter/splitter.md)) are exported and listed in `components` too.
- `KpDesign` and `KpDesignSelectDetail` ([design](design/design.md)), `KpAppShell` with `KpAppNavDrawerDetail` and `KpAppNavCollapsedDetail` ([app-shell](app-shell/app-shell.md)), and `KpFilterBar` with `KpSavedFilter`, `KpFilterSource`, `KpFilterChangeDetail` and `KpFilterListDetail` ([filter-bar](filter-bar/filter-bar.md)) are exported and listed in `components` too.
- `components: readonly KpAnyBehaviorType[]` lists every component with behavior, 48 of them (alphabetically): `[KpAlert, KpAppShell, KpAutocomplete, KpAutosize, KpAvatar, KpBreadcrumb, KpBusy, KpButton, KpDataTable, KpDate, KpDateRange, KpDesign, KpDialog, KpField, KpFile, KpFilterBar, KpForm, KpIcon, KpList, KpLoading, KpLookup, KpMask, KpMenu, KpMenubar, KpNumber, KpOrderList, KpOtp, KpOverlay, KpPagination, KpPassword, KpPickList, KpRangeSlider, KpRating, KpSegmented, KpSkeleton, KpSlider, KpSpinner, KpSplitButton, KpSplitter, KpStepper, KpTabs, KpTags, KpTime, KpToastRegion, KpToolbar, KpTooltip, KpTree, KpTriStateCheckbox]`.
- The CSS-only components (`kp-checkbox`, `kp-switch`, `kp-radio`, `kp-radio-group`, `kp-checkbox-group`, [choice](choice/choice.md); `kp-progress`, [progress](progress/progress.md); `kp-badge`, [badge](badge/badge.md); `kp-timeline`, [timeline](timeline/timeline.md); `kp-divider`, [divider](divider/divider.md); `kp-empty`, [empty](empty/empty.md); `kp-card`, `kp-fieldset`, `kp-accordion`, [layout](layout/layout.md); `kp-grid`, [grid](grid/grid.md)) have no class and are not in the list; only their CSS is loaded.
- `kpComponents: KpPlugin` has the name `@ketpsi-net/ui`; its `install` calls `ui.define(...components)` ([ketpsi-ui](../../core/doc/plugins/ketpsi-ui.md)).
- The package also exports the stylesheet `@ketpsi-net/ui/styles.css` ([styles](styles.md)).

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { kpComponents } from '@ketpsi-net/ui';

KetPsiUI.use(kpComponents);
```

## Decisions and why
- **Registration is explicit through a plugin.** The package has no import side effects, so an app can define only the components it wants (`KetPsiUI.define(KpButton)`) and bundlers can tree-shake.
- **`components` is a list kept next to the plugin.** A new component is added in one place and `kpComponents` picks it up ([Architecture](../../../docs/architecture.md)).
- **The plugin has a name.** `use` installs a named plugin once, so calling it twice is safe.
- **Services also define their own behavior.** `openDialog`, `toast` and `withLoading` call `ensureDefined`, so they work without `kpComponents` ([ensure-defined](internal/ensure-defined.md)).

## Pitfalls
- A new component must be added to `components` and exported here, and its CSS to `styles.css`; forgetting either leaves it unregistered or unstyled.

## Related
[styles](styles.md) · [busy](busy/busy.md) · [slider](slider/slider.md) · [range-slider](range-slider/range-slider.md) · [time](time/time.md) · [file](file/file.md) · [grid](grid/grid.md) · [icon](icon/icon.md) · [autocomplete](autocomplete/autocomplete.md) · [data-table](data-table/data-table.md) · [skeleton](skeleton/skeleton.md) · [timeline](timeline/timeline.md) · [divider](divider/divider.md) · [empty](empty/empty.md) · [design](design/design.md) · [app-shell](app-shell/app-shell.md) · [filter-bar](filter-bar/filter-bar.md) · [avatar](avatar/avatar.md) · [tristate](tristate/tristate.md) · [overlay](overlay/overlay.md) · [list](list/list.md) · [list-form-control](list/list-form-control.md) · [tree](tree/tree.md) · [Package README](README.md)
