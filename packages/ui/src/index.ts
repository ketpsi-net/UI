import type { KpAnyBehaviorType, KpPlugin } from '@ketpsi/ui-core';
import { KpAlert } from './alert/alert';
import { KpAutocomplete } from './autocomplete/autocomplete';
import { KpAvatar } from './avatar/avatar';
import { KpBusy } from './busy/busy';
import { KpButton } from './button/button';
import { KpDataTable } from './data-table/data-table';
import { KpDate } from './date/date';
import { KpDateRange } from './date/date-range';
import { KpFile } from './file/file';
import { KpDialog } from './dialog/dialog';
import { KpField } from './field/field';
import { KpForm } from './form/form';
import { KpIcon } from './icon/icon';
import { KpLoading } from './loading/loading';
import { KpList } from './list/list';
import { KpLookup } from './lookup/lookup';
import { KpMenu } from './menu/menu';
import { KpMenubar } from './menubar/menubar';
import { KpBreadcrumb, KpPagination, KpStepper } from './navigation/navigation';
import { KpNumber } from './number/number';
import { KpOverlay } from './overlay/overlay';
import { KpMask } from './mask/mask';
import { KpOtp } from './otp/otp';
import { KpSkeleton } from './skeleton/skeleton';
import { KpRating } from './rating/rating';
import { KpSegmented } from './segmented/segmented';
import { KpSplitButton } from './split-button/split-button';
import { KpPassword } from './password/password';
import { KpAutosize } from './autosize/autosize';
import { KpPickList } from './pick-list/pick-list';
import { KpOrderList } from './order-list/order-list';
import { KpTags } from './tags/tags';
import { KpTriStateCheckbox } from './tristate/tristate';
import { KpSpinner } from './spinner/spinner';
import { KpSlider } from './slider/slider';
import { KpRangeSlider } from './range-slider/range-slider';
import { KpTime } from './time/time';
import { KpSplitter } from './splitter/splitter';
import { KpDesign } from './design/design';
import { KpAppShell } from './app-shell/app-shell';
import { KpFilterBar } from './filter-bar/filter-bar';
import { KpTabs } from './tabs/tabs';
import { KpToastRegion } from './toast/toast';
import { KpToolbar } from './toolbar/toolbar';
import { KpTooltip } from './tooltip/tooltip';
import { KpTree } from './tree/tree';

