import {
  columnTotal,
  columnValue,
  createXlsx,
  filterOperatorOf,
  digitsFor,
  downloadBlob,
  ensureId,
  filterRows,
  formatColumnNumber,
  formatText,
  getLocale,
  getLookup,
  getTable,
  isDigitSystem,
  type KpAnyTable,
  KpBehavior,
  type KpColumn,
  type KpDigits,
  type KpFilter,
  type KpSheetMerge,
  type KpSort,
  type KpTableDetailContent,
  type KpTableHandle,
  type KpTablePage,
  onLocaleChange,
  onLookupRegistered,
  onTableRegistered,
  KpVirtualWindow,
  parseFilter,
  shouldVirtualize,
  sortRows,
  toLocalDigits,
} from '@ketpsi/ui-core';
import { ensureDefined } from '../internal/ensure-defined';
import { KpDate } from '../date/date';
import { KpLookup } from '../lookup/lookup';
import { messageBox } from '../message-box/message-box';
import { KpNumber } from '../number/number';
import { KpPagination } from '../navigation/navigation';
import { cellText, createEditor, fillEditor, readEditor, renderCell, sheetValue, type LookupTexts } from './cells';
import { ColumnChooser } from './column-chooser';
import { DataTableHeader } from './header';
import { ColumnLayout, MIN_COLUMN_WIDTH, type LayoutColumn } from './layout';
import { isTreeTable, TableTree, type TreeView } from './tree';

/** A column of the rendered grid: the selection checkbox, the row number, or a data column. */
type Focus = { readonly section: 'head' | 'body'; readonly row: number; readonly column: number; readonly detail?: boolean };

type GridColumn<T> = { readonly kind: 'handle' } | { readonly kind: 'expand' } | { readonly kind: 'select' } | { readonly kind: 'number' } | ({ readonly kind: 'data' } & LayoutColumn<T>);

/** The widths of the table's own columns, as in data-table.css. */
const FIXED_WIDTH = { handle: 36, expand: 40, select: 44, number: 56 } as const;

export type KpRowStatus = 'unchanged' | 'new' | 'changed';

export interface KpCellChange<T> {
  readonly row: T;
  readonly column: string;
  readonly value: unknown;
  readonly oldValue: unknown;
}

/** What an editable table's user did since it loaded (or since `acceptChanges()`). */
export interface KpTableChanges<T> {
  readonly added: readonly T[];
  readonly changed: readonly T[];
  readonly removed: readonly T[];
  /** The user moved rows: the order of the rows differs from the loaded order (new rows count in the order they were added). */
  readonly moved: boolean;
  /** All rows in the table's order (removed rows left out), for saving a reordered list. */
  readonly order: readonly T[];
}

/** `detail` of `kp-row-reorder`: the row and its old and new index among the table's `rows`. */
export interface KpRowReorderDetail<T> {
  readonly row: T;
  readonly from: number;
  readonly to: number;
}

interface Editing<T> {
  readonly row: T;
  readonly id: string;
  readonly cell: HTMLTableCellElement;
  /** The built-in editor's input, or the element of the column's custom editor. */
  readonly editor: HTMLElement;
  readonly read: () => unknown;
  /** From the column's own `editor`: it owns its value, so it is saved even when no input or change event came. */
  readonly custom: boolean;
  /** The user typed or picked something; an untouched editor saves nothing (its value may still be loading). */
  dirty: boolean;
  readonly stop: AbortController;
}

const SERVER_FILTER_DELAY = 300;

/**
 * `<table kp-data-table="name">`: a data grid built from a table definition registered with
 * `KetPsiUI.table(name, defineTable({...}))` (or assigned to `definition`). The behavior owns the table's content:
 * it renders the header with sorting and a filter row, the rows, the totals, and a footer with the page size and
 * pager. It follows the ARIA grid pattern: one Tab stop, arrow keys between cells (RTL-aware).
 *
 * - Sort: click a header or press Enter on it; Shift adds a second sort. Filter: type in the filter row.
 * - Columns: drag a header to move it, drag its edge to resize it; Ctrl+Shift+Arrow moves and Alt+Shift+Arrow
 *   resizes from the keyboard. `chooseColumns()` shows or hides columns. Layout is saved with `persist`.
 * - Rows: click or Space selects; Enter fires `kp-row-activate` (on an editable cell it starts editing instead), and so
 *   does double click when the table isn't editable; PageUp/PageDown change page.
 * - Editable tables: Enter, F2 or typing edits a cell; Enter saves and moves to the next cell (adding a row after the
 *   last one); Escape cancels. Insert adds a row, Ctrl+Delete removes the current one. `changes` lists what changed.
 * - Reorder (`reorder: true`): drag a row's handle, or press Alt+Shift+Up / Down (Home / End) on any cell. The new order
 *   is the table's order (`rows`, `changes.order`); `kp-row-reorder` fires first and can be canceled.
 * - Events: `kp-selection-change`, `kp-row-activate`, `kp-cell-change`, `kp-rows-change`, `kp-row-reorder`, `kp-table-load`.
 * - Buttons anywhere can drive it: `kp-table-command="export|columns|add|remove|reload"` with `kp-for="<table id>"`;
 *   a button with `kp-for` and `needs-selection` is enabled only while rows are selected.
 */
/** Definitions given to `KpDataTable.create`, applied when the table connects. */
const created = new WeakMap<HTMLTableElement, KpAnyTable>();

export class KpDataTable<T = unknown> extends KpBehavior<HTMLTableElement> implements KpTableHandle<T> {
  static readonly attribute = 'kp-data-table';
  static readonly observedAttributes = ['column-fit'];
  static readonly hosts = ['table'];

  /**
   * A `<table kp-data-table>` that shows `definition` once it is in the page, such as the content of a row's
   * `detail`: `detail: row => KpDataTable.create(defineTable({ columns, load: () => row.items }))`.
   */
  static create(definition: KpAnyTable): HTMLTableElement {
    const table = document.createElement('table');
    table.setAttribute(KpDataTable.attribute, '');
    created.set(table, definition);
    return table;
  }

  #definition: KpAnyTable | undefined;
  #assigned: KpAnyTable | undefined;
  #layout: ColumnLayout<T> = new ColumnLayout<T>([]);
  #chooser: ColumnChooser<T> | undefined;
  #header: DataTableHeader | undefined;
  #parts: Parts | undefined;
  #ownsFrame = false;

  #source: T[] = [];
  #serverRows: T[] = [];
  #view: T[] = [];
  /** A tree table (`parent` or `children`): its tree, and what it shows now. */
  #tree: TableTree<T> | undefined;
  #treeView: TreeView<T> | undefined;
  #total = 0;
  #serverTotals: Readonly<Record<string, unknown>> | undefined;
  #loading: AbortController | undefined;
  #params: unknown;

  #sort: KpSort[] = [];
  #filterTexts = new Map<string, string>();
  #page = 1;
  #pageSize = 20;

  /** Set while the body renders only the rows on screen; `#shown` are the rows it draws from. */
  #window: KpVirtualWindow | undefined;
  #shown: readonly T[] = [];
  #bodyState: { columns: GridColumn<T>[]; offset: number; headerRows: number } = { columns: [], offset: 0, headerRows: 1 };
  readonly #rowIndexOf = new WeakMap<HTMLTableRowElement, number>();

  #selected = new Set<unknown>();
  #anchor: number | undefined;
  #status = new WeakMap<object, KpRowStatus>();
  /** New rows the user changed; untouched new rows are dropped when focus leaves and removed without asking. */
  #touched = new WeakSet<object>();
  #removed: T[] = [];
  /** The loaded row order, and the rows the user added in the order they were added: `changes.moved` compares with them. */
  #baseline: T[] = [];
  #addedOrder: T[] = [];
  /** The row the user is dragging by its handle. */
  #dragging: { readonly row: T; readonly tr: HTMLTableRowElement } | undefined;
  readonly #rowOf = new WeakMap<HTMLTableRowElement, T>();
  /** Cells drawn by a column's `render`, with what aborts their `signal`. */
  readonly #customCells = new Map<HTMLElement, AbortController>();
  #sweeping = false;
  #lookupTexts = new Map<string, Map<string, string>>();

  /** The keys of the rows whose detail is open, also on other pages. */
  #expanded = new Set<unknown>();
  /** The content of open details, kept across renders while the row's data stays the same. */
  readonly #details = new Map<unknown, { readonly row: T; readonly content: HTMLElement; readonly controller: AbortController }>();

  /** The current cell; `detail` is the detail row under body row `row`. */
  #focus: Focus = { section: 'body', row: 0, column: 0 };
  #editing: Editing<T> | undefined;
  #filterTimer: ReturnType<typeof setTimeout> | undefined;

  /** The definition in use: the assigned one, else the one registered under the attribute's name. */
  get definition(): KpAnyTable | undefined {
    return this.#definition;
  }

  set definition(definition: KpAnyTable | undefined) {
    this.#assigned = definition;
    this.#apply(definition ?? getTable(this.host.getAttribute(KpDataTable.attribute) ?? ''));
  }

  /** Passed to the definition's `load` or `query`. Setting it loads again. */
  get params(): unknown {
    return this.#params;
  }

  set params(params: unknown) {
    this.#params = params;
    void this.reload();
  }

  get element(): HTMLTableElement {
    return this.host;
  }

