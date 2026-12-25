import type { KpDigits } from '../text/digits';

/** How a column's values are compared, filtered, shown and edited. */
export type KpColumnType = 'text' | 'number' | 'date' | 'boolean' | 'lookup';

/** How a column's filter text is matched against its values. */
export type KpFilterOperator =
  | 'contains'
  | 'startsWith'
  | 'endsWith'
  | 'equal'
  | 'notEqual'
  | 'greaterThan'
  | 'greaterThanOrEqual'
  | 'lessThan'
  | 'lessThanOrEqual';

/** A built-in total, or a function of the rows (all filtered rows, not one page). */
export type KpColumnTotal<T> = 'sum' | 'average' | 'count' | 'min' | 'max' | ((rows: readonly T[]) => unknown);

/** Number display for a `number` column. */
export interface KpColumnNumberFormat {
  /** Digits after the decimal mark. Default: as many as the value has. */
  readonly precision?: number;
  /** Group thousands. Default `true`. */
  readonly grouping?: boolean;
}

/** What a custom cell editor is given when the user starts editing a cell. */
export interface KpCellEditorContext<T> {
  /** The row being edited. */
  readonly row: T;
  readonly column: KpColumn<T>;
  /** The cell's current value (`null` when the editor starts empty). */
  readonly value: unknown;
  /** Aborts when editing ends (saved or canceled) or the table goes away. */
  readonly signal: AbortSignal;
}

/** The editor a `KpCellEditor` made for one editing session. */
export interface KpCellEditorInstance {
  /** What goes into the cell. The table gives it `kp-data-table-editor`; popups of its controls count as inside the cell. */
  readonly element: HTMLElement;
  /** The value to save, read when the user commits (Enter or Tab, or focus leaving the cell). */
  value(): unknown;
  /** Called after the editor is shown; focus the control the user types into. Default: the first focusable control. */
  focus?(): void;
  /** Called once `element` is in the document (kp controls attach only there), before `focus`. Write the initial value here. */
  attached?(): void;
}

/** A column's own cell editor, instead of the built-in one for its `type`. `controlEditor` in `@ketpsi/ui` builds one from markup. */
export interface KpCellEditor<T = unknown> {
  create(context: KpCellEditorContext<T>): KpCellEditorInstance;
}

/** What a column's `render` gets besides the value and the row. */
export interface KpCellRenderContext {
  /** Aborts when the cell is drawn again or leaves the table, so a framework can destroy what it rendered. */
  readonly signal: AbortSignal;
  /** The text the cell would show without `render`. */
  readonly text: string;
}

/**
 * One column of a table definition.
 *
 * The value comes from `field`, or from `value` for a computed column. `id` names the column in sort, filter, totals,
 * saved layouts and events; it defaults to `field`.
 */
