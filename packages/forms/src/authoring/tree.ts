/**
 * A form's markup as a plain tree a designer can edit: elements with their attributes in source order, text and
 * comments, each with where it came from in the file. It needs no DOM, so it works on a server too; `createFormDom`
 * turns it into DOM for a canvas.
 */

/** A place in the source: 1-based line and column, and the 0-based offset. */
export interface KpSourcePosition {
  readonly line: number;
  readonly column: number;
  readonly offset: number;
}

export interface KpHtmlAttribute {
  /** Lower case. */
  name: string;
  /** The decoded value; `null` for an attribute written without one (`required`). */
  value: string | null;
  /** Where it starts in the source; absent for attributes a designer added. */
  at?: KpSourcePosition;
}

export interface KpHtmlElement {
  readonly type: 'element';
  /** Lower case. */
  tag: string;
  attributes: KpHtmlAttribute[];
  children: KpHtmlNode[];
  at?: KpSourcePosition;
}

export interface KpHtmlText {
  readonly type: 'text';
  /** The decoded text. */
  text: string;
  at?: KpSourcePosition;
}

export interface KpHtmlComment {
  readonly type: 'comment';
  text: string;
  at?: KpSourcePosition;
}

export type KpHtmlNode = KpHtmlElement | KpHtmlText | KpHtmlComment;

/** Elements that never have content or a closing tag. */
export const VOID_ELEMENTS: ReadonlySet<string> = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/** Elements whose content is text, not markup. */
export const RAW_TEXT_ELEMENTS: ReadonlySet<string> = new Set(['script', 'style', 'textarea', 'title']);

export function createElement(tag: string, attributes: Record<string, string | null> = {}, children: KpHtmlNode[] = []): KpHtmlElement {
  return { type: 'element', tag: tag.toLowerCase(), attributes: Object.entries(attributes).map(([name, value]) => ({ name: name.toLowerCase(), value })), children };
}

export function createText(text: string): KpHtmlText {
  return { type: 'text', text };
}

/** The attribute's value: `''` for one written without a value, `null` when it is absent. */
export function getAttribute(element: KpHtmlElement, name: string): string | null {
  const attribute = element.attributes.find(item => item.name === name);
  return attribute ? (attribute.value ?? '') : null;
}

export function hasAttribute(element: KpHtmlElement, name: string): boolean {
  return element.attributes.some(item => item.name === name);
}

/** Sets an attribute, keeping its place when it exists, else adding it last. `null` writes it without a value. */
export function setAttribute(element: KpHtmlElement, name: string, value: string | null): void {
  const key = name.toLowerCase();
  const attribute = element.attributes.find(item => item.name === key);
  if (attribute) attribute.value = value;
  else element.attributes.push({ name: key, value });
}

export function removeAttribute(element: KpHtmlElement, name: string): void {
  element.attributes = element.attributes.filter(item => item.name !== name);
}

/** The element's attributes as a map, for lookups such as `findCatalogItem`. */
export function attributeMap(element: KpHtmlElement): Map<string, string> {
  return new Map(element.attributes.map(item => [item.name, item.value ?? '']));
}

/** Every element of the tree, depth first in document order, with its parent (`null` at the top). */
export function* walkElements(nodes: readonly KpHtmlNode[], parent: KpHtmlElement | null = null): Generator<{ element: KpHtmlElement; parent: KpHtmlElement | null }> {
  for (const node of nodes) {
    if (node.type !== 'element') continue;
    yield { element: node, parent };
    yield* walkElements(node.children, node);
  }
}

/** The text inside a node, as the user reads it. */
export function textContent(node: KpHtmlNode): string {
  if (node.type === 'text') return node.text;
  if (node.type === 'comment') return '';
  return node.children.map(textContent).join('');
}

/** The ids and field names used in the tree, so a designer can make new ones unique. */
export function usedNames(nodes: readonly KpHtmlNode[]): { ids: Set<string>; names: Set<string> } {
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const { element } of walkElements(nodes)) {
    const id = getAttribute(element, 'id');
    const name = getAttribute(element, 'name');
    if (id) ids.add(id);
    if (name) names.add(name);
  }
  return { ids, names };
}

/** `base`, else `base2`, `base3`, …: the first one not in `taken`. */
export function uniqueName(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let index = 2; ; index++) if (!taken.has(`${base}${index}`)) return `${base}${index}`;
}
