/**
 * Editing a form's tree the way a designer does: find where a node is, insert, move, remove, wrap and unwrap, and copy.
 * Every operation changes the tree in place and returns what it did, so a designer can redraw; for undo, keep the
 * written HTML (`writeFormHtml`) of each step.
 */
import { createElement, getAttribute, setAttribute, uniqueName, usedNames, walkElements, type KpHtmlElement, type KpHtmlNode } from './tree';

/** Where a node sits: its parent (`null` at the top), the list holding it, and its index there. */
export interface KpNodePlace {
  readonly parent: KpHtmlElement | null;
  readonly siblings: KpHtmlNode[];
  readonly index: number;
}

/** Where `node` is in the tree, or `undefined` when it is not in it. */
export function findPlace(tree: KpHtmlNode[], node: KpHtmlNode): KpNodePlace | undefined {
  const search = (siblings: KpHtmlNode[], parent: KpHtmlElement | null): KpNodePlace | undefined => {
    const index = siblings.indexOf(node);
    if (index >= 0) return { parent, siblings, index };
    for (const child of siblings) {
      if (child.type !== 'element') continue;
      const found = search(child.children, child);
      if (found) return found;
    }
    return undefined;
  };
  return search(tree, null);
}

/** The node's ancestors, nearest first. */
export function ancestorsOf(tree: KpHtmlNode[], node: KpHtmlNode): KpHtmlElement[] {
  const ancestors: KpHtmlElement[] = [];
  for (let place = findPlace(tree, node); place?.parent; place = findPlace(tree, place.parent)) ancestors.push(place.parent);
  return ancestors;
}

/** Whether `inner` is `outer` or inside it. */
export function contains(outer: KpHtmlNode, inner: KpHtmlNode): boolean {
  if (outer === inner) return true;
  return outer.type === 'element' && outer.children.some(child => contains(child, inner));
}

/**
 * Where to put nodes, relative to a target: next to it (`before`, `after`), or inside it (`first`, `last`). A `null`
 * target with `first` or `last` means the top of the tree.
 */
export type KpInsertPosition = 'before' | 'after' | 'first' | 'last';

/** Inserts nodes relative to `target`. Throws when the target is not in the tree, or cannot hold children. */
export function insertNodes(tree: KpHtmlNode[], target: KpHtmlNode | null, position: KpInsertPosition, nodes: readonly KpHtmlNode[]): void {
  if (position === 'first' || position === 'last') {
    if (target && target.type !== 'element') throw new Error('Only an element can hold other nodes');
    const children = target ? (target as KpHtmlElement).children : tree;
    children.splice(position === 'first' ? 0 : children.length, 0, ...nodes);
    return;
  }
  if (!target) throw new Error(`"${position}" needs a target`);
  const place = findPlace(tree, target);
  if (!place) throw new Error('The target is not in the tree');
  place.siblings.splice(position === 'before' ? place.index : place.index + 1, 0, ...nodes);
}

/** Takes a node out of the tree. Returns whether it was there. */
export function removeNode(tree: KpHtmlNode[], node: KpHtmlNode): boolean {
  const place = findPlace(tree, node);
  if (!place) return false;
  place.siblings.splice(place.index, 1);
  return true;
}

/**
 * Moves a node next to or into `target`. Refused (returns `false`) when it would go into itself or one of its own
 * children.
 */
export function moveNode(tree: KpHtmlNode[], node: KpHtmlNode, target: KpHtmlNode | null, position: KpInsertPosition): boolean {
  if (target && contains(node, target) && (target !== node || position === 'first' || position === 'last')) return false;
  if (target === node) return true; // before or after itself: already there
  // Both must be in the tree before anything changes, so a failed move never loses the node.
  if (!findPlace(tree, node) || (target && !findPlace(tree, target))) return false;
  if (target && target.type !== 'element' && (position === 'first' || position === 'last')) return false;
  removeNode(tree, node);
  insertNodes(tree, target, position, [node]);
  return true;
}

/** Puts `wrapper` where `node` is, with `node` inside it (after the wrapper's own children). */
export function wrapNode(tree: KpHtmlNode[], node: KpHtmlNode, wrapper: KpHtmlElement): void {
  const place = findPlace(tree, node);
  if (!place) throw new Error('The node is not in the tree');
  place.siblings[place.index] = wrapper;
  wrapper.children.push(node);
}

