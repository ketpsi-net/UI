/** What a lookup needs to describe a hierarchy; every `KpLookupDefinition` fits it. */
export interface KpLookupTreeSource<T = unknown> {
  value(item: T): unknown;
  /** The value of the item's parent, or `null` / `undefined` for a root. */
  parent?(item: T): unknown;
  /** The item's child items, for data that is already nested. */
  children?(item: T): readonly T[] | null | undefined;
}

/** One item of a lookup tree. */
export interface KpLookupTreeNode<T = unknown> {
  /** `String(value(item))`: the option's value. */
  readonly key: string;
  readonly item: T;
  readonly parent: KpLookupTreeNode<T> | null;
  readonly children: readonly KpLookupTreeNode<T>[];
  /** 1 for a root. */
  readonly level: number;
}

export interface KpLookupTree<T = unknown> {
  readonly roots: readonly KpLookupTreeNode<T>[];
  /** Every node by key, in tree order (a parent before its children). */
  readonly nodes: ReadonlyMap<string, KpLookupTreeNode<T>>;
  /** Every item (roots and descendants), in tree order. */
  readonly items: readonly T[];
}

/** Whether a definition describes a hierarchy (it has a `parent` or a `children` accessor). */
export function isHierarchical(source: { parent?: unknown; children?: unknown }): boolean {
  return typeof source.parent === 'function' || typeof source.children === 'function';
}

interface MutableNode<T> {
  key: string;
  item: T;
  parent: MutableNode<T> | null;
  children: MutableNode<T>[];
  level: number;
}

/**
 * Builds the tree of a lookup's items. A node's parent is the item it was nested under (`children`), else the item whose
 * value `parent(item)` returns. An item whose parent is missing is a root, a cycle is cut at its first item, and an item
 * with a key seen before is skipped. Siblings keep the order of `items` (nested items follow their parent).
 */
export function buildLookupTree<T>(items: readonly T[], source: KpLookupTreeSource<T>): KpLookupTree<T> {
  const found = new Map<string, MutableNode<T>>();
  const nestedParent = new Map<string, string>();
  // Iterative, so a very deep chain cannot overflow the stack.
  const pending: { item: T; parent: string | null }[] = [];
  for (let index = items.length - 1; index >= 0; index -= 1) pending.push({ item: items[index]!, parent: null });
  while (pending.length > 0) {
    const { item, parent } = pending.pop()!;
    const key = String(source.value(item));
    if (found.has(key)) continue;
    found.set(key, { key, item, parent: null, children: [], level: 1 });
    if (parent !== null) nestedParent.set(key, parent);
    const nested = source.children?.(item) ?? [];
    for (let index = nested.length - 1; index >= 0; index -= 1) pending.push({ item: nested[index]!, parent: key });
  }

  for (const node of found.values()) {
    let parentKey = nestedParent.get(node.key);
    if (parentKey === undefined && source.parent) {
      const declared = source.parent(node.item);
      if (declared !== null && declared !== undefined) parentKey = String(declared);
    }
    const parent = parentKey === undefined ? undefined : found.get(parentKey);
    if (parent && parent !== node) node.parent = parent;
  }
  // Cut every cycle once, in one pass over the parent chains.
  const walked = new Map<MutableNode<T>, 'path' | 'done'>();
  for (const start of found.values()) {
    const path: MutableNode<T>[] = [];
    let node: MutableNode<T> | null = start;
    while (node && !walked.has(node)) {
      walked.set(node, 'path');
      path.push(node);
      node = node.parent;
    }
    if (node && walked.get(node) === 'path') node.parent = null;
    for (const step of path) walked.set(step, 'done');
  }
  const roots: MutableNode<T>[] = [];
  for (const node of found.values()) (node.parent ? node.parent.children : roots).push(node);

  // Tree order and levels.
  const nodes = new Map<string, KpLookupTreeNode<T>>();
  const stack: MutableNode<T>[] = [...roots].reverse();
  while (stack.length > 0) {
    const node = stack.pop()!;
    node.level = node.parent ? node.parent.level + 1 : 1;
    nodes.set(node.key, node);
    for (let index = node.children.length - 1; index >= 0; index -= 1) stack.push(node.children[index]!);
  }
  return { roots, nodes, items: [...nodes.values()].map(node => node.item) };
}

/** A row of the visible tree. */
export interface KpLookupTreeRow<T = unknown> {
  readonly node: KpLookupTreeNode<T>;
  readonly level: number;
  /** The number of siblings shown at this level, and this row's place among them (1-based). */
  readonly setSize: number;
  readonly posInSet: number;
  /** Has children to show. */
  readonly expandable: boolean;
  readonly expanded: boolean;
}

export interface KpLookupTreeRowsOptions {
  /** The keys of the nodes the user opened. */
  readonly expanded: ReadonlySet<string>;
  /**
   * Set while searching: the keys of the matching nodes. Only they and their ancestors are shown, and an ancestor is
   * open unless it is in `collapsed`; `expanded` is not used.
   */
  readonly matches?: ReadonlySet<string> | null | undefined;
  /** While searching: the opened ancestors the user closed. */
  readonly collapsed?: ReadonlySet<string> | undefined;
}