export interface KpColumn<T> {
  readonly id?: string;
  readonly field?: keyof T & string;
  /** Computes the value instead of reading `field`. A computed column without `field` can't be edited. */
  value?(row: T): unknown;
  /** Header text. */
  readonly title: string;
  /** Default `text`. Dates are ISO `YYYY-MM-DD` strings (or `Date`s) shown in the locale's calendar. */
  readonly type?: KpColumnType;
  /** For a `lookup` column: the registered lookup whose `display` shows the value and whose items the editor offers. */
  readonly lookup?: string;
  /** For a `number` column. */
  readonly number?: KpColumnNumberFormat;
  /**
   * The digits of this column's cells and editor, over the table's: `latn` keeps 0-9 in every language, for IP
   * addresses, codes and keys. Any numbering system of the locale's `digits` works.
   */
  readonly digits?: KpDigits;
  /**
   * `ltr` for values that read left to right in every language, such as IP addresses, codes and URLs: the cells and
   * their editor get that direction. Default: the page's (dates are always `ltr`).
   */
  readonly dir?: 'ltr' | 'rtl';
  /** Text shown in the cell instead of the default for the type. */
  format?(value: unknown, row: T): string;
  /**
   * What the cell holds instead of plain text: an element (a button, a badge, a link, a fragment of several) or text.
   * Sorting, filtering, totals and the Excel export still use the column's value and `format`. A column with only
   * `render` (no `field`, `value` or `format`), such as row buttons, is left out of the export.
   */
  render?(value: unknown, row: T, context: KpCellRenderContext): Node | string | null | undefined;
  /** Width in CSS pixels. Without it, the browser sizes the column. */
  readonly width?: number;
  /**
   * Where the values sit. Default: on the left for numbers and dates in every language (they read left to right),
   * `center` for booleans, `start` otherwise. Titles follow the page (`start`), and booleans' stay centered; a set
   * `align` is used for the title too.
   */
  readonly align?: 'start' | 'center' | 'end';
  /** The user can sort by this column (click or Enter on its title). Default `false`. */
  readonly sortable?: boolean;
  /**
   * A filter box for this column: `true` with the type's operator (`contains` for text and lookups, `equal` for
   * others), or the operator to use. Default `false`: no filter box.
   */
  readonly filter?: KpFilterOperator | boolean;
  /**
   * Neighbouring rows that belong together show this column's value once, as one merged cell (the number of an order
   * over its lines). `true` merges equal, non-empty values; a function decides it: `(previous, row) => previous.orderId
   * === row.orderId`. Rows merge only on the shown page, in its current sort; not in tree tables or windowed pages.
   * Editing a merged cell changes every row in it. Default `false`.
   */
  readonly merge?: boolean | ((previous: T, row: T) => boolean);
  /** Starts hidden; the column chooser can show it. */
  readonly hidden?: boolean;
  /** Can't be hidden, moved or resized by the user (like a code column). */
  readonly locked?: boolean;
  /**
   * Stays in view at the start edge while the rows scroll sideways (like freeze panes). Frozen columns come first,
   * after the selection and row-number columns, which are always frozen. Give a frozen column a `width`.
   */
  readonly frozen?: boolean;
  /** Shown in the footer. `totalText` formats it: `{value}` is replaced by the formatted total. */
  readonly total?: KpColumnTotal<T>;
  readonly totalText?: string;
  /**
   * A tree table's parent rows show this total of the rows under them (their leaves, at any depth) instead of their
   * own value, like a chart of accounts whose group rows add up their accounts. Sorting and filtering still use the
   * row's own value.
   */
  readonly rollup?: KpColumnTotal<T>;
  /** Cells can be edited when the table is editable. Default `true` for columns with a `field`. */
  readonly editable?: boolean;
  /**
   * An editor of its own for the cell, so it can use any control (a masked input, a lookup with server search, a tags
   * input) instead of the one for `type`. Needs `field` and an editable table. Enter saves, Escape cancels, Tab saves.
   */
  readonly editor?: KpCellEditor<T>;
  /** Required in an editable table: an empty cell gets the localized "required" message. */
  readonly required?: boolean;
}

export interface KpSort {
  readonly column: string;
  readonly direction: 'ascending' | 'descending';
}

export interface KpFilter {
  readonly column: string;
  readonly operator: KpFilterOperator;
  /** The filter as typed by the user (Persian digits already made Latin). */
  readonly text: string;
  /** The text read for the column type: a number, a day number (see `@ketpsi/ui-core` dates), a boolean, or the text. */
  readonly value: unknown;
}

/** What a server-side table is asked for. */
export interface KpTableQuery<P = unknown> {
  /** From 1. */
  readonly page: number;
  /** `0` means all rows. */
  readonly pageSize: number;
  readonly sort: readonly KpSort[];
  readonly filters: readonly KpFilter[];
  /** The element's `params` (for example the parent row of a detail table). */
  readonly params: P;
  /** Aborted when a newer query starts or the table goes away. */
  readonly signal: AbortSignal;
}

