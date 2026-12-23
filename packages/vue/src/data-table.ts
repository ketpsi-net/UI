import { defineComponent, h, ref, type HTMLAttributes, type PropType } from 'vue';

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
});