/** The rows to show now, in tree order: the children of a node only when it is open. */
export function lookupTreeRows<T>(tree: KpLookupTree<T>, options: KpLookupTreeRowsOptions): KpLookupTreeRow<T>[] {
  const searching = options.matches !== null && options.matches !== undefined;
  let shown: Set<string> | undefined;
  if (searching) {
    shown = new Set();
    for (const key of options.matches!) {
      for (let node: KpLookupTreeNode<T> | null | undefined = tree.nodes.get(key); node && !shown.has(node.key); node = node.parent) shown.add(node.key);
    }
  }
  const visible = (nodes: readonly KpLookupTreeNode<T>[]) => (shown ? nodes.filter(node => shown.has(node.key)) : nodes);

  const rows: KpLookupTreeRow<T>[] = [];
  const stack: { list: readonly KpLookupTreeNode<T>[]; index: number }[] = [{ list: visible(tree.roots), index: 0 }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1]!;
    if (top.index >= top.list.length) {
      stack.pop();
      continue;
    }
    const node = top.list[top.index]!;
    top.index += 1;
    const children = visible(node.children);
    const expandable = children.length > 0;
    const expanded = expandable && (searching ? !options.collapsed?.has(node.key) : options.expanded.has(node.key));
    rows.push({ node, level: stack.length, setSize: top.list.length, posInSet: top.index, expandable, expanded });
    if (expanded) stack.push({ list: children, index: 0 });
  }
  return rows;
}

/** The nodes under `node`, at any depth, in tree order. */
export function lookupDescendants<T>(node: KpLookupTreeNode<T>): KpLookupTreeNode<T>[] {
  const found: KpLookupTreeNode<T>[] = [];
  const stack = [...node.children].reverse();
  while (stack.length > 0) {
    const next = stack.pop()!;
    found.push(next);
    for (let index = next.children.length - 1; index >= 0; index -= 1) stack.push(next.children[index]!);
  }
  return found;
}

/** The nodes from the root down to `node` (itself included). */
export function lookupPath<T>(node: KpLookupTreeNode<T>): KpLookupTreeNode<T>[] {
  const path: KpLookupTreeNode<T>[] = [];
  for (let up: KpLookupTreeNode<T> | null = node; up; up = up.parent) path.unshift(up);
  return path;
}

/**
 * What can be chosen: `any` (a parent is an item like the others and is in the value) or `leaf` (only items without
 * children are in the value; with `multiple`, a parent's check box is only a shortcut for its leaves).
 */
export type KpLookupSelectable = 'any' | 'leaf';

export type KpLookupCheck = 'true' | 'false' | 'mixed';

/** A node's check box: all of it chosen, some of it, or none. With `leaf`, a parent follows its leaves. */
export function lookupCheckState<T>(node: KpLookupTreeNode<T>, selected: ReadonlySet<string>, selectable: KpLookupSelectable): KpLookupCheck {
  if (node.children.length === 0) return selected.has(node.key) ? 'true' : 'false';
  if (selectable === 'any' && selected.has(node.key)) return 'true';
  const below = lookupDescendants(node).filter(child => selectable === 'any' || child.children.length === 0);
  const count = below.filter(child => selected.has(child.key)).length;
  if (count === below.length) return 'true';
  return count > 0 ? 'mixed' : 'false';
}

/**
 * The chosen keys after checking or unchecking `node` with its descendants (a copy; `selected` is not changed). With
 * `any` the node and everything under it are set, and each ancestor is chosen exactly when all its children are; with
 * `leaf` only the leaves under it are set.
 */
export function lookupSetChecked<T>(node: KpLookupTreeNode<T>, checked: boolean, selected: ReadonlySet<string>, selectable: KpLookupSelectable): Set<string> {
  const next = new Set(selected);
  const set = (key: string) => (checked ? next.add(key) : next.delete(key));
  if (selectable === 'leaf') {
    if (node.children.length === 0) set(node.key);
    else for (const child of lookupDescendants(node)) if (child.children.length === 0) set(child.key);
    return next;
  }
  set(node.key);
  for (const child of lookupDescendants(node)) set(child.key);
  for (let up = node.parent; up; up = up.parent) {
    if (up.children.every(child => next.has(child.key))) next.add(up.key);
    else next.delete(up.key);
  }
  return next;
}

/** The chosen nodes that have no chosen ancestor: what to show as chips with `any`, since a parent stands for its descendants. */
export function lookupTopmost<T>(tree: KpLookupTree<T>, selected: ReadonlySet<string>): KpLookupTreeNode<T>[] {
  const found: KpLookupTreeNode<T>[] = [];
  for (const node of tree.nodes.values()) {
    if (!selected.has(node.key)) continue;
    let covered = false;
    for (let up = node.parent; up; up = up.parent) {
      if (selected.has(up.key)) {
        covered = true;
        break;
      }
    }
    if (!covered) found.push(node);
  }
  return found;
}