/** A server's answer to a query. */
export interface KpTablePage<T> {
  readonly rows: readonly T[];
  /** All rows that match the filters, for the pager. */
  readonly total: number;
  /** Column totals over all matching rows, by column id. Without them the footer totals the rows of this page. */
  readonly totals?: Readonly<Record<string, unknown>>;
}

/** What a shortcut or code can do with a table. `KpDataTable` in `@ketpsi/ui` implements it. */
export interface KpTableHandle<T = unknown> {
  readonly element: HTMLTableElement;
  /** The rows after filtering and sorting (all pages). */
  readonly rows: readonly T[];
  readonly selectedRows: readonly T[];
  /** The row with keyboard focus, if any. */
  readonly currentRow: T | undefined;
  /** Adds a row (from `newRow`) and starts editing it. Editable tables only. */
  addRow(row?: T): T | undefined;
  /** Removes rows (default: the selected ones). Resolves `false` when the user declined. */
  removeRows(rows?: readonly T[]): Promise<boolean>;
  /** Loads the data again. */
  reload(): Promise<void>;
  /**
   * Downloads the visible columns as an Excel file: all filtered rows for loaded data, the current page with `query`
   * (fetch everything yourself and use `createXlsx` for a full server export).
   */
  exportExcel(fileName?: string): void;
  /** Opens the column chooser. */
  chooseColumns(): void;
}

/** A keyboard shortcut of a table: a key description such as `Insert`, `Delete`, `Ctrl+E` or `Alt+Shift+N`. */
export type KpTableShortcuts<T> = Readonly<Record<string, (table: KpTableHandle<T>) => void>>;

/**
 * Everything about a table of one entity: its columns and where its rows come from. One definition replaces the
 * grid config, column, toolbar, shortcut and data-manager helpers of a screen.
 *
 * Rows come from one of:
 * - `load`: all rows at once; the table filters, sorts, totals and pages them;
 * - `query`: one page at a time from a server, which filters, sorts and totals;
 * - neither: the app assigns `rows` on the table.
 *
 * Methods use method syntax so definitions of different row types share one registry.
 */
/** What a table's `detail` gives for a row: an element, text, or nothing. */
export type KpTableDetailContent = Node | string | null | undefined;

export interface KpTableDetailContext {
  /** Aborts when the detail closes, the row's data changes or the table goes away. */
  readonly signal: AbortSignal;
}

