import { columnId, type KpColumn } from '@ketpsi-net/ui-core';

/** A column of the definition with its id and the user's layout choices applied. */
export interface LayoutColumn<T> {
  readonly id: string;
  readonly column: KpColumn<T>;
  readonly visible: boolean;
  /** CSS pixels, or `undefined` for the browser's choice. */
  readonly width: number | undefined;
}

interface SavedLayout {
  readonly order?: readonly string[];
  readonly hidden?: readonly string[];
  readonly widths?: Readonly<Record<string, number>>;
}

export const MIN_COLUMN_WIDTH = 48;

/**
 * The user's column order, visibility and widths, starting from the definition and kept in `localStorage` when the
 * definition has `persist`. Saved ids that no longer exist are ignored; new columns go where the definition puts them.
 */
export class ColumnLayout<T> {
  readonly #columns: readonly { readonly id: string; readonly column: KpColumn<T> }[];
  readonly #storageKey: string | undefined;
  #order: string[];
  #hidden: Set<string>;
  #widths: Map<string, number>;

  constructor(columns: readonly KpColumn<T>[], persist?: string) {
    this.#columns = columns.map((column, index) => ({ id: columnId(column, index), column }));
    this.#storageKey = persist ? `kp-table:${persist}` : undefined;
    const saved = this.#read();
    const ids = this.#columns.map(entry => entry.id);
    const savedOrder = (saved.order ?? []).filter(id => ids.includes(id));
    // Columns missing from the saved order (new ones) keep their place after the column before them.
    this.#order = [...savedOrder];
    ids.forEach((id, index) => {
      if (this.#order.includes(id)) return;
      const before = ids[index - 1];
      const at = before === undefined ? 0 : this.#order.indexOf(before) + 1;
      this.#order.splice(at, 0, id);
    });
    this.#hidden = new Set(saved.hidden ? saved.hidden.filter(id => ids.includes(id) && !this.#locked(id)) : this.#columns.filter(entry => entry.column.hidden).map(entry => entry.id));
    this.#widths = new Map(Object.entries(saved.widths ?? {}).filter(([id, width]) => ids.includes(id) && Number.isFinite(width)));
  }

  /** All columns in the user's order, hidden ones included. */
  get all(): LayoutColumn<T>[] {
    return this.#order.map(id => {
      const { column } = this.#columns.find(entry => entry.id === id)!;
      return { id, column, visible: !this.#hidden.has(id), width: this.#widths.get(id) ?? column.width };
    });
  }

  get visible(): LayoutColumn<T>[] {
    return this.all.filter(column => column.visible);
  }

  find(id: string): KpColumn<T> | undefined {
    return this.#columns.find(entry => entry.id === id)?.column;
  }

  setVisible(id: string, visible: boolean): void {
    if (this.#locked(id)) return;
    // Keep at least one column.
    if (!visible && this.visible.length <= 1) return;
    if (visible) this.#hidden.delete(id);
    else this.#hidden.add(id);
    this.#save();
  }

  setWidth(id: string, width: number): void {
    if (this.#locked(id)) return;
    this.#widths.set(id, Math.max(MIN_COLUMN_WIDTH, Math.round(width)));
    this.#save();
  }

  /** Moves a column to just before `before` (or to the end). Locked columns don't move and others don't pass them. */
  move(id: string, before: string | undefined): void {
    if (this.#locked(id) || id === before) return;
    const order = this.#order.filter(item => item !== id);
    let at = before === undefined ? order.length : order.indexOf(before);
    if (at < 0) return;
    const firstMovable = order.findIndex(item => !this.#locked(item));
    if (firstMovable >= 0 && at < firstMovable) at = firstMovable;
    order.splice(at, 0, id);
    this.#order = order;
    this.#save();
  }

  /** Moves a column one place towards the start (`-1`) or the end (`1`) among the visible columns. */
  step(id: string, direction: -1 | 1): void {
    const visible = this.visible.map(column => column.id);
    const index = visible.indexOf(id);
    const target = visible[index + direction];
    if (index < 0 || target === undefined || this.#locked(target)) return;
    this.move(id, direction === 1 ? visible[index + 2] : target);
  }

  /** Back to the definition's layout. */
  reset(): void {
    this.#order = this.#columns.map(entry => entry.id);
    this.#hidden = new Set(this.#columns.filter(entry => entry.column.hidden).map(entry => entry.id));
    this.#widths.clear();
    if (this.#storageKey) storage()?.removeItem(this.#storageKey);
  }

  #locked(id: string): boolean {
    return Boolean(this.find(id)?.locked);
  }

  #read(): SavedLayout {
    if (!this.#storageKey) return {};
    try {
      const value: unknown = JSON.parse(storage()?.getItem(this.#storageKey) ?? '{}');
      return value && typeof value === 'object' ? (value as SavedLayout) : {};
    } catch {
      return {};
    }
  }

  #save(): void {
    if (!this.#storageKey) return;
    const layout: SavedLayout = { order: this.#order, hidden: [...this.#hidden], widths: Object.fromEntries(this.#widths) };
    try {
      storage()?.setItem(this.#storageKey, JSON.stringify(layout));
    } catch {
      // Storage full or blocked: the layout still applies until the page reloads.
    }
  }
}

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