/** Replaces an element with its children. */
export function unwrapNode(tree: KpHtmlNode[], element: KpHtmlElement): void {
  const place = findPlace(tree, element);
  if (!place) throw new Error('The element is not in the tree');
  place.siblings.splice(place.index, 1, ...element.children);
}

/** A grid cell's widths: `span` for all sizes, and `span-sm` … `span-xl` from a breakpoint up (1 to 12, or `full`). */
export type KpCellSpan = Partial<Record<'span' | 'span-sm' | 'span-md' | 'span-lg' | 'span-xl', string>>;

/** Whether an element is a grid cell: a `div` with a span, directly in a `kp-grid`. */
function isCell(element: KpHtmlElement | null | undefined, parent: KpHtmlElement | null | undefined): element is KpHtmlElement {
  return !!element && element.tag === 'div' && !!parent && getAttribute(parent, 'kp-grid') !== null && element.attributes.some(item => item.name.startsWith('span'));
}

/**
 * Gives a node its widths in a grid: when it already is a cell (or the only child of one), the cell's spans change;
 * else it is wrapped in a new `<div span="…">`. A `kp-field` can carry the spans itself, so one is changed in place.
 * Returns the element that carries the spans.
 */
export function setGridSpan(tree: KpHtmlNode[], node: KpHtmlNode, span: KpCellSpan): KpHtmlElement {
  const apply = (element: KpHtmlElement) => {
    for (const [name, value] of Object.entries(span)) {
      if (value === undefined || value === '') element.attributes = element.attributes.filter(item => item.name !== name);
      else setAttribute(element, name, value);
    }
    return element;
  };
  const place = findPlace(tree, node);
  if (!place) throw new Error('The node is not in the tree');
  if (node.type === 'element' && (getAttribute(node, 'kp-field') !== null || isCell(node, place.parent))) return apply(node);
  const outer = place.parent ? findPlace(tree, place.parent) : undefined;
  if (place.parent && place.siblings.filter(sibling => sibling.type === 'element').length === 1 && isCell(place.parent, outer?.parent)) return apply(place.parent);
  const cell = createElement('div');
  wrapNode(tree, node, cell);
  return apply(cell);
}

/** A deep copy of a node, without source positions (the copy is new markup). */
export function cloneNode<T extends KpHtmlNode>(node: T): T {
  if (node.type === 'text') return { type: 'text', text: node.text } as T;
  if (node.type === 'comment') return { type: 'comment', text: node.text } as T;
  return { type: 'element', tag: node.tag, attributes: node.attributes.map(({ name, value }) => ({ name, value })), children: node.children.map(child => cloneNode(child)) } as unknown as T;
}

/** Attributes that point at an id, so a copy's references follow its new ids. */
const ID_REFERENCES = ['for', 'list', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'popovertarget', 'kp-overlay-trigger', 'menu'];

/**
 * Puts a copy of a node right after it, with new names and ids so the form keeps one field per name (`amount` →
 * `amount2`). Inside the copy, a label's `for` and other references follow the new ids; radios that shared a name still
 * share the new one. Returns the copy.
 */
export function duplicateNode<T extends KpHtmlNode>(tree: KpHtmlNode[], node: T): T {
  const copy = cloneNode(node);
  const used = usedNames(tree);
  const ids = new Map<string, string>();
  const names = new Map<string, string>();
  const copied = copy.type === 'element' ? [...walkElements([copy])].map(({ element }) => element) : [];
  for (const element of copied) {
    const id = getAttribute(element, 'id');
    if (id) {
      const fresh = uniqueName(id, used.ids);
      used.ids.add(fresh);
      ids.set(id, fresh);
      setAttribute(element, 'id', fresh);
    }
    const name = getAttribute(element, 'name');
    if (name) {
      if (!names.has(name)) {
        const fresh = uniqueName(name, used.names);
        used.names.add(fresh);
        names.set(name, fresh);
      }
      setAttribute(element, 'name', names.get(name)!);
    }
  }
  for (const element of copied) {
    for (const attribute of element.attributes) {
      if (ID_REFERENCES.includes(attribute.name) && attribute.value) attribute.value = attribute.value.split(/\s+/).map(id => ids.get(id) ?? id).join(' ');
    }
  }
  insertNodes(tree, node, 'after', [copy]);
  return copy;
}