export interface KpTableDefinition<T = unknown, P = unknown> {
  readonly columns: readonly KpColumn<T>[];
  /** Identifies a row across reloads, for keeping the selection. Default: the row object itself. */
  key?(row: T): unknown;
  load?(params: P, context: { readonly signal: AbortSignal }): Promise<readonly T[]> | readonly T[];
  query?(query: KpTableQuery<P>): Promise<KpTablePage<T>> | KpTablePage<T>;
  /** Show a row-number column first. Default `true`. */
  readonly rowNumber?: boolean;
  /** Default `single`. `multiple` adds a checkbox column. */
  readonly selection?: 'none' | 'single' | 'multiple';
  /** Rows per page; `0` shows all rows. Default 20. */
  readonly pageSize?: number;
  /** The choices of the page-size box. Default `[10, 20, 50, 100]`. Include `0` for "all". */
  readonly pageSizes?: readonly number[];
  /**
   * Render only the rows on screen. Default (`undefined`): on when a page has more than `virtualThreshold` rows, which
   * happens with `pageSize: 0` or a large page. `true` forces it on, `false` off. It is off while any row detail is open.
   */
  readonly virtual?: boolean;
  /** Rows above which windowing turns on by itself. Default 200. */
  readonly virtualThreshold?: number;
  /** `false` hides the filter row. It is shown only when a column has a `filter`. Default `true`. */
  readonly filters?: boolean;
  /**
   * Adds a drag-handle column: the user moves rows by dragging the handle, or with Alt+Shift+Up / Down (Home / End for
   * the first and last) on any cell. Client tables only, and only while no sort is active (a server-paged or sorted
   * table shows disabled handles). Not for tree tables. Default `false`.
   */
  readonly reorder?: boolean;
  /** Cells can be edited, rows added and removed. Default `false`. */
  readonly editable?: boolean;
  /** A new row for `addRow()`. Default: an object with every column field set to `null`. */
  newRow?(): T;
  /** Ask before removing rows that came from the server or were changed. Default `true`. */
  readonly confirmRemove?: boolean;
  readonly shortcuts?: KpTableShortcuts<T>;
  /** The id of a `kp-menu` used as the rows' context menu. */
  readonly contextMenu?: string;
  /** Keep the user's column order, widths and visibility in `localStorage` under this key. */
  readonly persist?: string;
  /** The sheet name and default file name of the Excel export. */
  readonly exportName?: string;
  /**
   * The content of a row's detail: adds an expand button to each row, which opens this content in a row under it.
   * Called when the row opens (again after its data changed); a promise shows a loading text until it settles.
   */
  detail?(row: T, context: KpTableDetailContext): KpTableDetailContent | Promise<KpTableDetailContent>;
  /** Which rows have a detail. Default: every row, when `detail` is set. */
  hasDetail?(row: T): boolean;
  /** `single` closes the open detail when another opens. Default `multiple`. */
  readonly detailMode?: 'single' | 'multiple';
  /**
   * Makes a tree table: the key of a row's parent row (what `key` returns for it), or `null` / `undefined` for a top
   * row. Rows come flat, the usual shape of an API. Needs `key`. A row whose parent is missing is a top row.
   */
  parent?(row: T): unknown;
  /** Makes a tree table from nested data: a row's child rows. `load` (or `rows`) then gives the top rows. */
  children?(row: T): readonly T[] | null | undefined;
  /** A tree table starts with every parent row open. Default `false`: only the top rows show. */
  readonly expandAll?: boolean;
  /** The id of the column that shows a tree row's indent and open/close button. Default: the first data column shown. */
  readonly treeColumn?: string;
}

/** Identity helper that infers the row and params types of a table definition. */
export function defineTable<T, P = void>(definition: KpTableDefinition<T, P>): KpTableDefinition<T, P> {
  return definition;
}

/**
 * A table definition of any row and params type, as stored in the registry. Rows are both read and written by a
 * definition (`load` returns them, `key` takes them), so no single row type fits every definition except `any`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type KpAnyTable = KpTableDefinition<any, any>;

const tables = new Map<string, KpAnyTable>();
const registrations = new EventTarget();

/**
 * Registers a table definition under a name used by `<table kp-data-table="name">`. Registering a name again
 * replaces it, and tables already showing that name switch to the new definition (page, sort, filters and selection
 * start over and the data loads again) unless a definition was assigned to the element itself.
 */
export function registerTable(name: string, definition: KpAnyTable): void {
  tables.set(name, definition);
  registrations.dispatchEvent(new CustomEvent<string>('register', { detail: name }));
}

export function getTable(name: string): KpAnyTable | undefined {
  return tables.get(name);
}

/** Calls `listener` when a table is registered under `name`, until `signal` aborts. */
export function onTableRegistered(name: string, listener: () => void, signal: AbortSignal): void {
  registrations.addEventListener(
    'register',
    event => {
      if ((event as CustomEvent<string>).detail === name) listener();
    },
    { signal },
  );
}

/** The id of a column: `id`, else `field`, else its position. */
export function columnId<T>(column: KpColumn<T>, index: number): string {
  return column.id ?? column.field ?? `column-${index}`;
}

/** The raw value of a column in a row. */
export function columnValue<T>(column: KpColumn<T>, row: T): unknown {
  if (column.value) return column.value(row);
  return column.field ? (row as Record<string, unknown>)[column.field] : undefined;
}
