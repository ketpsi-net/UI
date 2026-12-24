// Vue support for KetPsi.UI. The components themselves need nothing: they are kp-* attributes on native elements, and
// their events work with @kp-page-change and the like.
export { readKpValue, writeKpValue } from '@ketpsi/ui';
export type { KpAttributeValue, KpEventListener, KpTemplateAttributes } from './attributes';
export { DataTable, type DataTableExposed, type DataTableProps } from './data-table';
export { openModal, useDialogRef, useModal, type KpModalOptions } from './modal';
export { useKpValue, type KpValueRef } from './value';
