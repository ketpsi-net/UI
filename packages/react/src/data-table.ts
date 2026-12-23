import { createElement, type ComponentPropsWithRef, type ReactElement } from 'react';

/** Props of `DataTable`: the table's name and any `<table>` props (`aria-label`, `ref`, ...). */
export type DataTableProps = Omit<ComponentPropsWithRef<'table'>, 'children'> & {
  /** The registered table definition: `KetPsiUI.table(name, ...)`. */
  readonly table: string;
  /** Props of the wrapper `<div>` (a class for layout, a style). */
  readonly wrapper?: ComponentPropsWithRef<'div'>;
};

/**
 * `<table kp-data-table={table}>` inside a `<div>` that React owns. The data table moves its `<table>` into a frame it
 * builds (header panel, scroll area, footer); a bare `<table>` would make React fail to remove it on unmount
 * ("Failed to execute 'removeChild'") and leave the frame on the page. React removes the wrapper instead.
 *
 * ```ts
 * <DataTable table="cash" aria-label="Cash boxes" ref={tableRef} />
 * ```
 *
 * The `ref` is the `<table>`: `getBehavior(tableRef.current, KpDataTable)` gives the component.
 */
export function DataTable({ table, wrapper, ...props }: DataTableProps): ReactElement {
  return createElement('div', { 'data-kp-react-table': '', ...wrapper }, createElement('table', { ...props, 'kp-data-table': table }));
}
