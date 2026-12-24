import { type ComponentPublicInstance, defineComponent, h, type HTMLAttributes, type PropType, ref, type TableHTMLAttributes, type VNodeProps } from 'vue';
import './attributes';

/** What `<DataTable>` accepts: its own props, and any attribute or listener of the `<table>`. */
export interface DataTableProps extends TableHTMLAttributes {
  /** The registered table definition: `KetPsiUI.table(name, ...)`. */
  table: string;
  /** `column-fit="none"`: columns keep their widths. Written with the hyphen in a template; `h()` needs `'column-fit'`. */
  columnFit?: string | undefined;
  /** A `kp-*` attribute for the table (`kp-busy`), by the name strict templates check. */
  [attribute: `kp${Uppercase<string>}${string}`]: unknown;
  /** Attributes of the wrapper `<div>`. */
  wrapper?: HTMLAttributes & Record<string, unknown>;
}

/** What a template ref on `<DataTable>` gives. */
export interface DataTableExposed {
  /** The `<table>` element; `null` before it is mounted. */
  readonly table: HTMLTableElement | null;
}

/** Typed by hand: `defineComponent` can't type attributes passed on to an element, nor an exposed name that is also a prop. */
type DataTableComponent = new () => ComponentPublicInstance & DataTableExposed & { $props: DataTableProps & VNodeProps };

/**
 * `<table kp-data-table="name">` inside a `<div>` that Vue owns. The data table moves its `<table>` into a frame it
 * builds (header panel, scroll area, footer). With a bare `<table>`, Vue fails to insert a sibling before it ("The
 * child can not be found in the parent"), because the table is no longer where Vue put it.
 *
 * ```vue
 * <DataTable table="cash" aria-label="Cash boxes" ref="grid" />
 * ```
 *
 * Attributes go to the `<table>`; `wrapper` holds the wrapper's (a class for layout). The component's `table` exposes
 * the `<table>` element: `getBehavior(grid.value.table, KpDataTable)` gives the data table.
 */
export const DataTable = defineComponent({
  name: 'DataTable',
  inheritAttrs: false,
  props: {
    /** The registered table definition: `KetPsiUI.table(name, ...)`. */
    table: { type: String, required: true },
    /** Attributes of the wrapper `<div>`. */
    wrapper: { type: Object as PropType<HTMLAttributes & Record<string, unknown>>, default: undefined },
  },
  setup(props, { attrs, expose }) {
    const table = ref<HTMLTableElement | null>(null);
    expose({ table });
    return () => h('div', { 'data-kp-vue-table': '', ...props.wrapper }, [h('table', { ...attrs, 'kp-data-table': props.table, ref: table })]);
  },
}) as unknown as DataTableComponent;