export { KpAlert } from './alert/alert';
export { KpAutocomplete } from './autocomplete/autocomplete';
export { KpBusy, markBusy, withBusy, type KpBusyOptions } from './busy/busy';
export { KpButton } from './button/button';
export { KpDataTable, matchesShortcut, type KpCellChange, type KpRowReorderDetail, type KpRowStatus, type KpTableChanges } from './data-table/data-table';
export { controlEditor, type KpControlEditorOptions } from './data-table/control-editor';
export { KpDate } from './date/date';
export type { KpDateRangeLink } from './date/date';
export { DATE_RANGE_PRESETS, KpDateRange, presetRange, type KpDateRangePreset, type KpDayRange } from './date/date-range';
export { accepts, formatFileSize, KpFile, parseSize } from './file/file';
export { KpDialog, openDialog, type KpColor, type KpDialogButton, type KpDialogOptions, type KpDialogRef } from './dialog/dialog';
export { KpField } from './field/field';
export { KpForm } from './form/form';
export { hasLateKpItems, readKpValue, sameKpValue, writeKpValue } from './form/control-value';
export { basicIcons } from './icon/basic-icons';
export { KpIcon } from './icon/icon';
export { KpLoading, withLoading } from './loading/loading';
export { KpList } from './list/list';
export { listFormControl } from './list/list-form-control';
export { KpLookup } from './lookup/lookup';
export { KpMenu, type KpMenuSelectDetail } from './menu/menu';
export { KpMenubar } from './menubar/menubar';
export { KpBreadcrumb, KpPagination, KpStepper, pageList } from './navigation/navigation';
export {
  messageBox,
  type KpMessageBoxButtons,
  type KpMessageBoxOptions,
  type KpMessageBoxResult,
  type KpMessageOptions,
  type KpMessageType,
} from './message-box/message-box';
export { confirmPopup, type KpConfirmPopupOptions } from './confirm-popup/confirm-popup';
export { KpNumber, type KpNumberOptions } from './number/number';
export { KpSkeleton } from './skeleton/skeleton';
export { KpRating } from './rating/rating';
export { KpSegmented, type KpSegmentedValue } from './segmented/segmented';
export { KpSplitButton } from './split-button/split-button';
export { KpPassword } from './password/password';
export { KpAutosize } from './autosize/autosize';
export { KpPickList } from './pick-list/pick-list';
export { KpOrderList, type KpReorderDetail } from './order-list/order-list';
export { KpTags, type KpTagAddDetail } from './tags/tags';
export { KpAvatar, initialsOf } from './avatar/avatar';
export { KpOverlay } from './overlay/overlay';
export { KpMask } from './mask/mask';
export { KpOtp, type KpOtpCompleteDetail, type KpOtpKind } from './otp/otp';
export { KpTriStateCheckbox, type KpTriState } from './tristate/tristate';
export { KpSpinner } from './spinner/spinner';
export { KpSlider } from './slider/slider';
export { KpRangeSlider } from './range-slider/range-slider';
export { KpTime } from './time/time';
export { KpSplitter, type KpSplitterResizeDetail } from './splitter/splitter';
export { KpDesign, type KpDesignSelectDetail } from './design/design';
export { KpAppShell, type KpAppNavDrawerDetail, type KpAppNavCollapsedDetail } from './app-shell/app-shell';
export { KpFilterBar, type KpSavedFilter, type KpFilterSource, type KpFilterChangeDetail, type KpFilterListDetail } from './filter-bar/filter-bar';
export { KpTabs } from './tabs/tabs';
export { KpToastRegion, toast, type KpToastOptions, type KpToastDefaults, type KpToastRef, type KpToastType } from './toast/toast';
export { KpToolbar } from './toolbar/toolbar';
export { KpTooltip } from './tooltip/tooltip';
export { KpTree } from './tree/tree';

/**
 * Every component with behavior in this package. CSS-only components (`kp-checkbox`, `kp-switch`, `kp-radio`,
 * `kp-radio-group`, `kp-checkbox-group`, `kp-progress`, `kp-badge`, `kp-timeline`, `kp-divider`, `kp-empty`, `kp-card`, `kp-fieldset`, `kp-accordion`)
 * need no registration.
 */
export const components: readonly KpAnyBehaviorType[] = [
  KpAlert,
  KpAutocomplete,
  KpAvatar,
  KpBreadcrumb,
  KpBusy,
  KpButton,
  KpDataTable,
  KpDate,
  KpDateRange,
  KpDialog,
  KpField,
  KpFile,
  KpForm,
  KpIcon,
  KpLoading,
  KpList,
  KpLookup,
  KpMenu,
  KpMenubar,
  KpNumber,
  KpOverlay,
  KpMask,
  KpOtp,
  KpPagination,
  KpSkeleton,
  KpRating,
  KpSegmented,
  KpSplitButton,
  KpPassword,
  KpAutosize,
  KpPickList,
  KpOrderList,
  KpTags,
  KpTriStateCheckbox,
  KpSpinner,
  KpStepper,
  KpSlider,
  KpRangeSlider,
  KpTime,
  KpSplitter,
  KpDesign,
  KpAppShell,
  KpFilterBar,
  KpTabs,
  KpToastRegion,
  KpToolbar,
  KpTooltip,
  KpTree,
];

/** Plugin that defines every component: `KetPsiUI.use(kpComponents)`. */
export const kpComponents: KpPlugin = {
  name: '@ketpsi/ui',
  install: ui => {
    ui.define(...components);
  },
};
