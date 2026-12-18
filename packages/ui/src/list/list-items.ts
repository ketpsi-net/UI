/**
 * The items of a `kp-list`, shared by the list and its form stand-in. An item may hold a nested `ul`/`ol` of child
 * items (a group); such a parent only groups its children, and the list's values are those of the other items, the
 * leaves.
 */

const ITEM = ':scope > li:not([data-kp-virtual-spacer]), :scope > [role="option"]:not([data-kp-virtual-spacer])';
const GROUP = ':scope > ul, :scope > ol, :scope > [role="group"]';

/** Lists that render only a window of their items: all their items, rendered or not (flat lists only). */
const windowed = new WeakMap<HTMLElement, () => HTMLElement[]>();

/** Tells `listItems` where a windowed list keeps its items (`null`: the list renders all of them again). */
export function setWindowedItems(list: HTMLElement, items: (() => HTMLElement[]) | null): void {
  if (items) windowed.set(list, items);
  else windowed.delete(list);
}

/** Whether the list renders only a window of its items. */
export function isWindowedList(list: HTMLElement): boolean {
  return windowed.has(list);
}

/** Every item, parents and children, in document order. */
export function listItems(list: HTMLElement): HTMLElement[] {
  const all = windowed.get(list);
  if (all) return all();
  const found: HTMLElement[] = [];
  const walk = (container: Element) => {
    for (const item of container.querySelectorAll<HTMLElement>(ITEM)) {
      found.push(item);
      const group = childGroup(item);
      if (group) walk(group);
    }
  };
  walk(list);
  return found;
}

/** The items that hold a value: the ones without children. */
export function leafItems(list: HTMLElement): HTMLElement[] {
  const all = windowed.get(list);
  if (all) return all(); // a windowed list is flat: every item is a leaf
  return listItems(list).filter(item => !childGroup(item));
}

/** An item's nested list of children, if it has one. */
export function childGroup(item: HTMLElement): HTMLElement | null {
  return item.querySelector<HTMLElement>(GROUP);
}

/** The leaves under a parent item, at any depth. */
export function leavesUnder(item: HTMLElement): HTMLElement[] {
  const group = childGroup(item);
  if (!group) return [];
  return listItems(group).filter(child => !childGroup(child));
}

/** An item's own text, without its children's. */
export function itemLabel(item: HTMLElement): string {
  let text = '';
  for (const node of item.childNodes) {
    if (node instanceof HTMLElement && node.matches('ul, ol, [role="group"]')) continue;
    text += node.textContent ?? '';
  }
  return text.trim();
}

/** An item's value: `data-value`, else its own text. */
export function itemValue(item: HTMLElement): string {
  return item.dataset['value'] ?? itemLabel(item);
}

/** Disabled itself, or inside a disabled parent item. */
export function isItemDisabled(item: HTMLElement, list: HTMLElement): boolean {
  for (let element: HTMLElement | null = item; element && element !== list; element = element.parentElement) {
    if (element.getAttribute('aria-disabled') === 'true' && (element === item || element.matches('li, [role="option"]'))) return true;
  }
  return false;
}
