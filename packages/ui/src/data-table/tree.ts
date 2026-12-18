import {
  buildLookupTree,
  columnTotal,
  lookupDescendants,
  lookupTreeRows,
  type KpAnyTable,
  type KpColumn,
  type KpLookupTree,
  type KpLookupTreeNode,
  type KpLookupTreeRow,
} from '@ketpsi-net/ui-core';

/** Whether a table definition makes a tree table (`parent` or `children`). */
export function isTreeTable(definition: KpAnyTable | undefined): boolean {
  return typeof definition?.parent === 'function' || typeof definition?.children === 'function';
}

/** What a tree table shows now: the rows in tree order (all, and the visible ones) and each visible row's place. */
export interface TreeView<T> {
  /** Every row that matches the filters (or all), with the ancestors of matches, in tree order. */
  readonly rows: T[];
  /** The rows to draw: children only under open parents. */
  readonly visible: T[];
  /** Level, set size, position and open state of each visible row. */
  readonly places: Map<T, KpLookupTreeRow<T>>;
}

/**
 * The tree logic of `kp-data-table` with `parent` or `children` in its definition: builds the tree from the rows,
 * sorts siblings among themselves, keeps matching rows with their ancestors, and remembers which parents are open.
 */
export class TableTree<T> {
  /** Rows without a `key`: an id per row object, so nested rows can be told apart. */
  #ids = new WeakMap<object, string>();
  #nextId = 0;
  /** Parents whose open state differs from the default (`expandAll`). */
  #toggled = new Set<string>();
  /** While filtering: the ancestors of matches are open, except these, which the user closed. */
  #closedWhileFiltering = new Set<string>();
  #filtering = false;
  /** The tree of all rows, rebuilt when the rows change; parents and children by key. */
  #full: KpLookupTree<T> | undefined;
  /** Rollup values by row and column, cleared with the tree. */
  #rollups = new Map<T, Map<KpColumn<T>, unknown>>();

  constructor(readonly definition: KpAnyTable) {}

  get expandAll(): boolean {
    return Boolean(this.definition.expandAll);
  }

  /** The key of a row as text: `key(row)`, or an id per row object. */
  keyOf(row: T): string {
    const key = this.definition.key;
    if (key) return String(key(row));
    if (row !== null && typeof row === 'object') {
      let id = this.#ids.get(row);
      if (id === undefined) {
        id = `#${(this.#nextId += 1)}`;
        this.#ids.set(row, id);
      }
      return id;
    }
    return String(row);
  }

  /** Reads the rows (nested ones included) into a tree. Returns every row, in tree order. */
  load(source: readonly T[]): readonly T[] {
    const definition = this.definition;
    this.#full = buildLookupTree<T>(source, {
      value: row => this.keyOf(row as T),
      ...(definition.parent ? { parent: (row: unknown) => definition.parent!(row) } : {}),
      ...(definition.children ? { children: (row: unknown) => definition.children!(row) as readonly T[] } : {}),
    });
    this.#rollups.clear();
    return this.#full!.items;
  }

  /** The node of a row in the tree of all rows. */
  nodeOf(row: T): KpLookupTreeNode<T> | undefined {
    return this.#full?.nodes.get(this.keyOf(row));
  }

  /** Whether a row has rows under it (whatever the filters). */
  hasChildren(row: T): boolean {
    return (this.nodeOf(row)?.children.length ?? 0) > 0;
  }

  isOpen(row: T): boolean {
    const key = this.keyOf(row);
    if (this.#filtering) return !this.#closedWhileFiltering.has(key);
    return this.expandAll !== this.#toggled.has(key);
  }

  setOpen(row: T, open: boolean): void {
    const key = this.keyOf(row);
    if (this.#filtering) {
      if (open) this.#closedWhileFiltering.delete(key);
      else this.#closedWhileFiltering.add(key);
      return;
    }
    if (open === this.expandAll) this.#toggled.delete(key);
    else this.#toggled.add(key);
  }

  /** Every parent open (`true`) or closed. */
  setAllOpen(open: boolean): void {
    if (this.#filtering) {
      this.#closedWhileFiltering.clear();
      if (!open && this.#full) for (const node of this.#full.nodes.values()) if (node.children.length) this.#closedWhileFiltering.add(node.key);
      return;
    }
    this.#toggled.clear();
    if (open === this.expandAll || !this.#full) return;
    for (const node of this.#full.nodes.values()) if (node.children.length) this.#toggled.add(node.key);
  }

  /** The filters changed: parents closed during the old filter open again. */
  filtersChanged(): void {
    this.#closedWhileFiltering.clear();
  }

  /**
   * What to show. `ordered` holds the rows in the order to show siblings (sorted), `matches` the keys of the rows that
   * pass the filters (`null` without filters): those rows show with their ancestors, which are then open.
   */
  view(ordered: readonly T[], matches: ReadonlySet<string> | null): TreeView<T> {
    this.#filtering = matches !== null;
    const tree = buildLookupTree<T>(ordered, {
      value: row => this.keyOf(row as T),
      parent: row => this.nodeOf(row as T)?.parent?.key ?? null,
    });
    const allOpen = new Set<string>();
    const open = new Set<string>();
    for (const node of tree.nodes.values()) {
      if (!node.children.length) continue;
      allOpen.add(node.key);
      if (this.isOpen(node.item)) open.add(node.key);
    }
    const rows = lookupTreeRows(tree, { expanded: allOpen, matches }).map(row => row.node.item);
    const visibleRows = lookupTreeRows(tree, matches ? { expanded: open, matches, collapsed: this.#closedWhileFiltering } : { expanded: open });
    return { rows, visible: visibleRows.map(row => row.node.item), places: new Map(visibleRows.map(row => [row.node.item, row])) };
  }

  /** The rows that have no rows under them, for the footer totals (parents would count their children twice). */
  leaves(rows: readonly T[]): T[] {
    return rows.filter(row => !this.hasChildren(row));
  }

  /** A parent row's rollup for a column: the column's `rollup` over the leaves under it. */
  rollup(column: KpColumn<T>, row: T): unknown {
    const node = this.nodeOf(row);
    if (!column.rollup || !node?.children.length) return undefined;
    let byColumn = this.#rollups.get(row);
    if (!byColumn) this.#rollups.set(row, (byColumn = new Map()));
    if (!byColumn.has(column)) {
      const leaves = lookupDescendants(node).filter(descendant => !descendant.children.length).map(descendant => descendant.item);
      byColumn.set(column, columnTotal({ ...column, total: column.rollup }, leaves));
    }
    return byColumn.get(column);
  }

  /** Rows were edited: rollups are computed again. */
  changed(): void {
    this.#rollups.clear();
  }
}