  /** The rows after filtering and sorting, all pages (for a server table: this page). New rows come last. */
  get rows(): readonly T[] {
    if (this.#treeView) return this.#treeView.rows;
    return this.#isServer ? this.#serverRows : this.#view;
  }

  /** The rows on the current page. */
  get pageRows(): readonly T[] {
    // A tree table draws the visible rows: children only under open parents.
    const rows = this.#treeView ? this.#treeView.visible : this.#isServer ? this.#serverRows : this.#view;
    if (this.#isServer || this.#pageSize === 0) return rows;
    const start = (this.#page - 1) * this.#pageSize;
    return rows.slice(start, start + this.#pageSize);
  }

  get selectedRows(): readonly T[] {
    const pool = this.#isServer ? this.#serverRows : this.#source;
    return pool.filter(row => this.#selected.has(this.#key(row)));
  }

  get currentRow(): T | undefined {
    return this.#focus.section === 'body' ? this.pageRows[this.#focus.row] : undefined;
  }

  get page(): number {
    return this.#page;
  }

  get pageSize(): number {
    return this.#pageSize;
  }

  get sort(): readonly KpSort[] {
    return this.#sort;
  }

  /** The filters in effect (empty or unreadable filter texts are left out). */
  get filters(): KpFilter[] {
    const filters: KpFilter[] = [];
    for (const [id, text] of this.#filterTexts) {
      const column = this.#layout.find(id);
      const filter = column ? parseFilter(id, column as KpColumn<unknown>, text) : null;
      if (filter) filters.push(filter);
    }
    return filters;
  }

  /** Rows added, changed and removed since loading or `acceptChanges()`. */
  get changes(): KpTableChanges<T> {
    const pool = this.#isServer ? this.#serverRows : this.#source;
    return {
      added: pool.filter(row => this.statusOf(row) === 'new'),
      changed: pool.filter(row => this.statusOf(row) === 'changed'),
      removed: [...this.#removed],
      moved: this.#isMoved(pool),
      order: [...pool],
    };
  }

  #isMoved(pool: readonly T[]): boolean {
    if (this.#isServer) return false;
    const inPool = new Set(pool);
    const expected = [...this.#baseline, ...this.#addedOrder].filter(row => inPool.has(row));
    const known = new Set(expected);
    const current = pool.filter(row => known.has(row));
    return current.some((row, index) => row !== expected[index]);
  }

  /** Whether the user can move rows now: `reorder` is on, the table is not a tree or server table, and no sort is active. */
  get canReorder(): boolean {
    return this.#hasHandle && !this.#isServer && this.#sort.length === 0;
  }

  get #hasHandle(): boolean {
    return Boolean(this.#definition?.reorder) && !this.#tree;
  }

  statusOf(row: T): KpRowStatus {
    return this.#status.get(row as object) ?? 'unchanged';
  }

  /** Marks every row unchanged and forgets removed rows, e.g. after saving. */
  acceptChanges(): void {
    this.#status = new WeakMap();
    this.#removed = [];
    this.#baseline = [...(this.#isServer ? this.#serverRows : this.#source)];
    this.#addedOrder = [];
    this.#renderBody();
  }

  /** Shows these rows (a table without `load` or `query`). Keeps the page when it still exists. */
  setRows(rows: readonly T[]): void {
    this.#source = [...rows];
    this.#baseline = [...rows];
    this.#addedOrder = [];
    this.#removed = [];
    this.#status = new WeakMap();
    this.#refresh();
  }

  /** Loads the rows again through the definition's `load` or `query`. */
  async reload(): Promise<void> {
    const definition = this.#definition;
    if (!definition || !this.#parts) return;
    if (definition.query) return this.#query();
    if (!definition.load) {
      this.#refresh();
      return;
    }
    this.#loading?.abort();
    const loading = (this.#loading = new AbortController());
    this.#setBusy(true);
    try {
      const rows = await definition.load(this.#params as never, { signal: loading.signal });
      if (loading.signal.aborted) return;
      this.#source = [...(rows as T[])];
      this.#baseline = [...this.#source];
      this.#addedOrder = [];
      this.#removed = [];
      this.#status = new WeakMap();
      this.#refresh();
      this.host.dispatchEvent(new CustomEvent('kp-table-load', { bubbles: true, detail: { rows: this.#source } }));
    } catch (error) {
      if (!loading.signal.aborted) this.#showMessage(getLocale().text.loadFailed, error);
    } finally {
      if (this.#loading === loading) this.#setBusy(false);
    }
  }

  sortBy(column: string, direction: 'ascending' | 'descending' | null, add = false): void {
    const others = add ? this.#sort.filter(sort => sort.column !== column) : [];
    this.#sort = direction ? [...others, { column, direction }] : others;
    this.#page = 1;
    this.#changedQuery();
  }

  setFilter(column: string, text: string): void {
    if (text.trim()) this.#filterTexts.set(column, text);
    else this.#filterTexts.delete(column);
    const input = this.#parts?.filterRow.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-column="${CSS.escape(column)}"]`);
    if (input && input.value !== text) input.value = text;
    this.#page = 1;
    this.#tree?.filtersChanged();
    this.#changedQuery();
  }

  async goToPage(page: number): Promise<void> {
    const last = this.#pageCount;
    this.#page = Math.min(Math.max(1, Math.round(page)), last);
    if (this.#isServer) await this.#query();
    else this.#renderBody();
    this.#resetScroll();
  }

  setPageSize(size: number): void {
    this.#pageSize = Math.max(0, Math.round(size));
    this.#page = 1;
    this.#changedQuery();
  }

  /** Selects exactly these rows. */
  select(rows: readonly T[]): void {
    const definition = this.#definition;
    if (definition?.selection === 'none') return;
    const keys = rows.map(row => this.#key(row));
    this.#selected = new Set(definition?.selection === 'multiple' ? keys : keys.slice(0, 1));
    this.#selectionChanged();
  }

  clearSelection(): void {
    this.select([]);
  }

  addRow(row?: T): T | undefined {
    const definition = this.#definition;
    if (!definition?.editable) return undefined;
    this.#commitEdit();
    const added = row ?? (definition.newRow?.() as T | undefined) ?? (Object.fromEntries(definition.columns.filter(column => column.field).map(column => [column.field, null])) as T);
    this.#status.set(added as object, 'new');
    if (this.#isServer) this.#serverRows.push(added);
    else this.#source.push(added);
    this.#addedOrder.push(added);
    this.#refresh(false);
    if (!this.#isServer && this.#pageSize > 0) this.#page = this.#pageCount;
    this.#renderBody();
    this.host.dispatchEvent(new CustomEvent('kp-rows-change', { bubbles: true, detail: { added: [added], removed: [] } }));
    const index = this.pageRows.indexOf(added);
    const first = this.#gridColumns().findIndex(column => column.kind === 'data' && this.#canEdit(column.column));
    if (index >= 0 && first >= 0) {
      this.#focus = { section: 'body', row: index, column: first };
      this.#focusCurrent();
      this.#startEdit();
    }
    return added;
  }

  async removeRows(rows: readonly T[] = this.selectedRows.length ? this.selectedRows : this.currentRow ? [this.currentRow] : []): Promise<boolean> {
    const definition = this.#definition;
    if (!definition?.editable || !rows.length) return false;
    this.#cancelEdit();
    const needsConfirm = definition.confirmRemove !== false && rows.some(row => this.statusOf(row) !== 'new' || this.#touched.has(row as object));
    if (needsConfirm && !(await messageBox.confirm(getLocale().text.removeRowsConfirm, { type: 'danger', defaultButton: 'no' }))) return false;
    for (const row of rows) {
      const pool = this.#isServer ? this.#serverRows : this.#source;
      const index = pool.indexOf(row);
      if (index < 0) continue;
      pool.splice(index, 1);
      if (this.statusOf(row) !== 'new') this.#removed.push(row);
      this.#selected.delete(this.#key(row));
    }
    this.#refresh(false);
    this.#selectionChanged();
    this.host.dispatchEvent(new CustomEvent('kp-rows-change', { bubbles: true, detail: { added: [], removed: rows } }));
    this.#focusCurrent();
    return true;
  }

  /**
   * Moves a row to index `to` of `rows` (the filtered rows, all pages): the new order is the table's row order. Hidden
   * (filtered-out) rows stay next to the visible row they followed. Does nothing, and returns `false`, when the table
   * can't be reordered now (see `canReorder`), the row isn't shown, it wouldn't move, or `kp-row-reorder` (fired first,
   * `detail: { row, from, to }`) was canceled. The page follows the row.
   */
  moveRow(row: T, to: number): boolean {
    const view = this.#view;
    const from = view.indexOf(row);
    if (!this.canReorder || from < 0) return false;
    const target = Math.max(0, Math.min(view.length - 1, Math.round(to)));
    if (target === from) return false;
    this.#commitEdit();
    const detail: KpRowReorderDetail<T> = { row, from, to: target };
    if (!this.host.dispatchEvent(new CustomEvent<KpRowReorderDetail<T>>('kp-row-reorder', { bubbles: true, cancelable: true, detail }))) return false;
    const wasCurrent = this.currentRow === row;
    const hadFocus = this.host.contains(document.activeElement);
    const others = view.filter(other => other !== row);
    const pool = this.#source;
    pool.splice(pool.indexOf(row), 1);
    // Next to the visible row now at the new place, so hidden rows keep their neighbors.
    if (target < others.length) pool.splice(pool.indexOf(others[target]!), 0, row);
    else pool.splice(pool.indexOf(others[others.length - 1]!) + 1, 0, row);
    this.#refresh(false);
    if (this.#pageSize > 0) this.#page = Math.floor(target / this.#pageSize) + 1;
    if (wasCurrent) this.#focus = { section: 'body', row: this.#pageSize > 0 ? target % this.#pageSize : target, column: this.#focus.column };
    this.#renderBody();
    if (wasCurrent && hadFocus) this.#focusCurrent();
    const { text } = getLocale();
    const parts = this.#parts;
    if (parts) {
      parts.status.textContent = '';
      parts.status.textContent = toLocalDigits(formatText(text.movedTo, { item: this.#rowLabel(row), position: target + 1, count: view.length }), digitsFor(this.host));
    }
    this.host.dispatchEvent(new CustomEvent('kp-rows-change', { bubbles: true, detail: { added: [], removed: [], moved: [row] } }));
    return true;
  }

  /** What a screen reader calls a row: the text of its first shown data column. */
  #rowLabel(row: T): string {
    const first = this.#layout.visible[0];
    const text = first ? this.#display(first.column, row).replace(/\s+/g, ' ').trim() : '';
    return text || getLocale().text.moveRow;
  }

  /** Re-renders a row after code changed it. */
  refreshRow(row: T): void {
    const rows = [row];
    if (this.#tree) {
      // The row's value is in its ancestors' rollups.
      this.#tree.changed();
      for (let node = this.#tree.nodeOf(row)?.parent; node; node = node.parent) rows.push(node.item);
    }
    // A merged column's cells depend on the rows above and below, so those are drawn again too.
    const merging = this.#layout.visible.some(({ column }) => column.merge);
    const page = this.pageRows;
    const restoreFocus = this.#keepCustomFocus();
    for (const each of rows) {
      const index = page.indexOf(each);
      if (index < 0) continue;
      for (const at of merging ? [index - 1, index, index + 1] : [index]) {
        const tr = at < 0 || at >= page.length ? undefined : this.#trAt(at);
        if (tr) this.#renderRow(tr, page[at]!, at);
      }
    }
    this.#renderTotals();
    this.#applyFrozen();
    restoreFocus();
  }

  /** Starts editing a cell of a row on the current page. */
  editCell(row: T, column: string): void {
    const index = this.pageRows.indexOf(row);
    const position = this.#gridColumns().findIndex(item => item.kind === 'data' && item.id === column);
    if (index < 0 || position < 0) return;
    this.#focus = { section: 'body', row: index, column: position };
    this.#focusCurrent();
    this.#startEdit();
  }

  /** Marks required cells that are empty; focuses the first one and returns `false` when there is any. */
  validate(): boolean {
    this.#commitEdit();
    this.#renderBody();
    const invalid = this.#parts?.body.querySelector<HTMLElement>(':scope > tr:not([kp-data-table-detail]) [aria-invalid="true"]');
    if (!invalid) return true;
    invalid.focus();
    return false;
  }

  exportExcel(fileName?: string): void {
    const definition = this.#definition;
    // A column of buttons (only `render`) has nothing to write.
    const columns = this.#layout.visible.filter(({ column }) => !column.render || column.field || column.value || column.format);
    const rows = this.rows;
    const totals = columns.map(({ id, column }) => this.#totalOf(id, column));
    const name = definition?.exportName ?? (this.host.getAttribute('aria-label') || this.#header?.title || this.host.id || 'table');
    // Merged columns become merged cells; a tree table's rows don't merge.
    const merges: KpSheetMerge[] = [];
    const cells = rows.map(row => columns.map(({ column }) => sheetValue(column, columnValue(column, row), row, this.#lookupTexts)));
    if (!this.#tree) {
      columns.forEach(({ column }, columnIndex) => {
        if (!column.merge) return;
        for (let start = 0; start < rows.length; ) {
          let end = start;
          while (end + 1 < rows.length && joins(column, rows[end]!, rows[end + 1]!)) end++;
          if (end > start) {
            merges.push({ row: start, column: columnIndex, rows: end - start + 1 });
            for (let index = start + 1; index <= end; index++) cells[index]![columnIndex] = null;
          }
          start = end + 1;
        }
      });
    }
    const blob = createXlsx({
      name,
      rtl: getComputedStyle(this.host).direction === 'rtl',
      columns: columns.map(({ column, width }) => ({ title: column.title, ...(width === undefined ? {} : { width }) })),
      rows: cells,
      ...(merges.length ? { merges } : {}),
      ...(totals.some(total => total !== undefined) ? { footer: totals.map(total => (typeof total === 'number' ? total : total === undefined || total === null ? null : String(total))) } : {}),
    });
    downloadBlob(blob, fileName ?? `${name}.xlsx`);
  }

  chooseColumns(anchor?: HTMLElement): void {
    const parts = this.#parts;
    if (!parts) return;
    this.#chooser ??= new ColumnChooser(
      () => this.#layout,
      () => this.#renderAll(),
    );
    if (this.#chooser.isOpen) this.#chooser.close();
    else this.#chooser.open(anchor ?? parts.headRow, anchor ?? (document.activeElement as HTMLElement | null));
  }

  /** The rows whose detail is open, among the loaded rows. */
  get expandedRows(): readonly T[] {
    const pool = this.#isServer ? this.#serverRows : this.#source;
    return pool.filter(row => this.#expanded.has(this.#key(row)));
  }

  isExpanded(row: T): boolean {
    return this.#expanded.has(this.#key(row));
  }

  /** Opens a row's detail (a row on another page opens when it is shown). */
  expandRow(row: T): void {
    this.#setExpanded(row, true);
  }

  collapseRow(row: T): void {
    this.#setExpanded(row, false);
  }

  /** Closes every detail. */
  collapseAll(): void {
    for (const row of this.expandedRows) this.#setExpanded(row, false);
    this.#expanded.clear();
  }

  /** A tree table: whether a parent row shows its child rows. */
  isRowOpen(row: T): boolean {
    return Boolean(this.#tree?.hasChildren(row) && this.#tree.isOpen(row));
  }

  /** A tree table: shows a parent row's child rows. */
  openRow(row: T): void {
    this.#setOpen(row, true);
  }

  /** A tree table: hides a parent row's child rows. */
  closeRow(row: T): void {
    this.#setOpen(row, false);
  }

  /** A tree table: opens every parent row. */
  openAllRows(): void {
    this.#tree?.setAllOpen(true);
    this.#refresh();
  }

  /** A tree table: closes every parent row, so only the top rows show. */
  closeAllRows(): void {
    this.#tree?.setAllOpen(false);
    this.#refresh();
  }

  override connected(): void {
    for (const type of [KpNumber, KpDate, KpLookup, KpPagination]) ensureDefined(type);
    this.#assigned ??= created.get(this.host);
    this.#build();
    const name = this.host.getAttribute(KpDataTable.attribute) ?? '';
    if (name) onTableRegistered(name, () => !this.#assigned && this.#apply(getTable(name)), this.signal);
    this.#listen();
    onLocaleChange(() => this.#renderAll(), this.signal);
    // Fitted columns change width with the container; the pinned columns' offsets follow.
    if (typeof ResizeObserver === 'function') {
      const resized = new ResizeObserver(() => {
        this.#fitColumns();
        this.#applyFrozen();
      });
      resized.observe(this.#parts!.scroller);
      this.signal.addEventListener('abort', () => resized.disconnect(), { once: true });
    }
    this.#apply(this.#assigned ?? getTable(name));
  }

  override attributeChanged(name: string, oldValue: string | null, value: string | null): void {
    if (name === 'column-fit' && this.#parts && oldValue !== value) {
      this.#renderHead();
      this.#applyFrozen();
      return;
    }
    if (name === KpDataTable.attribute && this.#parts && oldValue !== value && !this.#assigned) this.#apply(getTable(value ?? ''));
  }

  /** Whether the body renders only the rows on screen now. */
  get windowed(): boolean {
    return this.#window !== undefined;
  }

  /** How many body rows are in the DOM now (data rows, details and the empty-state row). */
  get renderedRowCount(): number {
    return this.#parts ? [...this.#parts.body.rows].filter(tr => !tr.hasAttribute('data-kp-virtual-spacer')).length : 0;
  }

  override disconnected(): void {
    this.#window?.destroy();
    this.#window = undefined;
    this.#loading?.abort();
    this.#dropDetails();
    this.#dropCustomCells();
    clearTimeout(this.#filterTimer);
    this.#chooser?.destroy();
    this.#chooser = undefined;
    this.#header?.destroy();
    this.#header = undefined;
    const parts = this.#parts;
    this.#parts = undefined;
    if (!parts) return;
    if (this.#ownsFrame) {
      // Put the table back where the frame is (the attribute was removed), or drop the frame (the table left).
      if (this.host.isConnected && parts.frame.isConnected) parts.frame.replaceWith(this.host);
      else parts.frame.remove();
    } else {
      parts.footer.remove();
    }
  }

  // ---- setup -------------------------------------------------------------------------------------------------

  #build(): void {
    const host = this.host;
    // An author's own frame is the table's parent, or its scroller's. One further out is another table's (this table
    // sits in its row detail).
    let scroller = host.parentElement?.hasAttribute('kp-data-table-scroll') ? host.parentElement : null;
    const around = (scroller ?? host).parentElement;
    let frame = around?.hasAttribute('kp-data-table-frame') ? around : null;
    this.#ownsFrame = !frame;
    if (!frame) {
      frame = document.createElement('div');
      frame.setAttribute('kp-data-table-frame', '');
      host.replaceWith(frame);
    }
    if (!scroller) {
      scroller = document.createElement('div');
      scroller.setAttribute('kp-data-table-scroll', '');
      // In the author's frame the table keeps its place (after a header, before anything the author put below it).
      if (host.parentElement === frame) host.replaceWith(scroller);
      else frame.append(scroller);
      scroller.append(host);
    }
    const header = frame.querySelector<HTMLElement>(':scope > [kp-data-table-header]');
    if (header) this.#header = new DataTableHeader(header, host, this.signal);
    const footer = document.createElement('div');
    footer.setAttribute('kp-data-table-footer', '');
    frame.append(footer);

    const colgroup = document.createElement('colgroup');
    const head = document.createElement('thead');
    const headRow = head.insertRow();
    const filterRow = head.insertRow();
    filterRow.setAttribute('kp-data-table-filters', '');
    const body = document.createElement('tbody');
    const foot = document.createElement('tfoot');
    const caption = host.caption;
    host.replaceChildren(...(caption ? [caption] : []), colgroup, head, body, foot);
    host.setAttribute('role', 'grid');

    const sizeLabel = document.createElement('label');
    sizeLabel.setAttribute('kp-data-table-page-size', '');
    const sizeText = document.createElement('span');
    const sizeSelect = document.createElement('select');
    sizeLabel.append(sizeText, sizeSelect);
    const range = document.createElement('span');
    range.setAttribute('kp-data-table-range', '');
    range.setAttribute('aria-live', 'polite');
    const pager = document.createElement('nav');
    pager.setAttribute('kp-pagination', '');
    const status = document.createElement('span');
    status.setAttribute('kp-data-table-status', '');
    status.setAttribute('role', 'status');
    footer.append(sizeLabel, range, pager, status);

    this.#parts = { frame, scroller, footer, status, colgroup, head, headRow, filterRow, body, foot, sizeText, sizeSelect, range, pager };
  }

  #apply(definition: KpAnyTable | undefined): void {
    if (!this.#parts) return;
    this.#cancelEdit();
    this.#definition = definition;
    this.#tree = isTreeTable(definition) ? new TableTree<T>(definition!) : undefined;
    this.#treeView = undefined;
    this.host.setAttribute('role', this.#tree ? 'treegrid' : 'grid');
    this.#layout = new ColumnLayout<T>((definition?.columns ?? []) as readonly KpColumn<T>[], definition?.persist);
    this.#pageSize = definition?.pageSize ?? 20;
    this.#page = 1;
    this.#sort = [];
    this.#filterTexts.clear();
    this.#selected.clear();
    this.#expanded.clear();
    this.#dropDetails();
    this.#focus = { section: 'body', row: 0, column: 0 };
    this.host.setAttribute('aria-multiselectable', String(definition?.selection === 'multiple'));
    if (definition?.selection === 'none' || !definition) this.host.removeAttribute('aria-multiselectable');
    this.#loadLookups();
    this.#renderAll();
    if (definition) void this.reload();
  }

  #listen(): void {
    const options = { signal: this.signal };
    const parts = this.#parts!;
    this.host.addEventListener('keydown', event => this.#onKey(event), options);
    // A lookup button opens its list on Enter. Once a value was picked in the cell, Enter saves and moves on instead:
    // this runs first (capture), before the button sees the key.
    this.host.addEventListener(
      'keydown',
      event => {
        const editing = this.#editing;
        if (event.key !== 'Enter' || !editing?.dirty || !editing.cell.querySelector('select, [kp-lookup-trigger]')) return;
        if (editing.cell.querySelector('[popover]:popover-open')) return;
        event.preventDefault();
        event.stopPropagation();
        this.#commitEdit();
        this.#editNext();
      },
      { ...options, capture: true },
    );
    this.host.addEventListener('click', event => this.#onClick(event), options);
    this.host.addEventListener('dblclick', event => {
      if (this.#inDetail(event.target as Element) || this.#customCellOf(event.target as Element)) return;
      const tr = (event.target as Element).closest('tr');
      const row = tr ? this.#rowOf.get(tr) : undefined;
      if (!row || this.#editing) return;
      if (!(this.#definition?.editable ?? false)) {
        this.#activate(row);
        return;
      }
      // The first click made the cell current; a double click on an editable cell edits it, like Enter and F2. A
      // checkbox cell already toggled on each click, so it is left alone.
      const cell = (event.target as Element).closest('td');
      const column = this.#gridColumns()[this.#focus.column];
      if (cell && cell.cellIndex === this.#focus.column && column?.kind === 'data' && this.#canEdit(column.column) && !this.#toggles(column.column)) {
        window.getSelection()?.removeAllRanges();
        this.#startEdit();
      }
    }, options);
    this.host.addEventListener('focusin', event => this.#onFocusIn(event), options);
    this.host.addEventListener('focusout', event => this.#onFocusOut(event), options);
    this.host.addEventListener('contextmenu', event => this.#onContextMenu(event), options);
    this.host.addEventListener('input', event => this.#onFilterInput(event), options);
    this.host.addEventListener('change', event => this.#onFilterInput(event), options);
    this.#listenToHeaderDrag();
    this.#listenToRowDrag();
    parts.sizeSelect.addEventListener('change', () => this.setPageSize(Number(parts.sizeSelect.value)), options);
    parts.pager.addEventListener(
      'kp-page-change',
      event => {
        event.preventDefault();
        void this.goToPage((event as CustomEvent<{ page: number }>).detail.page).then(() => {
          parts.pager.setAttribute('page', String(this.#page));
          // Keep the keyboard on the pager after the buttons are rebuilt.
          parts.pager.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
        });
      },
      options,
    );
    document.addEventListener('click', event => this.#onCommand(event), options);
  }

  // ---- data ----------------------------------------------------------------------------------------------------

  get #isServer(): boolean {
    return Boolean(this.#definition?.query);
  }

  get #pageCount(): number {
    return this.#pageSize === 0 ? 1 : Math.max(1, Math.ceil(this.#total / this.#pageSize));
  }

  #key(row: T): unknown {
    return this.#definition?.key ? this.#definition.key(row as never) : row;
  }

  #display = (column: KpColumn<T>, row: T): string => cellText(column, columnValue(column, row), row, this.#lookupTexts);

  /** A sort, filter or page size changed: compute again (client) or ask the server (debounced for typing). */
  #changedQuery(debounce = false): void {
    if (!this.#isServer) {
      this.#refresh();
      return;
    }
    clearTimeout(this.#filterTimer);
    if (debounce) this.#filterTimer = setTimeout(() => void this.#query(), SERVER_FILTER_DELAY);
    else void this.#query();
  }

  /** Client tables: filter and sort the source, then render. New rows stay at the end, unfiltered. */
  #refresh(render = true): void {
    if (this.#isServer) {
      this.#total = Math.max(this.#total, this.#serverRows.length);
      this.#serverTree();
      if (render) this.#renderBody();
      return;
    }
    const columns = this.#layout.all.map(({ id, column }) => ({ id, column }));
    if (this.#tree) {
      this.#refreshTree(columns);
      if (render) this.#renderBody();
      return;
    }
    const added = this.#source.filter(row => this.statusOf(row) === 'new');
    const existing = this.#source.filter(row => this.statusOf(row) !== 'new');
    const matching = filterRows(existing, columns, this.filters, this.#display);
    if (this.#hasHandle && !this.#sort.length) {
      // A reorderable table shows the rows in the order the user gave them: the source order, new rows where they are.
      const shown = new Set(matching);
      this.#view = this.#source.filter(row => this.statusOf(row) === 'new' || shown.has(row));
    } else {
      this.#view = [...sortRows(matching, columns, this.#sort, this.#display), ...added];
    }
    this.#total = this.#view.length;
    this.#page = Math.min(this.#page, this.#pageCount);
    if (render) this.#renderBody();
  }

  /**
   * A client tree table: every row (nested ones too) goes into the tree; siblings are sorted among themselves, rows
   * that pass the filters show with their ancestors, and only open parents show their children. New rows stay last.
   */
  #refreshTree(columns: { id: string; column: KpColumn<T> }[]): void {
    const tree = this.#tree!;
    const all = tree.load(this.#source);
    const added = all.filter(row => this.statusOf(row) === 'new');
    const existing = all.filter(row => this.statusOf(row) !== 'new');
    const filters = this.filters;
    const matches = filters.length ? new Set([...filterRows(existing, columns, filters, this.#display), ...added].map(row => tree.keyOf(row))) : null;
    const ordered = [...sortRows(existing, columns, this.#sort, this.#display), ...added];
    this.#treeView = tree.view(ordered, matches);
    this.#view = this.#treeView.rows;
    this.#total = this.#treeView.visible.length;
    this.#page = Math.min(this.#page, this.#pageCount);
  }

  /** A server tree table: the server filtered and sorted this page's rows; they are shown as a tree. */
  #serverTree(): void {
    const tree = this.#tree;
    if (!tree) return;
    const rows = tree.load(this.#serverRows);
    this.#treeView = tree.view(rows, null);
  }

  /** Opens or closes a parent row of a tree table, keeping focus on it. */
  #setOpen(row: T, open: boolean): void {
    const tree = this.#tree;
    if (!tree?.hasChildren(row) || tree.isOpen(row) === open) return;
    const focused = this.currentRow === row;
    // Drawing the rows again drops the focused cell: note whether focus was in the table first.
    const hadFocus = this.host.contains(document.activeElement);
    tree.setOpen(row, open);
    this.#refresh();
    if (focused) {
      const index = this.pageRows.indexOf(row);
      if (index >= 0) this.#focus = { ...this.#focus, section: 'body', row: index };
      this.#updateTabStop();
      if (hadFocus) this.#focusCurrent();
    }
    this.host.dispatchEvent(new CustomEvent('kp-row-toggle', { bubbles: true, detail: { row, open } }));
  }

  async #query(): Promise<void> {
    const definition = this.#definition;
    if (!definition?.query) return;
    this.#loading?.abort();
    const loading = (this.#loading = new AbortController());
    this.#setBusy(true);
    try {
      const page: KpTablePage<unknown> = await definition.query({
        page: this.#page,
        pageSize: this.#pageSize,
        sort: this.#sort,
        filters: this.filters,
        params: this.#params as never,
        signal: loading.signal,
      });
      if (loading.signal.aborted) return;
      this.#serverRows = [...(page.rows as T[])];
      this.#total = page.total;
      this.#serverTotals = page.totals;
      this.#status = new WeakMap();
      this.#serverTree();
      this.#renderBody();
      this.host.dispatchEvent(new CustomEvent('kp-table-load', { bubbles: true, detail: { rows: this.#serverRows, total: page.total } }));
    } catch (error) {
      if (!loading.signal.aborted) this.#showMessage(getLocale().text.loadFailed, error);
    } finally {
      if (this.#loading === loading) this.#setBusy(false);
    }
  }

  /** Lookup columns show the lookup's display text: load each lookup's items once. */
  #loadLookups(): void {
    const names = new Set((this.#definition?.columns ?? []).filter(column => column.type === 'lookup' && column.lookup).map(column => column.lookup!));
    for (const name of names) {
      const load = async () => {
        const lookup = getLookup(name);
        if (!lookup) return;
        const items = await lookup.load(undefined as never, { signal: this.signal });
        this.#lookupTexts.set(name, new Map(items.map(item => [String(lookup.value(item as never)), lookup.display(item as never)])));
        if (!this.#isServer && this.#filterTexts.size) this.#refresh();
        else this.#renderBody();
      };
      if (getLookup(name)) void load().catch(() => {});
      onLookupRegistered(name, () => void load().catch(() => {}), this.signal);
    }
  }

  #totalOf(id: string, column: KpColumn<T>): unknown {
    if (column.total === undefined) return undefined;
    if (this.#isServer && this.#serverTotals && id in this.#serverTotals) return this.#serverTotals[id];
    // A tree table totals its leaves: a parent's own value would count its children twice.
    return columnTotal(column, this.#tree ? this.#tree.leaves(this.rows) : this.rows);
  }

  // ---- rendering -----------------------------------------------------------------------------------------------

  #gridColumns(): GridColumn<T>[] {
    const definition = this.#definition;
    const columns: GridColumn<T>[] = [];
    if (this.#hasHandle) columns.push({ kind: 'handle' });
    if (definition?.detail) columns.push({ kind: 'expand' });
    if (definition?.selection === 'multiple') columns.push({ kind: 'select' });
    if (definition && definition.rowNumber !== false) columns.push({ kind: 'number' });
    const visible = this.#layout.visible;
    // Frozen columns come first so they form one pinned block at the start edge.
    for (const column of [...visible.filter(item => item.column.frozen), ...visible.filter(item => !item.column.frozen)]) columns.push({ kind: 'data', ...column });
    return columns;
  }

  #renderAll(): void {
    if (!this.#parts) return;
    this.#renderHead();
    this.#renderBody();
  }

  #renderHead(): void {
    const parts = this.#parts!;
    const { text } = getLocale();
    const columns = this.#gridColumns();
    const definition = this.#definition;
    const allWidths = columns.every(column => column.kind !== 'data' || column.width !== undefined);
    this.host.toggleAttribute('data-fixed-layout', allWidths && columns.length > 0);
    parts.colgroup.replaceChildren(
      ...columns.map(column => {
        const col = document.createElement('col');
        col.setAttribute('data-kind', column.kind);
        if (column.kind === 'data' && column.width !== undefined) col.style.inlineSize = `${column.width}px`;
        return col;
      }),
    );
    this.host.style.inlineSize = allWidths
      ? `${columns.reduce((sum, column) => sum + (column.kind === 'data' ? column.width! : FIXED_WIDTH[column.kind]), 0)}px`
      : '';
    this.#fitColumns(columns);

    parts.headRow.replaceChildren(
      ...columns.map((column, index) => {
        const th = document.createElement('th');
        th.scope = 'col';
        th.setAttribute('role', 'columnheader');
        th.setAttribute('aria-colindex', String(index + 1));
        th.tabIndex = -1;
        if (column.kind === 'select') {
          const box = document.createElement('input');
          box.type = 'checkbox';
          box.setAttribute('kp-checkbox', '');
          box.setAttribute('kp-data-table-select-all', '');
          box.setAttribute('aria-label', text.selectAllRows);
          box.tabIndex = -1;
          th.append(box);
        } else if (column.kind === 'number') {
          th.textContent = text.rowNumber;
        } else if (column.kind === 'handle') {
          th.setAttribute('aria-label', text.moveRow);
        } else if (column.kind === 'expand') {
          th.setAttribute('aria-label', text.details);
        } else {
          th.dataset['column'] = column.id;
          const title = document.createElement('span');
          title.setAttribute('kp-data-table-title', '');
          title.textContent = column.column.title;
          th.append(title);
          th.style.textAlign = titleAlignOf(column.column);
          const sort = this.#sort.find(item => item.column === column.id);
          if (column.column.sortable === true) {
            th.setAttribute('aria-sort', sort ? sort.direction : 'none');
            th.setAttribute('kp-sortable', '');
          }
          if (sort && this.#sort.length > 1) th.dataset['sortOrder'] = toLocalDigits(String(this.#sort.indexOf(sort) + 1), digitsFor(this.host));
          if (!column.column.locked) {
            th.draggable = true;
            const handle = document.createElement('span');
            handle.setAttribute('kp-data-table-resize', '');
            handle.setAttribute('aria-hidden', 'true');
            handle.title = formatText(text.resizeColumn, { column: column.column.title });
            th.append(handle);
          }
        }
        return th;
      }),
    );

    const showFilters = definition !== undefined && definition.filters !== false && columns.some(column => column.kind === 'data' && hasFilter(column.column));
    parts.filterRow.hidden = !showFilters;
    parts.filterRow.replaceChildren(
      ...columns.map((column, index) => {
        const td = document.createElement('td');
        td.setAttribute('role', 'gridcell');
        td.setAttribute('aria-colindex', String(index + 1));
        td.tabIndex = -1;
        if (column.kind !== 'data' || !hasFilter(column.column)) return td;
        const label = formatText(text.filterColumn, { column: column.column.title });
        let control: HTMLInputElement | HTMLSelectElement;
        if (column.column.type === 'boolean') {
          control = document.createElement('select');
          control.append(new Option(text.all, ''), new Option(text.yes, 'true'), new Option(text.no, 'false'));
        } else {
          control = document.createElement('input');
          control.type = 'search';
          control.autocomplete = 'off';
          control.setAttribute('data-operator', filterOperatorOf(column.column as KpColumn<unknown>));
        }
        control.setAttribute('kp-data-table-filter', '');
        control.dataset['column'] = column.id;
        control.setAttribute('aria-label', label);
        control.tabIndex = -1;
        control.value = this.#filterTexts.get(column.id) ?? '';
        td.append(control);
        return td;
      }),
    );
    this.host.setAttribute('aria-colcount', String(columns.length));
  }

  #renderBody(): void {
    const parts = this.#parts;
    if (!parts) return;
    const { text } = getLocale();
    // The digits of the table's place: the locale's unless a `digits` attribute on the table or above says otherwise.
    const digits = digitsFor(this.host);
    const rows = this.pageRows;
    const columns = this.#gridColumns();
    const headerRows = parts.filterRow.hidden ? 1 : 2;
    const offset = this.#pageSize === 0 ? 0 : (this.#page - 1) * this.#pageSize;
    this.#shown = rows;
    const restoreFocus = this.#keepCustomFocus();
    const windowed = this.#wantsWindow(rows.length);
    if (!windowed && this.#window) {
      this.#window.destroy();
      this.#window = undefined;
    }
    parts.scroller.toggleAttribute('data-virtual', windowed);

    if (!rows.length) {
      this.#dropDetails();
      const tr = document.createElement('tr');
      tr.setAttribute('kp-data-table-empty', '');
      const td = document.createElement('td');
      td.colSpan = Math.max(1, columns.length);
      td.textContent = this.#definition ? text.noRows : '';
      tr.append(td);
      parts.body.replaceChildren(tr);
    } else if (windowed) {
      // No detail is open (that turns windowing off), so every row has the same height.
      this.#dropDetails();
      this.#bodyState = { columns, offset, headerRows };
      if (this.#window) {
        this.#window.refresh();
      } else {
        this.#window = new KpVirtualWindow({
          scroller: parts.scroller,
          container: parts.body,
          count: () => this.#shown.length,
          render: index => this.#buildRow(index),
          keep: () => (this.#focus.section === 'body' ? this.#focus.row : undefined), // the tab stop and any editor stay rendered
          onUpdate: () => {
            this.#applyFrozen();
            this.#updateTabStop();
          },
        });
      }
    } else {
      const shown = new Set<unknown>();
      parts.body.replaceChildren(
        ...rows.flatMap((row, index) => {
          const tr = document.createElement('tr');
          this.#renderRow(tr, row, index, columns, offset + index + 1 + headerRows);
          if (!this.#showsDetail(row)) return [tr];
          shown.add(this.#key(row));
          return [tr, this.#detailRow(row, columns.length)];
        }),
      );
      // Details of rows that are no longer shown (another page, filtered out) start over when shown again.
      for (const key of [...this.#details.keys()]) if (!shown.has(key)) this.#dropDetail(key);
    }
    this.host.setAttribute('aria-rowcount', String(this.#total + headerRows + (parts.foot.rows.length ? 1 : 0)));
    this.#renderTotals(columns);
    this.#applyFrozen(columns);
    this.#renderFooter(text, digits);
    this.#updateSelectAll();
    this.#updateCommands();
    if (this.#focus.section === 'body') this.#focus = { ...this.#focus, row: Math.min(this.#focus.row, Math.max(0, rows.length - 1)) };
    this.#updateTabStop();
    restoreFocus();
    // Also when no custom cell was drawn (no rows left).
    this.#dropCustomCells(cell => !parts.body.contains(cell));
  }

  /** Windowing: on above the threshold (or when forced), and never while a detail is open (rows would differ in height). */
  #wantsWindow(count: number): boolean {
    const definition = this.#definition;
    return count > 0 && this.#expanded.size === 0 && shouldVirtualize(definition?.virtual, count, definition?.virtualThreshold);
  }

  #buildRow(index: number): HTMLTableRowElement {
    const { columns, offset, headerRows } = this.#bodyState;
    const tr = document.createElement('tr');
    this.#renderRow(tr, this.#shown[index]!, index, columns, offset + index + 1 + headerRows);
    return tr;
  }

  /** The body row of the data row at `index` of the page (a windowed table: when it is rendered). */
  #trAt(index: number): HTMLTableRowElement | undefined {
    return this.#window ? (this.#window.elementAt(index) as HTMLTableRowElement | undefined) : this.#dataRows()[index];
  }

  #indexOfTr(tr: HTMLTableRowElement | null): number {
    if (!tr) return -1;
    return this.#window ? (this.#rowIndexOf.get(tr) ?? -1) : this.#dataRows().indexOf(tr);
  }

  /** A new page starts at its top. */
  #resetScroll(): void {
    if (!this.#window || !this.#parts) return;
    this.#parts.scroller.scrollTop = 0;
    this.#window.update();
  }

  #renderRow(tr: HTMLTableRowElement, row: T, index: number, columns = this.#gridColumns(), rowIndex?: number): void {
    const definition = this.#definition;
    this.#rowIndexOf.set(tr, index);
    const editable = Boolean(definition?.editable);
    const selected = this.#selected.has(this.#key(row));
    const offset = this.#pageSize === 0 ? 0 : (this.#page - 1) * this.#pageSize;
    const digits = digitsFor(this.host);
    this.#rowOf.set(tr, row);
    if (rowIndex !== undefined) tr.setAttribute('aria-rowindex', String(rowIndex));
    if (definition?.selection !== 'none') tr.setAttribute('aria-selected', String(selected));
    const status = this.statusOf(row);
    if (status === 'unchanged') tr.removeAttribute('data-status');
    else tr.setAttribute('data-status', status);
    if (definition?.contextMenu) tr.setAttribute('kp-context-menu', definition.contextMenu);
    tr.toggleAttribute('data-dragging', this.#dragging?.row === row);
    const tree = this.#tree;
    const place = this.#treeView?.places.get(row);
    const treeColumn = tree ? this.#treeColumnId(columns) : undefined;
    if (tree && place) {
      tr.setAttribute('aria-level', String(place.level));
      tr.setAttribute('aria-setsize', String(place.setSize));
      tr.setAttribute('aria-posinset', String(place.posInSet));
      if (place.expandable) tr.setAttribute('aria-expanded', String(place.expanded));
      else tr.removeAttribute('aria-expanded');
      tr.toggleAttribute('data-parent', tree.hasChildren(row));
    }
    const cells = columns.map((column, position) => {
      const td = document.createElement('td');
      td.setAttribute('role', 'gridcell');
      td.setAttribute('aria-colindex', String(position + 1));
      td.tabIndex = -1;
      if (column.kind === 'handle') {
        td.append(this.#rowHandle());
      } else if (column.kind === 'expand') {
        if (this.#hasDetail(row)) td.append(this.#expandButton(this.#expanded.has(this.#key(row))));
      } else if (column.kind === 'select') {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.setAttribute('kp-checkbox', '');
        box.setAttribute('kp-data-table-select', '');
        box.setAttribute('aria-label', getLocale().text.selectRow);
        box.tabIndex = -1;
        box.checked = selected;
        td.append(box);
      } else if (column.kind === 'number') {
        td.setAttribute('kp-data-table-number', '');
        td.textContent = toLocalDigits(String(offset + index + 1), digits);
      } else {
        // A parent row of a tree table shows the rollup of the rows under it, which can't be edited.
        const rollup = tree?.rollup(column.column, row);
        const rolledUp = rollup !== undefined;
        const value = rolledUp ? rollup : columnValue(column.column, row);
        const canEdit = editable && !rolledUp && this.#canEdit(column.column);
        const cellDigits = this.#digitsOf(column.column, digits);
        // On the cell, so the cell's editor shows the same digits.
        if (column.column.digits) td.setAttribute('digits', column.column.digits);
        if (column.column.render) this.#renderCustomCell(td, column.column, value, row, cellDigits);
        else renderCell(td, column.column, value, row, this.#lookupTexts, canEdit, cellDigits);
        if (rolledUp) td.setAttribute('data-rollup', '');
        if (column.id === treeColumn && place) this.#treeCell(td, place.level, place.expandable && tree!.hasChildren(row), place.expanded);
        td.style.textAlign = alignOf(column.column);
        if (column.column.merge) {
          const page = this.pageRows;
          td.toggleAttribute('data-merged', this.#mergesWith(column.column, page[index - 1], row));
          td.toggleAttribute('data-merge-next', this.#mergesWith(column.column, row, page[index + 1]));
        }
        // A date and its time read left to right as one run; on an RTL page the space between them would flip the order.
        // `dir`, not CSS `direction`, so the date editor and its calendar button (which follow `:dir()`) agree too.
        if (column.column.dir) td.dir = column.column.dir;
        else if (column.column.type === 'date') td.dir = 'ltr';
        td.dataset['column'] = column.id;
        if (canEdit) td.setAttribute('aria-readonly', 'false');
        else if (editable) td.setAttribute('aria-readonly', 'true');
        if (editable && column.column.required && (value === null || value === undefined || value === '')) td.setAttribute('aria-invalid', 'true');
      }
      return td;
    });
    tr.replaceChildren(...cells);
  }

  /** The digits of a column: its own `digits`, else the table's. */
  #digitsOf(column: KpColumn<T>, digits = digitsFor(this.host)): KpDigits {
    return column.digits && isDigitSystem(column.digits) ? column.digits : digits;
  }

  /** Fills a cell with what the column's `render` gives. Its controls leave the tab order: the grid is one Tab stop. */
  #renderCustomCell(td: HTMLTableCellElement, column: KpColumn<T>, value: unknown, row: T, digits: KpDigits): void {
    td.setAttribute('kp-data-table-custom', '');
    const text = toLocalDigits(cellText(column, value, row, this.#lookupTexts), digits);
    const drawn = new AbortController();
    let content: Node | string | null | undefined;
    try {
      content = column.render!(value, row, { signal: drawn.signal, text });
    } catch (error) {
      console.error(`KetPsi.UI: [kp-data-table] render of the column "${column.title}" failed.`, error);
      content = text;
    }
    if (content !== null && content !== undefined) td.append(content);
    const leaveTabOrder = () => {
      for (const control of td.querySelectorAll<HTMLElement>(CONTROLS)) if (control.tabIndex >= 0) control.tabIndex = -1;
    };
    leaveTabOrder();
    // A framework may fill the cell a moment later, or change it.
    const observer = new MutationObserver(leaveTabOrder);
    observer.observe(td, { childList: true, subtree: true });
    drawn.signal.addEventListener('abort', () => observer.disconnect());
    this.#customCells.set(td, drawn);
    // The cell enters the page after this; once rows were put in place, cells that left it are told.
    if (this.#sweeping) return;
    this.#sweeping = true;
    queueMicrotask(() => {
      this.#sweeping = false;
      this.#dropCustomCells(cell => !this.#parts?.body.contains(cell));
    });
  }

  /** Aborts the `signal` of custom cells that are gone (all of them without `gone`). */
  #dropCustomCells(gone: (cell: HTMLElement) => boolean = () => true): void {
    for (const [cell, drawn] of this.#customCells) {
      if (!gone(cell)) continue;
      this.#customCells.delete(cell);
      drawn.abort();
    }
  }

  /** The cell drawn by a column's `render` whose control (button, link, input, open popup) holds `target`. */
  #customCellOf(target: Element): HTMLTableCellElement | undefined {
    const cell = target.closest<HTMLTableCellElement>('td[kp-data-table-custom]:not([data-editing])');
    if (!cell || !this.#parts?.body.contains(cell) || this.#inDetail(target) || target.closest('[kp-data-table-tree-toggle]')) return undefined;
    const control = target.closest(`${CONTROLS}, label, [popover]`);
    return control && control !== cell && cell.contains(control) ? cell : undefined;
  }

  /** Remembers a focused control of a custom cell while its row is drawn again. */
  #keepCustomFocus(): () => void {
    const active = document.activeElement;
    const cell = active ? this.#customCellOf(active) : undefined;
    if (!cell) return () => {};
    this.#syncFocus(cell);
    const index = controlsIn(cell).indexOf(active as HTMLElement);
    return () => {
      if (active!.isConnected) return;
      const next = this.#focusTarget();
      (next && this.#customCells.has(next) ? (controlsIn(next)[index] ?? next) : next)?.focus();
    };
  }

  /** Keys on a control inside a custom cell: they are the control's own, but for leaving it. */
  #onCustomCellKey(event: KeyboardEvent, cell: HTMLTableCellElement): void {
    const origin = event.target as HTMLElement;
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const step = event.key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? 1 : event.key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? -1 : 0;
    if (event.key === 'Escape') {
      this.#syncFocus(cell);
      this.#focusCurrent();
    } else if (step && origin.matches('button, a') && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
      const controls = controlsIn(cell);
      const next = controls[controls.indexOf(origin) + step];
      if (next) next.focus();
      else {
        this.#syncFocus(cell);
        this.#move(0, step);
      }
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  /** The column that holds a tree row's indent and open/close button. */
  #treeColumnId(columns: readonly GridColumn<T>[]): string | undefined {
    const wanted = this.#definition?.treeColumn;
    const data = columns.filter((column): column is GridColumn<T> & { kind: 'data' } => column.kind === 'data');
    return (data.find(column => column.id === wanted) ?? data[0])?.id;
  }

  /** Indents a tree cell by its row's level and puts the open/close button before its text. */
  #treeCell(td: HTMLTableCellElement, level: number, expandable: boolean, open: boolean): void {
    td.setAttribute('kp-data-table-tree-cell', '');
    td.style.setProperty('--_tree-level', String(level - 1));
    const content = document.createElement('span');
    content.setAttribute('kp-data-table-tree-text', '');
    content.append(...td.childNodes);
    if (expandable) {
      const { text } = getLocale();
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.setAttribute('kp-data-table-tree-toggle', '');
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? text.collapse : text.expand);
      td.replaceChildren(button, content);
    } else {
      const spacer = document.createElement('span');
      spacer.setAttribute('kp-data-table-tree-spacer', '');
      td.replaceChildren(spacer, content);
    }
  }

  #renderTotals(columns = this.#gridColumns()): void {
    const parts = this.#parts;
    if (!parts) return;
    const data = columns.filter((column): column is GridColumn<T> & { kind: 'data' } => column.kind === 'data');
    if (!data.some(column => column.column.total !== undefined)) {
      parts.foot.replaceChildren();
      return;
    }
    const { text } = getLocale();
    const tr = document.createElement('tr');
    let labelled = false;
    for (const column of columns) {
      const td = document.createElement('td');
      td.setAttribute('role', 'gridcell');
      if (column.kind === 'data') {
        const total = this.#totalOf(column.id, column.column);
        if (total !== undefined) {
          const formatted =
            typeof total === 'number' ? formatColumnNumber(total, column.column.number) : total === null ? '' : cellText(column.column, total, undefined as T, this.#lookupTexts);
          td.textContent = toLocalDigits(column.column.totalText ? formatText(column.column.totalText, { value: formatted }) : formatted, this.#digitsOf(column.column));
          if (column.column.dir) td.dir = column.column.dir;
          td.style.textAlign = alignOf(column.column);
        }
      }
      if (!labelled && (column.kind === 'select' || column.kind === 'number')) {
        td.textContent = text.total;
        labelled = true;
      }
      tr.append(td);
    }
    if (!labelled) {
      const first = tr.cells[0];
      if (first && !first.textContent) first.textContent = text.total;
    }
    parts.foot.replaceChildren(tr);
  }

  /**
   * Pins the selection, row-number and `frozen` columns: each of their cells (header, filter, rows, totals) sticks at
   * the start edge, offset by the widths of the pinned columns before it.
   */
  /**
   * By default a table whose columns all have widths fills its container: the data columns share the room in
   * proportion to their widths, and the table scrolls once they would be narrower than the minimum. The widths
   * themselves (definition, resizing, the saved layout) stay as they are. column-fit="none" keeps them exact.
   */
  #fitColumns(columns = this.#gridColumns()): void {
    const parts = this.#parts;
    if (!parts || !this.host.hasAttribute('data-fixed-layout') || this.host.getAttribute('column-fit') === 'none') return;
    const room = parts.scroller.clientWidth;
    if (room <= 0) return;
    const fixed = columns.reduce((sum, column) => sum + (column.kind === 'data' ? 0 : FIXED_WIDTH[column.kind]), 0);
    const data = columns.reduce((sum, column) => sum + (column.kind === 'data' ? column.width! : 0), 0);
    if (data <= 0) return;
    const scale = Math.max(0, room - fixed) / data;
    let used = fixed;
    let last: HTMLElement | undefined;
    columns.forEach((column, index) => {
      if (column.kind !== 'data') return;
      const col = parts.colgroup.children[index] as HTMLElement;
      const width = Math.max(MIN_COLUMN_WIDTH, Math.floor(column.width! * scale));
      col.style.inlineSize = `${width}px`;
      used += width;
      last = col;
    });
    // Rounding leaves a few pixels; the last column takes them so the table meets the edge.
    if (last && used < room) {
      last.style.inlineSize = `${parseFloat(last.style.inlineSize) + room - used}px`;
      used = room;
    }
    this.host.style.inlineSize = `${used}px`;
  }

  #applyFrozen(columns = this.#gridColumns()): void {
    const parts = this.#parts;
    if (!parts) return;
    const count = columns.findIndex(column => column.kind === 'data' && !column.column.frozen);
    const frozen = count < 0 ? columns.length : count;
    const headCells = parts.headRow.cells;
    const offsets: number[] = [];
    let start = 0;
    for (let index = 0; index < frozen; index += 1) {
      offsets.push(start);
      const column = columns[index]!;
      // A fitted table's columns are as wide as the room allows, so measure them.
      start += headCells[index]?.offsetWidth || (column.kind === 'data' ? (column.width ?? 0) : FIXED_WIDTH[column.kind]);
    }
    for (const row of this.host.rows) {
      if (row.hasAttribute('data-kp-virtual-spacer')) continue;
      // The "no rows" and error rows are one cell across the table.
      if (row.cells.length === 1 && row.cells[0]!.colSpan > 1) continue;
      [...row.cells].forEach((cell, index) => {
        const pinned = index < frozen;
        cell.toggleAttribute('data-frozen', pinned);
        cell.toggleAttribute('data-frozen-edge', pinned && index === frozen - 1);
        cell.style.insetInlineStart = pinned ? `${offsets[index]}px` : '';
      });
    }
  }

  #renderFooter(text = getLocale().text, digits = digitsFor(this.host)): void {
    const parts = this.#parts!;
    const definition = this.#definition;
    const sizes = [...new Set([...(definition?.pageSizes ?? [10, 20, 50, 100]), this.#pageSize])].sort((a, b) => (a === 0 ? 1 : b === 0 ? -1 : a - b));
    parts.sizeText.textContent = text.rowsPerPage;
    parts.sizeSelect.replaceChildren(...sizes.map(size => new Option(size === 0 ? text.all : toLocalDigits(String(size), digits), String(size), false, size === this.#pageSize)));
    parts.sizeSelect.value = String(this.#pageSize);
    const total = this.#total;
    const from = total === 0 ? 0 : this.#pageSize === 0 ? 1 : (this.#page - 1) * this.#pageSize + 1;
    const to = this.#pageSize === 0 ? total : Math.min(total, this.#page * this.#pageSize);
    parts.range.textContent = definition ? toLocalDigits(formatText(text.rowRange, { from, to, total }), digits) : '';
    parts.pager.hidden = this.#pageSize === 0 || this.#pageCount <= 1;
    parts.pager.setAttribute('pages', String(this.#pageCount));
    parts.pager.setAttribute('page', String(this.#page));
    parts.footer.hidden = !definition;
  }

  #setBusy(busy: boolean): void {
    this.host.setAttribute('aria-busy', String(busy));
    this.#parts?.frame.toggleAttribute('data-loading', busy);
  }

  #showMessage(message: string, error?: unknown): void {
    const parts = this.#parts;
    if (!parts) return;
    const tr = document.createElement('tr');
    tr.setAttribute('kp-data-table-empty', '');
    tr.setAttribute('data-error', '');
    const td = document.createElement('td');
    td.colSpan = Math.max(1, this.#gridColumns().length);
    td.textContent = message;
    tr.append(td);
    parts.body.replaceChildren(tr);
    if (error) console.error('KetPsi.UI: [kp-data-table] could not load rows.', error);
  }

  // ---- selection -----------------------------------------------------------------------------------------------

  #toggle(row: T, index: number, event?: MouseEvent | KeyboardEvent): void {
    const mode = this.#definition?.selection ?? 'single';
    if (mode === 'none') return;
    const key = this.#key(row);
    if (mode === 'single') {
      this.#selected = new Set(this.#selected.has(key) && event instanceof KeyboardEvent ? [] : [key]);
    } else if (event?.shiftKey && this.#anchor !== undefined) {
      const rows = this.pageRows;
      const [start, end] = [Math.min(this.#anchor, index), Math.max(this.#anchor, index)];
      for (let position = start; position <= end; position += 1) this.#selected.add(this.#key(rows[position]!));
    } else if (event instanceof MouseEvent && !(event.ctrlKey || event.metaKey) && !(event.target as Element).closest('[kp-data-table-select]')) {
      this.#selected = new Set([key]);
    } else if (this.#selected.has(key)) {
      this.#selected.delete(key);
    } else {
      this.#selected.add(key);
    }
    if (!event?.shiftKey) this.#anchor = index;
    this.#selectionChanged();
  }

  #selectionChanged(): void {
    const parts = this.#parts;
    if (!parts) return;
    for (const tr of parts.body.rows) {
      const row = this.#rowOf.get(tr);
      if (row === undefined) continue;
      const selected = this.#selected.has(this.#key(row));
      if (this.#definition?.selection !== 'none') tr.setAttribute('aria-selected', String(selected));
      const box = tr.querySelector<HTMLInputElement>('[kp-data-table-select]');
      if (box) box.checked = selected;
    }
    this.#updateSelectAll();
    this.#updateCommands();
    this.host.dispatchEvent(new CustomEvent('kp-selection-change', { bubbles: true, detail: { rows: this.selectedRows } }));
  }

  #updateSelectAll(): void {
    const box = this.#parts?.headRow.querySelector<HTMLInputElement>('[kp-data-table-select-all]');
    if (!box) return;
    const rows = this.rows;
    const count = rows.filter(row => this.#selected.has(this.#key(row))).length;
    box.checked = rows.length > 0 && count === rows.length;
    box.indeterminate = count > 0 && count < rows.length;
  }

  // ---- commands ------------------------------------------------------------------------------------------------

  /** `add` and `remove` buttons this table disabled because its definition was missing or not editable. */
  #lockedCommands = new WeakSet<HTMLButtonElement>();

  #commandTargets(): HTMLElement[] {
    const id = this.host.id;
    return id ? [...document.querySelectorAll<HTMLElement>(`[kp-for="${CSS.escape(id)}"]`)] : [];
  }

  #updateCommands(): void {
    const none = this.selectedRows.length === 0;
    for (const element of this.#commandTargets()) {
      const command = element.getAttribute('kp-table-command');
      const needs = element.hasAttribute('needs-selection') || (command === 'remove' && none && !this.currentRow);
      if (element.hasAttribute('needs-selection') || command === 'remove') {
        const disabled = element.hasAttribute('needs-selection') ? none : needs;
        if ('disabled' in element) (element as HTMLButtonElement).disabled = disabled;
        else element.setAttribute('aria-disabled', String(disabled));
      }
      if ((command === 'add' || command === 'remove') && 'disabled' in element) {
        const button = element as HTMLButtonElement;
        if (!this.#definition?.editable) {
          // Remember the buttons this table disabled, so it enables only those once an editable definition arrives.
          if (!button.disabled) this.#lockedCommands.add(button);
          button.disabled = true;
        } else if (this.#lockedCommands.delete(button) && command === 'add') {
          button.disabled = false;
        }
      }
    }
  }

  #onCommand(event: MouseEvent): void {
    const id = this.host.id;
    if (!id) return;
    const button = (event.target as Element).closest?.<HTMLElement>(`[kp-table-command][kp-for="${CSS.escape(id)}"]`);
    if (!button || button.matches(':disabled, [aria-disabled="true"]')) return;
    switch (button.getAttribute('kp-table-command')) {
      case 'export':
        this.exportExcel();
        break;
      case 'columns':
        this.chooseColumns(button);
        break;
      case 'add':
        this.addRow();
        break;
      case 'remove':
        void this.removeRows();
        break;
      case 'reload':
        void this.reload();
        break;
      default:
    }
  }

  // ---- events --------------------------------------------------------------------------------------------------

  #onClick(event: MouseEvent): void {
    const target = event.target as Element;
    if (this.#inDetail(target) || target.closest('[kp-data-table-editor]') || target.closest('[kp-data-table-resize]')) return;
    // A popup of the cell's editor (calendar, lookup list) is part of editing, not a click on a row.
    if (this.#editing && target.closest('[popover]')) return;
    const cell = target.closest<HTMLTableCellElement>('td, th');
    if (!cell || !this.host.contains(cell)) return;
    const tr = cell.parentElement as HTMLTableRowElement;

    if (target.matches('[kp-data-table-select-all]')) {
      const rows = this.rows;
      const all = rows.every(row => this.#selected.has(this.#key(row)));
      this.#selected = new Set(all ? [] : rows.map(row => this.#key(row)));
      this.#selectionChanged();
      return;
    }
    if (tr === this.#parts?.headRow) {
      const id = (cell as HTMLElement).dataset['column'];
      if (id) this.#cycleSort(id, event.shiftKey);
      return;
    }
    const row = this.#rowOf.get(tr);
    if (row === undefined || tr.parentElement !== this.#parts?.body) return;
    const index = this.#indexOfTr(tr);
    this.#focus = { section: 'body', row: index, column: cell.cellIndex };
    this.#updateTabStop();
    // A button or link of a custom cell does its own thing: the row isn't selected and the control keeps the focus.
    if (this.#customCellOf(target)) return;
    if (target.closest('[kp-data-table-expand]')) {
      this.#setExpanded(row, !this.#expanded.has(this.#key(row)));
      this.#focusCurrent();
      return;
    }
    if (target.closest('[kp-data-table-tree-toggle]')) {
      this.#setOpen(row, !this.#tree!.isOpen(row));
      this.#focusCurrent();
      return;
    }
    // A boolean cell of an editable table toggles; its checkbox was clicked or the cell around it.
    const column = this.#gridColumns()[cell.cellIndex];
    if (column?.kind === 'data' && this.#toggles(column.column) && this.#definition?.editable && this.#canEdit(column.column)) {
      if (target.matches('input[type="checkbox"]')) event.preventDefault();
      this.#setValue(row, column.id, !columnValue(column.column, row));
      this.#focusCurrent();
      return;
    }
    this.#toggle(row, index, event);
    if (!target.matches('input')) this.#focusCurrent();
  }

  #cycleSort(id: string, add: boolean): void {
    const column = this.#layout.find(id);
    if (!column || column.sortable !== true) return;
    const current = this.#sort.find(sort => sort.column === id)?.direction;
    const next = current === undefined ? 'ascending' : current === 'ascending' ? 'descending' : null;
    this.sortBy(id, next, add);
    this.#renderHead();
    this.#applyFrozen();
    this.#focusHeader(id);
  }

  #focusHeader(id: string): void {
    const index = this.#gridColumns().findIndex(column => column.kind === 'data' && column.id === id);
    if (index < 0) return;
    this.#focus = { section: 'head', row: 0, column: index };
    this.#focusCurrent();
  }

  #onFilterInput(event: Event): void {
    const control = event.target as HTMLInputElement | HTMLSelectElement;
    if (!control.matches('[kp-data-table-filter]') || this.#inDetail(control)) return;
    const id = control.dataset['column']!;
    if (control.value.trim()) this.#filterTexts.set(id, control.value);
    else this.#filterTexts.delete(id);
    this.#page = 1;
    this.#tree?.filtersChanged();
    this.#changedQuery(this.#isServer && event.type === 'input');
  }

  #onFocusIn(event: FocusEvent): void {
    this.#syncFocus(event.target as HTMLElement);
  }

  /** Makes the cell holding `target` the current one (focus or a key event tells where the user is). */
  #syncFocus(target: HTMLElement): void {
    const cell = target.closest<HTMLTableCellElement>('td, th');
    const tr = cell?.parentElement as HTMLTableRowElement | undefined;
    const parts = this.#parts;
    if (!cell || !tr || !parts || target.closest('[kp-data-table-editor]')) return;
    if (this.#inDetail(target)) {
      // The detail cell itself is part of the grid; what is inside it (buttons, a nested table) is its own.
      if (target !== cell || !tr.hasAttribute('kp-data-table-detail')) return;
      const owner = this.#indexOfTr(tr.previousElementSibling as HTMLTableRowElement | null);
      if (owner < 0) return;
      this.#focus = { section: 'body', row: owner, column: this.#focus.column, detail: true };
    } else if (tr.parentElement === parts.body && this.#rowOf.has(tr)) this.#focus = { section: 'body', row: this.#indexOfTr(tr), column: cell.cellIndex };
    else if (tr === parts.headRow) this.#focus = { section: 'head', row: 0, column: cell.cellIndex };
    else if (tr === parts.filterRow) this.#focus = { section: 'head', row: 1, column: cell.cellIndex };
    else return;
    this.#updateTabStop();
  }

  #onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Element | null;
    if (this.#editing && (!next || !this.#editing.cell.contains(next)) && !next?.closest('[popover]')) {
      // The editor's own popup (calendar, lookup list) is outside the cell but still part of editing.
      setTimeout(() => {
        const active = document.activeElement;
        if (this.#editing && !this.#editing.cell.contains(active) && !active?.closest('[popover]')) this.#commitEdit();
      });
    }
    if (next && (this.host.contains(next) || next.closest('[popover]'))) return;
    setTimeout(() => {
      const active = document.activeElement;
      if (this.host.contains(active) || active?.closest('[popover]')) return;
      this.#dropEmptyNewRows();
    });
  }

  #onContextMenu(event: MouseEvent): void {
    if (this.#inDetail(event.target as Element)) return;
    const tr = (event.target as Element).closest('tr');
    const row = tr ? this.#rowOf.get(tr) : undefined;
    if (!tr || row === undefined || !this.#parts) return;
    const index = this.#indexOfTr(tr);
    if (!this.#selected.has(this.#key(row))) this.#toggle(row, index);
    const cell = (event.target as Element).closest('td');
    this.#focus = { section: 'body', row: index, column: cell?.cellIndex ?? this.#focus.column };
    this.#focusCurrent();
  }

  #activate(row: T): void {
    this.host.dispatchEvent(new CustomEvent('kp-row-activate', { bubbles: true, detail: { row } }));
  }

  // ---- keyboard ------------------------------------------------------------------------------------------------

  #onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const origin = event.target as HTMLElement;
    // Keys inside a detail's content belong to it; only the detail cell itself moves around the grid.
    if (this.#inDetail(origin) && !origin.matches('[kp-data-table-detail] > td')) return;
    const custom = this.#customCellOf(origin);
    if (custom) {
      this.#onCustomCellKey(event, custom);
      return;
    }
    if (this.#editing) {
      this.#onEditorKey(event);
      return;
    }
    this.#syncFocus(event.target as HTMLElement);
    if (this.#onReorderKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (this.#onTreeKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (this.#onDetailKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (this.#runShortcut(event)) return;
    const target = event.target as HTMLElement;
    const inFilter = target.matches('[kp-data-table-filter]');
    if (inFilter && this.#onFilterKey(event, target as HTMLInputElement)) return;

    const columns = this.#gridColumns();
    const focus = this.#focus;
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';

    if (focus.section === 'head' && focus.row === 0 && this.#onHeaderKey(event, columns[focus.column], forward, backward)) return;

    let handled = true;
    switch (event.key) {
      case forward:
        this.#move(0, 1);
        break;
      case backward:
        this.#move(0, -1);
        break;
      case 'ArrowDown':
        this.#move(1, 0);
        break;
      case 'ArrowUp':
        this.#move(-1, 0);
        break;
      case 'Home':
        if (event.ctrlKey) this.#moveTo({ section: this.pageRows.length ? 'body' : 'head', row: 0, column: focus.column });
        else this.#moveTo({ ...focus, column: 0 });
        break;
      case 'End':
        if (event.ctrlKey) this.#moveTo({ section: 'body', row: Math.max(0, this.pageRows.length - 1), column: focus.column });
        else this.#moveTo({ ...focus, column: columns.length - 1 });
        break;
      case 'PageDown':
      case 'PageUp':
        if (this.#window && focus.section === 'body') {
          // A windowed page scrolls a screenful of rows (the page keys change page only when all rows are rendered).
          const step = this.#window.pageRows * (event.key === 'PageDown' ? 1 : -1);
          this.#moveTo({ section: 'body', row: Math.min(Math.max(0, focus.row + step), Math.max(0, this.pageRows.length - 1)), column: focus.column });
          break;
        }
        if (this.#pageSize === 0) {
          handled = false;
          break;
        }
        void this.goToPage(this.#page + (event.key === 'PageDown' ? 1 : -1)).then(() => this.#focusCurrent());
        break;
      case 'Enter':
      case 'F2':
        handled = this.#onEnter(event);
        break;
      case ' ':
        handled = this.#onSpace(event);
        break;
      case 'a':
        handled = (event.ctrlKey || event.metaKey) && this.#definition?.selection === 'multiple' && focus.section === 'body';
        if (handled) this.select(this.rows);
        break;
      default:
        handled = this.#typeToEdit(event);
    }
    if (handled) {
      event.preventDefault();
      event.stopPropagation(); // not also a kp-form's Enter navigation
    }
  }

  #onFilterKey(event: KeyboardEvent, input: HTMLInputElement | HTMLSelectElement): boolean {
    // Text keys edit the filter; only up and down leave it. Enter applies a pending server filter now.
    if (event.key === 'Enter') {
      clearTimeout(this.#filterTimer);
      if (this.#isServer) void this.#query();
      event.preventDefault();
      event.stopPropagation();
      return true;
    }
    if (event.key === 'Escape' && input.value) {
      input.value = '';
      this.setFilter(input.dataset['column']!, '');
      event.preventDefault();
      event.stopPropagation();
      return true;
    }
    if (input instanceof HTMLSelectElement && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.ctrlKey) return true;
    return ['ArrowLeft', 'ArrowRight', 'Home', 'End', ' '].includes(event.key) || (event.key.length === 1 && !event.ctrlKey);
  }

  #onHeaderKey(event: KeyboardEvent, column: GridColumn<T> | undefined, forward: string, backward: string): boolean {
    if (!column || column.kind !== 'data') return false;
    const direction = event.key === forward ? 1 : event.key === backward ? -1 : 0;
    if ((event.key === 'Enter' || event.key === ' ') && !event.ctrlKey) {
      this.#cycleSort(column.id, event.shiftKey);
    } else if (direction && event.ctrlKey && event.shiftKey) {
      this.#layout.step(column.id, direction as -1 | 1);
      this.#renderAll();
      this.#focusHeader(column.id);
    } else if (direction && event.altKey && event.shiftKey) {
      const th = this.#parts!.headRow.cells[this.#focus.column]!;
      this.#resize(column.id, (column.width ?? th.getBoundingClientRect().width) + direction * 16);
      this.#focusHeader(column.id);
    } else {
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  #onEnter(event: KeyboardEvent): boolean {
    const row = this.currentRow;
    if (row === undefined) return false;
    const column = this.#gridColumns()[this.#focus.column];
    if (this.#definition?.editable && column?.kind === 'data' && this.#canEdit(column.column)) {
      if (this.#toggles(column.column)) this.#setValue(row, column.id, !columnValue(column.column, row));
      else this.#startEdit();
      return true;
    }
    // Into the buttons and links of a custom cell; Escape comes back.
    const cell = this.#focusTarget();
    const control = cell && this.#customCells.has(cell) ? controlsIn(cell)[0] : undefined;
    if (control) {
      control.focus();
      return true;
    }
    if (event.key === 'Enter') {
      this.#activate(row);
      return true;
    }
    return false;
  }

  #onSpace(event: KeyboardEvent): boolean {
    const row = this.currentRow;
    if (row === undefined) return false;
    const column = this.#gridColumns()[this.#focus.column];
    if (this.#definition?.editable && column?.kind === 'data' && this.#toggles(column.column) && this.#canEdit(column.column)) {
      this.#setValue(row, column.id, !columnValue(column.column, row));
      return true;
    }
    this.#toggle(row, this.#focus.row, event);
    return true;
  }

  #typeToEdit(event: KeyboardEvent): boolean {
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || !this.#definition?.editable) return false;
    const column = this.#gridColumns()[this.#focus.column];
    if (this.currentRow === undefined || column?.kind !== 'data' || column.column.editor || column.column.type === 'boolean' || column.column.type === 'lookup' || !this.#canEdit(column.column)) return false;
    // The editor starts empty and gets focus now, so the key's character is typed into it.
    this.#startEdit(true);
    return false;
  }

  #runShortcut(event: KeyboardEvent): boolean {
    const definition = this.#definition;
    if (!definition) return false;
    const shortcuts: Record<string, (table: KpTableHandle<T>) => void> = {
      ...(definition.editable ? { Insert: table => table.addRow(), 'Ctrl+Delete': table => void table.removeRows(table.currentRow === undefined ? [] : [table.currentRow]) } : {}),
      ...(definition.shortcuts as Record<string, (table: KpTableHandle<T>) => void> | undefined),
    };
    for (const [keys, run] of Object.entries(shortcuts)) {
      if (!matchesShortcut(keys, event)) continue;
      event.preventDefault();
      event.stopPropagation();
      run(this);
      return true;
    }
    return false;
  }

  #move(rows: number, columns: number): void {
    const focus = this.#focus;
    const count = this.#gridColumns().length;
    let next = { ...focus, column: Math.min(Math.max(0, focus.column + columns), count - 1) };
    if (rows) {
      const filters = !this.#parts!.filterRow.hidden;
      // Rows in order: header, filter row, body rows.
      const order: { section: 'head' | 'body'; row: number; detail: boolean }[] = [
        { section: 'head', row: 0, detail: false },
        ...(filters ? [{ section: 'head' as const, row: 1, detail: false }] : []),
        ...this.pageRows.flatMap((item, row) => [
          { section: 'body' as const, row, detail: false },
          ...(this.#showsDetail(item) ? [{ section: 'body' as const, row, detail: true }] : []),
        ]),
      ];
      const at = order.findIndex(item => item.section === focus.section && item.row === focus.row && item.detail === Boolean(focus.detail));
      const target = order[Math.min(Math.max(0, at + rows), order.length - 1)]!;
      next = { ...next, ...target };
    }
    this.#moveTo(next);
  }

  #moveTo(focus: Focus): void {
    this.#focus = focus;
    this.#focusCurrent();
  }

  /** The element that takes focus for the current cell: the filter box, the select-all box, or the cell. */
  #focusTarget(): HTMLElement | undefined {
    const parts = this.#parts;
    if (!parts) return undefined;
    const { section, row, column, detail } = this.#focus;
    const tr = section === 'head' ? (row === 0 ? parts.headRow : parts.filterRow) : this.#trAt(row);
    if (detail) {
      const next = tr?.nextElementSibling;
      if (next?.matches('[kp-data-table-detail]')) return (next as HTMLTableRowElement).cells[0];
    }
    const cell = tr?.cells[column] ?? tr?.cells[0];
    if (!cell) return parts.headRow.cells[0];
    return cell.querySelector<HTMLElement>('[kp-data-table-filter], [kp-data-table-select-all]') ?? cell;
  }

  #focusCurrent(): void {
    // A row that is not rendered is scrolled in (and rendered) before it can take focus.
    if (this.#window && this.#focus.section === 'body') this.#window.scrollToIndex(this.#focus.row);
    this.#updateTabStop();
    this.#focusTarget()?.focus();
  }

  /** One Tab stop: the current cell (or its control) has tabindex 0, everything else -1. */
  #updateTabStop(): void {
    const parts = this.#parts;
    if (!parts) return;
    for (const element of this.host.querySelectorAll<HTMLElement>('[tabindex="0"]')) {
      if (!element.closest('[kp-data-table-editor]') && !this.#inDetail(element)) element.tabIndex = -1;
    }
    const target = this.#focusTarget();
    if (target) target.tabIndex = 0;
  }

  // ---- row details ---------------------------------------------------------------------------------------------

  /** The body rows that show data rows, in page order (detail rows sit between them). */
  #dataRows(): HTMLTableRowElement[] {
    const body = this.#parts?.body;
    return body ? [...body.rows].filter(tr => this.#rowOf.has(tr)) : [];
  }

  /** Whether `element` is inside the detail row of one of this table's rows (a nested table's are its own). */
  #inDetail(element: Element): boolean {
    const body = this.#parts?.body;
    for (let row = element.closest('[kp-data-table-detail]'); row; row = row.parentElement?.closest('[kp-data-table-detail]') ?? null) {
      if (row.parentElement === body) return true;
    }
    return false;
  }

  #hasDetail(row: T): boolean {
    const definition = this.#definition;
    return Boolean(definition?.detail) && (definition?.hasDetail?.(row) ?? true);
  }

  #showsDetail(row: T): boolean {
    return this.#expanded.has(this.#key(row)) && this.#hasDetail(row);
  }

  #expandButton(open: boolean): HTMLButtonElement {
    const { text } = getLocale();
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.setAttribute('kp-data-table-expand', '');
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? text.hideDetails : text.showDetails);
    return button;
  }

  /** The detail row of a data row: one cell across the table holding the detail's content. */
  #detailRow(row: T, span: number): HTMLTableRowElement {
    const key = this.#key(row);
    let entry = this.#details.get(key);
    if (entry?.row !== row) {
      this.#dropDetail(key);
      entry = this.#createDetail(row);
      this.#details.set(key, entry);
    }
    const tr = document.createElement('tr');
    tr.setAttribute('kp-data-table-detail', '');
    const td = document.createElement('td');
    td.setAttribute('role', 'gridcell');
    td.colSpan = Math.max(1, span);
    td.tabIndex = -1;
    td.append(entry.content);
    tr.append(td);
    return tr;
  }

  #createDetail(row: T): { row: T; content: HTMLElement; controller: AbortController } {
    const controller = new AbortController();
    const content = document.createElement('div');
    content.setAttribute('kp-data-table-detail-content', '');
    const { text } = getLocale();
    const fill = (value: KpTableDetailContent): void => {
      if (controller.signal.aborted) return;
      content.removeAttribute('aria-busy');
      content.replaceChildren(...(value === null || value === undefined ? [] : [value]));
    };
    const fail = (error: unknown): void => {
      if (controller.signal.aborted) return;
      content.removeAttribute('aria-busy');
      content.setAttribute('data-error', '');
      content.textContent = text.loadFailed;
      console.error('KetPsi.UI: [kp-data-table] could not show a row detail.', error);
    };
    try {
      const result = this.#definition!.detail!(row, { signal: controller.signal });
      if (result instanceof Promise) {
        content.setAttribute('aria-busy', 'true');
        content.textContent = text.loading;
        result.then(fill, fail);
      } else {
        fill(result);
      }
    } catch (error) {
      fail(error);
    }
    return { row, content, controller };
  }

  #dropDetail(key: unknown): void {
    this.#details.get(key)?.controller.abort();
    this.#details.delete(key);
  }

  #dropDetails(): void {
    for (const key of [...this.#details.keys()]) this.#dropDetail(key);
  }

  /** Opens or closes a row's detail; a row on the page changes in place, without rendering the others again. */
  #setExpanded(row: T, open: boolean): void {
    const key = this.#key(row);
    if (open === this.#expanded.has(key) || (open && !this.#hasDetail(row))) return;
    if (open && this.#definition?.detailMode === 'single') {
      for (const other of this.expandedRows) if (this.#key(other) !== key) this.#setExpanded(other, false);
      this.#expanded.clear();
    }
    if (open) this.#expanded.add(key);
    else this.#expanded.delete(key);

    // The first detail opening (or the last one closing) changes whether rows can be windowed.
    if (this.#wantsWindow(this.pageRows.length) !== (this.#window !== undefined)) {
      const hadFocus = this.host.contains(document.activeElement);
      this.#renderBody();
      if (hadFocus) this.#focusCurrent();
      this.host.dispatchEvent(new CustomEvent(open ? 'kp-row-expand' : 'kp-row-collapse', { bubbles: true, detail: { row } }));
      return;
    }
    const index = this.pageRows.indexOf(row);
    const tr = index < 0 ? undefined : this.#trAt(index);
    if (tr) {
      const next = tr.nextElementSibling;
      if (next?.matches('[kp-data-table-detail]')) next.remove();
      if (open) tr.after(this.#detailRow(row, this.#gridColumns().length));
      else this.#dropDetail(key);
      const button = tr.querySelector('[kp-data-table-expand]');
      button?.replaceWith(this.#expandButton(open));
      // The detail now stands between this row and the next one (or no longer does): their merged cells change.
      this.#updateMerges(index);
      this.#updateMerges(index + 1);
      if (!open && this.#focus.section === 'body' && this.#focus.row === index && this.#focus.detail) {
        this.#focus = { ...this.#focus, detail: false };
        if (this.host.contains(document.activeElement) || document.activeElement === document.body) this.#focusCurrent();
      }
      this.#updateTabStop();
    } else if (!open) {
      this.#dropDetail(key);
    }
    this.host.dispatchEvent(new CustomEvent(open ? 'kp-row-expand' : 'kp-row-collapse', { bubbles: true, detail: { row } }));
  }

  /**
   * The keys of details: Enter or Space on the expand column, and Alt+Down / Alt+Up on a row, open and close it. On
   * the detail cell only moving around is left; it doesn't select, edit or activate its row.
   */
  /**
   * A tree table's keys, on a body row: Alt+↓ / Alt+↑ open and close a parent row (when the table has no row details,
   * which use those keys). On the tree column, the forward arrow opens a closed parent and the backward arrow closes an
   * open one, or goes to the parent row; elsewhere the arrows move between cells as usual.
   */
  #onTreeKey(event: KeyboardEvent): boolean {
    const tree = this.#tree;
    const focus = this.#focus;
    const row = this.currentRow;
    if (!tree || focus.section !== 'body' || focus.detail || row === undefined || event.ctrlKey || event.metaKey || event.shiftKey) return false;
    const parent = tree.hasChildren(row);
    if (event.altKey) {
      if (this.#definition?.detail || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return false;
      if (parent) this.#setOpen(row, event.key === 'ArrowDown');
      return true;
    }
    const columns = this.#gridColumns();
    const column = columns[focus.column];
    if (column?.kind !== 'data' || column.id !== this.#treeColumnId(columns)) return false;
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === forward && parent && !tree.isOpen(row)) {
      this.#setOpen(row, true);
      return true;
    }
    if (event.key === backward) {
      if (parent && tree.isOpen(row)) {
        this.#setOpen(row, false);
        return true;
      }
      const up = tree.nodeOf(row)?.parent?.item;
      const index = up === undefined ? -1 : this.pageRows.indexOf(up);
      if (index >= 0) {
        this.#moveTo({ section: 'body', row: index, column: focus.column });
        return true;
      }
    }
    return false;
  }

  #onDetailKey(event: KeyboardEvent): boolean {
    const focus = this.#focus;
    const row = this.currentRow;
    if (focus.section !== 'body' || row === undefined || !this.#definition?.detail) return false;
    if (event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      const open = event.key === 'ArrowDown';
      if (open !== this.#expanded.has(this.#key(row))) this.#setExpanded(row, open);
      if (!open) this.#moveTo({ ...this.#focus, detail: false });
      return true;
    }
    const column = this.#gridColumns()[focus.column];
    if (!focus.detail && column?.kind === 'expand' && (event.key === 'Enter' || event.key === ' ') && !event.ctrlKey && !event.metaKey) {
      this.#setExpanded(row, !this.#expanded.has(this.#key(row)));
      return true;
    }
    // On the detail cell, other keys do nothing for the row: no selecting, editing or activating it. Shortcuts with
    // Ctrl and moving around still work.
    const moves = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Tab'];
    return Boolean(focus.detail) && !moves.includes(event.key) && !event.ctrlKey && !event.metaKey;
  }

  // ---- editing -------------------------------------------------------------------------------------------------

  #canEdit(column: KpColumn<T>): boolean {
    return Boolean(column.field) && column.editable !== false;
  }

  /** A boolean cell without an editor of its own toggles in place instead of opening an editor. */
  #toggles(column: KpColumn<T>): boolean {
    return column.type === 'boolean' && !column.editor;
  }

  #startEdit(empty = false): void {
    const row = this.currentRow;
    const column = this.#gridColumns()[this.#focus.column];
    const cell = this.#focus.detail ? undefined : this.#trAt(this.#focus.row)?.cells[this.#focus.column];
    if (row === undefined || !cell || column?.kind !== 'data' || !this.#canEdit(column.column)) return;
    this.#commitEdit();
    const stop = new AbortController();
    const value = empty ? null : columnValue(column.column, row);
    const custom = column.column.editor?.create({ row, column: column.column, value, signal: stop.signal });
    let editing: Editing<T>;
    if (custom) {
      custom.element.setAttribute('kp-data-table-editor', '');
      cell.replaceChildren(custom.element);
      cell.setAttribute('data-editing', '');
      custom.attached?.();
      editing = { row, id: column.id, cell, editor: custom.element, read: () => custom.value(), custom: true, dirty: false, stop };
    } else {
      const editor = createEditor(column.column, column.column.title);
      cell.replaceChildren(editor);
      cell.setAttribute('data-editing', '');
      fillEditor(editor, column.column, value);
      editing = { row, id: column.id, cell, editor, read: () => readEditor(editor), custom: false, dirty: empty, stop };
    }
    for (const type of ['input', 'change']) cell.addEventListener(type, () => (editing.dirty = true), { signal: stop.signal });
    this.#editing = editing;
    // A popup of the editor (calendar, list) can sit in the body, outside the table: leaving it for somewhere else ends editing too.
    document.addEventListener(
      'focusout',
      event => {
        const target = event.target as Element;
        if (target.closest?.('[popover]') && !this.host.contains(target)) this.#onFocusOut(event);
      },
      { signal: stop.signal },
    );
    if (custom) {
      if (custom.focus) custom.focus();
      else focusFirst(custom.element);
      return;
    }
    // A searchable lookup shows a button in place of its select: focus that.
    const focusable = cell.querySelector<HTMLElement>('[kp-lookup-trigger]') ?? editing.editor;
    focusable.focus();
    if (editing.editor instanceof HTMLInputElement && !empty) editing.editor.select();
  }

  #onEditorKey(event: KeyboardEvent): void {
    const editing = this.#editing!;
    if (!editing.cell.contains(event.target as Node)) return;
    switch (event.key) {
      case 'Enter': {
        event.preventDefault();
        event.stopPropagation();
        this.#commitEdit();
        this.#editNext();
        break;
      }
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        this.#cancelEdit();
        this.#focusCurrent();
        break;
      case 'Tab':
        // Save, then let the browser move on from the cell (out of the grid).
        this.#commitEdit();
        this.#focusTarget()?.focus();
        break;
      default:
    }
  }

  /** After Enter: the next editable cell to the end of the row, then the next row; after the last row, a new row. */
  #editNext(): void {
    const columns = this.#gridColumns();
    const editable = (index: number) => {
      const column = columns[index];
      return column?.kind === 'data' && this.#canEdit(column.column) && !this.#toggles(column.column);
    };
    let { row, column } = this.#focus;
    for (;;) {
      column += 1;
      if (column >= columns.length) {
        column = -1;
        row += 1;
        if (row >= this.pageRows.length) {
          this.addRow();
          return;
        }
        continue;
      }
      if (editable(column)) break;
    }
    this.#focus = { section: 'body', row, column };
    this.#focusCurrent();
    this.#startEdit();
  }

  #commitEdit(): void {
    const editing = this.#editing;
    if (!editing) return;
    this.#editing = undefined;
    editing.stop.abort();
    editing.cell.removeAttribute('data-editing');
    if (editing.dirty || editing.custom) this.#setValue(editing.row, editing.id, editing.read());
    else this.refreshRow(editing.row);
  }

  #cancelEdit(): void {
    const editing = this.#editing;
    if (!editing) return;
    this.#editing = undefined;
    editing.stop.abort();
    editing.cell.removeAttribute('data-editing');
    this.refreshRow(editing.row);
  }

  #setValue(row: T, id: string, value: unknown): void {
    const column = this.#layout.find(id);
    if (!column?.field) return;
    // A merged cell shows one value for its rows, so a new value goes to all of them.
    const rows = column.merge ? this.#mergeGroup(column, row) : [row];
    for (const each of rows) {
      const oldValue = columnValue(column, each);
      if (sameValue(oldValue, value)) continue;
      (each as Record<string, unknown>)[column.field] = value;
      if (this.statusOf(each) === 'unchanged') this.#status.set(each as object, 'changed');
      this.#touched.add(each as object);
      const change: KpCellChange<T> = { row: each, column: id, value, oldValue };
      this.host.dispatchEvent(new CustomEvent('kp-cell-change', { bubbles: true, detail: change }));
    }
    const focused = this.#focus;
    for (const each of rows) this.refreshRow(each);
    // Re-rendering replaced the cell: put focus back on it unless the user already moved on.
    if (this.host.contains(document.activeElement) || document.activeElement === document.body) {
      this.#focus = focused;
      if (!this.#editing) this.#focusCurrent();
    }
  }

  /** The column merges `row` into the cell of `previous` on the shown page (not in tree tables or windowed pages). */
  #mergesWith(column: KpColumn<T>, previous: T | undefined, row: T | undefined): boolean {
    if (!column.merge || previous === undefined || row === undefined || this.#tree || this.#window) return false;
    // An open detail under the previous row stands between them.
    if (this.#expanded.has(this.#key(previous))) return false;
    return joins(column, previous, row);
  }

  /** Sets the merged-cell marks of the row at `index` on the shown page from its neighbours, without drawing it again. */
  #updateMerges(index: number): void {
    const page = this.pageRows;
    const tr = index < 0 || index >= page.length ? undefined : this.#trAt(index);
    if (!tr) return;
    this.#gridColumns().forEach((column, position) => {
      const td = tr.cells[position];
      if (column.kind !== 'data' || !column.column.merge || !td) return;
      td.toggleAttribute('data-merged', this.#mergesWith(column.column, page[index - 1], page[index]));
      td.toggleAttribute('data-merge-next', this.#mergesWith(column.column, page[index], page[index + 1]));
    });
  }

  /** The rows of the shown page that share `row`'s merged cell in `column`, top to bottom. */
  #mergeGroup(column: KpColumn<T>, row: T): T[] {
    const page = this.pageRows;
    const index = page.indexOf(row);
    if (index < 0) return [row];
    let start = index;
    let end = index;
    while (start > 0 && this.#mergesWith(column, page[start - 1], page[start])) start--;
    while (end < page.length - 1 && this.#mergesWith(column, page[end], page[end + 1])) end++;
    return page.slice(start, end + 1);
  }

  /** New rows the user left empty go away when focus leaves the table (like the old grids did). */
  #dropEmptyNewRows(): void {
    const definition = this.#definition;
    if (!definition?.editable) return;
    this.#commitEdit();
    const pool = this.#isServer ? this.#serverRows : this.#source;
    const empty = pool.filter(row => this.statusOf(row) === 'new' && !this.#touched.has(row as object));
    if (!empty.length) return;
    for (const row of empty) pool.splice(pool.indexOf(row), 1);
    this.#refresh();
  }

  // ---- row reorder ---------------------------------------------------------------------------------------------

  /** The drag handle of a row: disabled (and saying why) while the table can't be reordered. */
  #rowHandle(): HTMLElement {
    const { text } = getLocale();
    const handle = document.createElement('span');
    handle.setAttribute('kp-data-table-handle', '');
    handle.setAttribute('role', 'button');
    handle.setAttribute('aria-label', text.moveRow);
    if (this.canReorder) {
      handle.setAttribute('draggable', 'true');
      handle.title = text.moveRow;
    } else {
      handle.setAttribute('aria-disabled', 'true');
      handle.title = text.moveRowDisabled;
    }
    return handle;
  }

  /** Alt+Shift+Up / Down move the current row by one place, Alt+Shift+Home / End to the first and last place. */
  #onReorderKey(event: KeyboardEvent): boolean {
    const focus = this.#focus;
    if (!this.#hasHandle || !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey || focus.section !== 'body' || focus.detail) return false;
    const row = this.currentRow;
    const rows = this.#view;
    const index = row === undefined ? -1 : rows.indexOf(row);
    const to = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: rows.length - 1 }[event.key];
    if (to === undefined || row === undefined || index < 0) return false;
    this.moveRow(row, to);
    return true;
  }

  #listenToRowDrag(): void {
    const options = { signal: this.signal };
    const body = this.#parts!.body;
    const rowOf = (target: EventTarget | null): HTMLTableRowElement | undefined => {
      const tr = target instanceof Element ? target.closest('tr') : null;
      return tr && tr.parentElement === body && this.#rowOf.has(tr) ? tr : undefined;
    };
    const after = (event: MouseEvent, tr: HTMLTableRowElement): boolean => {
      const box = tr.getBoundingClientRect();
      return event.clientY > box.top + box.height / 2;
    };
    body.addEventListener(
      'dragstart',
      event => {
        const handle = (event.target as Element).closest?.('[kp-data-table-handle]');
        const tr = handle ? rowOf(handle) : undefined;
        if (!handle || !tr) return;
        if (!this.canReorder) {
          event.preventDefault();
          return;
        }
        this.#dragging = { row: this.#rowOf.get(tr)!, tr };
        tr.setAttribute('data-dragging', '');
        // The dragged row is the current one, so windowing keeps it rendered while the list scrolls.
        this.#focus = { section: 'body', row: this.#indexOfTr(tr), column: this.#focus.column };
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('application/x-kp-row', this.#rowLabel(this.#dragging.row)); // Firefox starts a drag only with data
          event.dataTransfer.setDragImage?.(tr, 0, 0);
        }
      },
      options,
    );
    body.addEventListener(
      'dragover',
      event => {
        const tr = rowOf(event.target);
        if (!this.#dragging || !tr) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
        this.#clearDropMarks();
        if (tr !== this.#dragging.tr) tr.setAttribute(after(event, tr) ? 'data-drop-after' : 'data-drop-before', '');
      },
      options,
    );
    body.addEventListener('dragleave', event => !body.contains(event.relatedTarget as Node | null) && this.#clearDropMarks(), options);
    body.addEventListener(
      'drop',
      event => {
        const dragging = this.#dragging;
        const tr = rowOf(event.target);
        if (!dragging || !tr) return;
        event.preventDefault();
        const below = after(event, tr);
        this.#endRowDrag();
        const target = this.#rowOf.get(tr)!;
        if (target === dragging.row) return;
        const rows = this.#view;
        const place = rows.indexOf(target) + (below ? 1 : 0);
        this.moveRow(dragging.row, rows.indexOf(dragging.row) < place ? place - 1 : place);
      },
      options,
    );
    body.addEventListener('dragend', () => this.#endRowDrag(), options);
  }

  #clearDropMarks(): void {
    for (const tr of this.#parts?.body.querySelectorAll('[data-drop-before], [data-drop-after]') ?? []) {
      tr.removeAttribute('data-drop-before');
      tr.removeAttribute('data-drop-after');
    }
  }

  #endRowDrag(): void {
    this.#dragging?.tr.removeAttribute('data-dragging');
    this.#dragging = undefined;
    this.#clearDropMarks();
  }

  // ---- resize and reorder -------------------------------------------------------------------------------------

  #resize(id: string, width: number): void {
    // From the first resize on, every column has a width, so the table uses a fixed layout that follows them.
    const parts = this.#parts!;
    for (const th of parts.headRow.cells) {
      const other = th.dataset['column'];
      if (other && other !== id && this.#layout.visible.find(column => column.id === other)?.width === undefined) {
        this.#layout.setWidth(other, th.getBoundingClientRect().width || MIN_COLUMN_WIDTH * 2);
      }
    }
    this.#layout.setWidth(id, width);
    this.#renderHead();
    this.#applyFrozen();
  }

  #listenToHeaderDrag(): void {
    const options = { signal: this.signal };
    const head = this.#parts!.headRow;
    head.addEventListener(
      'pointerdown',
      event => {
        const handle = (event.target as Element).closest('[kp-data-table-resize]');
        const th = handle?.closest('th');
        const id = th?.dataset['column'];
        if (!handle || !th || !id) return;
        event.preventDefault();
        const rtl = getComputedStyle(this.host).direction === 'rtl';
        const startX = event.clientX;
        const startWidth = th.getBoundingClientRect().width;
        const col = this.#parts!.colgroup.children[th.cellIndex] as HTMLElement | undefined;
        const moving = new AbortController();
        const width = (x: number) => Math.max(MIN_COLUMN_WIDTH, startWidth + (rtl ? startX - x : x - startX));
        addEventListener('pointermove', move => col && (col.style.inlineSize = `${width(move.clientX)}px`), { signal: moving.signal });
        addEventListener(
          'pointerup',
          up => {
            moving.abort();
            this.#resize(id, width(up.clientX));
          },
          { signal: moving.signal },
        );
      },
      options,
    );
    head.addEventListener(
      'dragstart',
      event => {
        const id = (event.target as HTMLElement).dataset?.['column'];
        if (!id || !event.dataTransfer) return;
        event.dataTransfer.setData('application/x-kp-column', id);
        event.dataTransfer.effectAllowed = 'move';
      },
      options,
    );
    head.addEventListener(
      'dragover',
      event => {
        if (event.dataTransfer?.types.includes('application/x-kp-column') && (event.target as Element).closest('th[data-column]')) event.preventDefault();
      },
      options,
    );
    head.addEventListener(
      'drop',
      event => {
        const id = event.dataTransfer?.getData('application/x-kp-column');
        const th = (event.target as Element).closest<HTMLTableCellElement>('th[data-column]');
        if (!id || !th) return;
        event.preventDefault();
        // Dropped on the start half: before that column; on the end half: after it.
        const box = th.getBoundingClientRect();
        const rtl = getComputedStyle(this.host).direction === 'rtl';
        const startHalf = rtl ? event.clientX > box.left + box.width / 2 : event.clientX < box.left + box.width / 2;
        const visible = this.#layout.visible.map(column => column.id);
        const before = startHalf ? th.dataset['column'] : visible[visible.indexOf(th.dataset['column']!) + 1];
        this.#layout.move(id, before);
        this.#renderAll();
      },
      options,
    );
  }
}

interface Parts {
  readonly frame: HTMLElement;
  readonly scroller: HTMLElement;
  readonly footer: HTMLElement;
  /** A live region (in the footer): tells screen readers where a moved row went. */
  readonly status: HTMLElement;
  readonly colgroup: HTMLTableColElement;
  readonly head: HTMLTableSectionElement;
  readonly headRow: HTMLTableRowElement;
  readonly filterRow: HTMLTableRowElement;
  readonly body: HTMLTableSectionElement;
  readonly foot: HTMLTableSectionElement;
  readonly sizeText: HTMLElement;
  readonly sizeSelect: HTMLSelectElement;
  readonly range: HTMLElement;
  readonly pager: HTMLElement;
}

/** What a user can focus or click in a custom cell. */
const CONTROLS = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';

/** The usable controls a column's `render` put in a cell, not the open/close button of a tree row. */
function controlsIn(cell: HTMLElement): HTMLElement[] {
  return [...cell.querySelectorAll<HTMLElement>(CONTROLS)].filter(control => !control.matches(':disabled, [kp-data-table-tree-toggle]') && !control.closest('[hidden], [popover]'));
}

/** Focuses the first control inside a custom editor's element (or the element itself when it is one). */
function focusFirst(element: HTMLElement): void {
  const selector = '[kp-lookup-trigger], input:not([type="hidden"]), select, textarea, button, [tabindex]:not([tabindex="-1"])';
  (element.matches(selector) ? element : (element.querySelector<HTMLElement>(selector) ?? element)).focus();
}

/**
 * The `text-align` of the column's values. Numbers and dates read left to right in every language (۱٬۲۵۰٫۵,
 * ۱۴۰۳/۰۵/۱۲), so they line up on the left on RTL pages too, like the kp-number and kp-date inputs.
 */
function alignOf<T>(column: KpColumn<T>): string {
  if (column.align) return column.align;
  if (column.type === 'number' || column.type === 'date' || (column.dir === 'ltr' && column.type !== 'boolean')) return 'left';
  if (column.type === 'boolean') return 'center';
  return 'start';
}

/** `row` belongs to the same merged cell as `previous` in this column: by its `merge` function, or an equal, non-empty value. */
function joins<T>(column: KpColumn<T>, previous: T, row: T): boolean {
  const merge = column.merge;
  if (!merge) return false;
  if (typeof merge === 'function') return merge(previous, row);
  const value = columnValue(column, row);
  return value !== null && value !== undefined && value !== '' && sameValue(columnValue(column, previous), value);
}

/** The column has a filter box. */
function hasFilter<T>(column: KpColumn<T>): boolean {
  return column.filter !== undefined && column.filter !== false;
}

/**
 * The title's `text-align`. Titles are text, so they follow the page direction (`start`), also over numbers and dates,
 * whose values sit on the left. A boolean column's title stays centered over its checkboxes; a set `align` wins.
 */
function titleAlignOf<T>(column: KpColumn<T>): string {
  if (column.align) return column.align;
  if (column.type === 'boolean') return 'center';
  return 'start';
}

function sameValue(left: unknown, right: unknown): boolean {
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime();
  const empty = (value: unknown) => value === null || value === undefined || value === '';
  if (empty(left) && empty(right)) return true;
  return left === right;
}

/** `Ctrl+Shift+E`, `Delete`, `F2`: modifiers must match exactly (Ctrl also matches ⌘ on macOS). */
export function matchesShortcut(keys: string, event: KeyboardEvent): boolean {
  const parts = keys.split('+').map(part => part.trim().toLowerCase());
  const key = parts.pop() ?? '';
  const wants = (name: string) => parts.includes(name);
  const ctrl = event.ctrlKey || event.metaKey;
  if (wants('ctrl') !== ctrl || wants('alt') !== event.altKey || wants('shift') !== event.shiftKey) return false;
  const pressed = event.key.toLowerCase();
  return pressed === key || (key === 'space' && pressed === ' ') || (key === 'del' && pressed === 'delete') || (key === 'ins' && pressed === 'insert');
}
