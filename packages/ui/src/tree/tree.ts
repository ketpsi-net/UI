import { createTypeahead, KpBehavior, reflectBooleanAttribute } from '@ketpsi/ui-core';
import { listFormControl, releaseListFormControl, syncListFormControl } from '../list/list-form-control';
import { isItemDisabled, leavesUnder } from '../list/list-items';

/**
 * `<ul kp-tree>`: a tree view (ARIA tree) made of nested lists. An `li` with a nested `ul` is a branch; the `li`'s
 * first element (or its text) is the label.
 *
 * - One Tab stop. Up/Down move through visible items; the inline-end arrow opens a branch, then goes to its first
 *   child; the inline-start arrow closes it, then goes to the parent (follows RTL). Home/End, `*` opens the siblings,
 *   letters jump. Enter or Space selects; click on a label selects, click on a branch's label also toggles it.
 * - `li[aria-expanded="true"]` starts open. `multiple` allows several selected items (Ctrl+click, Space).
 * - `checkboxes`: each item shows a checkbox (`aria-checked`). A click or Space checks it; on a branch, all the items
 *   under it. A branch is checked when everything under it is, and shows a dash when some are. The values are the
 *   checked leaves'. Only the chevron and the arrow keys open and close. `li[aria-checked="true"]` starts checked.
 *   `aria-disabled="true"` on an item also locks what is under it, and on the tree locks every checkbox. With `name`
 *   or `required` the tree is part of its form.
 * - Fires `kp-tree-select` (`detail: { items, values }`) and `kp-tree-toggle` (`detail: { item, expanded }`).
 * - Values are `data-value`, else the label text.
 *
 * ```html
 * <ul kp-tree aria-label="Accounts">
 *   <li data-value="1"><span>Assets</span>
 *     <ul><li data-value="11">Cash</li><li data-value="12">Banks</li></ul>
 *   </li>
 * </ul>
 * ```
 */
export class KpTree extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-tree';
  static readonly hosts = ['ul', 'ol'];
  static readonly observedAttributes = ['multiple', 'checkboxes'];

  readonly #typeahead = createTypeahead();
  #current: HTMLElement | undefined;
  #observer: MutationObserver | undefined;
  #checkObserver: MutationObserver | undefined;

  /** Every item, open or not, in document order. */
  get items(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>('li')].filter(item => item.closest('[kp-tree]') === this.host);
  }

  /** Items whose ancestors are all open, in the order they are shown. */
  get visibleItems(): HTMLElement[] {
    return this.items.filter(item => {
      for (let parent = parentItem(item); parent; parent = parentItem(parent)) if (parent.getAttribute('aria-expanded') !== 'true') return false;
      return true;
    });
  }

  /** The selected items; with `checkboxes`, the checked leaves. */
  get selectedItems(): HTMLElement[] {
    if (this.checkboxes) return this.#leaves().filter(isChecked);
    return this.items.filter(item => item.getAttribute('aria-selected') === 'true');
  }

  get values(): string[] {
    return this.selectedItems.map(valueOf);
  }

  /** The same as `select(values)`. */
  set values(values: readonly string[]) {
    this.select(values);
  }

  /** Whether the items have checkboxes. */
  get checkboxes(): boolean {
    return this.host.hasAttribute('checkboxes');
  }

  get multiple(): boolean {
    return this.host.hasAttribute('multiple');
  }

  expand(item: HTMLElement, expanded = true): void {
    if (!isBranch(item) || (item.getAttribute('aria-expanded') === 'true') === expanded) return;
    item.setAttribute('aria-expanded', String(expanded));
    groupOf(item)!.hidden = !expanded;
    if (!expanded && this.#current && item.contains(this.#current) && item !== this.#current) this.#focus(item);
    this.host.dispatchEvent(new CustomEvent('kp-tree-toggle', { bubbles: true, detail: { item, expanded } }));
  }

  /** Opens every branch (or closes every branch with `false`). */
  expandAll(expanded = true): void {
    for (const item of this.items) this.expand(item, expanded);
  }

  /**
   * Selects the items with these values (only the first unless `multiple`), opening their parents. With `checkboxes`:
   * checks the leaves with these values, clears the others and leaves the branches as they are. Fires no event.
   */
  select(values: readonly string[]): void {
    if (this.checkboxes) {
      const checked = new Set(values);
      for (const leaf of this.#leaves()) setChecked(leaf, checked.has(valueOf(leaf)));
      this.#updateBranches();
      syncListFormControl(this.host);
      return;
    }
    const wanted = this.multiple ? values : values.slice(0, 1);
    for (const item of this.items) {
      const selected = wanted.includes(valueOf(item));
      item.setAttribute('aria-selected', String(selected));
      if (selected) for (let parent = parentItem(item); parent; parent = parentItem(parent)) this.expand(parent);
    }
  }

  override connected(): void {
    const host = this.host;
    host.setAttribute('role', 'tree');
    // `host.multiple = true` (React writes `multiple` as a property) sets the attribute, as on a native select.
    reflectBooleanAttribute(host, 'multiple', this.signal);
    const options = { signal: this.signal };
    host.addEventListener('keydown', event => this.#onKey(event), options);
    host.addEventListener('click', event => this.#onClick(event), options);
    host.addEventListener('focusin', event => {
      const item = (event.target as Element).closest<HTMLElement>('li');
      if (item && this.items.includes(item)) this.#current = item;
    }, options);
    this.#observer = new MutationObserver(() => this.#sync());
    this.#observer.observe(host, { childList: true, subtree: true });
    // Leaves checked by code (a framework, a form reset) still update the branches above them.
    this.#checkObserver = new MutationObserver(() => {
      if (this.checkboxes) this.#updateBranches();
    });
    this.#checkObserver.observe(host, { subtree: true, attributes: true, attributeFilter: ['aria-checked'] });
    this.#sync();
    this.#joinForm();
  }

  override attributeChanged(name: string): void {
    if (name === 'multiple') this.host.setAttribute('aria-multiselectable', String(this.multiple));
    else if (this.#observer) {
      this.#sync();
      this.#joinForm();
    }
  }

  override disconnected(): void {
    this.#observer?.disconnect();
    this.#checkObserver?.disconnect();
    releaseListFormControl(this.host);
  }

  #joinForm(): void {
    if (!this.checkboxes) releaseListFormControl(this.host);
    else if (this.host.hasAttribute('name') || this.host.hasAttribute('required')) listFormControl(this.host);
  }

  #leaves(): HTMLElement[] {
    return this.items.filter(item => !isBranch(item));
  }

  /** Sets each branch's checkbox from the leaves under it: all checked, some (mixed) or none. */
  #updateBranches(): void {
    for (const item of this.items) {
      if (!isBranch(item)) continue;
      const leaves = leavesUnder(item);
      const checked = leaves.filter(isChecked).length;
      const state = checked === 0 ? 'false' : checked === leaves.length ? 'true' : 'mixed';
      if (item.getAttribute('aria-checked') !== state) item.setAttribute('aria-checked', state);
    }
  }

  #sync(): void {
    this.#observer?.disconnect();
    const items = this.items;
    const checkboxes = this.checkboxes;
    for (const item of items) {
      item.setAttribute('role', 'treeitem');
      item.setAttribute('aria-level', String(levelOf(item, this.host)));
      if (checkboxes) {
        item.removeAttribute('aria-selected');
        if (!item.hasAttribute('aria-checked')) item.setAttribute('aria-checked', 'false');
      } else {
        item.removeAttribute('aria-checked');
        if (!item.hasAttribute('aria-selected')) item.setAttribute('aria-selected', 'false');
      }
      const group = groupOf(item);
      if (group) {
        group.setAttribute('role', 'group');
        if (!item.hasAttribute('aria-expanded')) item.setAttribute('aria-expanded', 'false');
        group.hidden = item.getAttribute('aria-expanded') !== 'true';
      } else {
        item.removeAttribute('aria-expanded');
      }
    }
    if (checkboxes) this.#updateBranches();
    const visible = this.visibleItems;
    if (!this.#current || !visible.includes(this.#current)) this.#current = visible.find(item => item.getAttribute('aria-selected') === 'true') ?? visible[0];
    for (const item of items) item.tabIndex = item === this.#current ? 0 : -1;
    this.#observer?.observe(this.host, { childList: true, subtree: true });
  }

  #focus(item: HTMLElement): void {
    this.#current = item;
    for (const other of this.items) other.tabIndex = other === item ? 0 : -1;
    item.focus();
  }

  #onClick(event: MouseEvent): void {
    const item = (event.target as Element).closest<HTMLElement>('li');
    if (!item || !this.items.includes(item)) return;
    if (this.checkboxes) {
      if (groupOf(item)?.contains(event.target as Node)) return; // the blank space beside the nested items
      if (isBranch(item) && onChevron(event, item)) this.expand(item, item.getAttribute('aria-expanded') !== 'true');
      else this.#toggleCheck(item);
      this.#focus(item);
      return;
    }
    // A click inside a nested group belongs to that group's item, which `closest` already found.
    if (isBranch(item) && !(event.ctrlKey || event.metaKey)) this.expand(item, item.getAttribute('aria-expanded') !== 'true');
    if (!isDisabled(item)) this.#choose(item, this.multiple && (event.ctrlKey || event.metaKey));
    this.#focus(item);
  }

  #onKey(event: KeyboardEvent): void {
    const item = (event.target as Element).closest<HTMLElement>('li');
    if (!item || item !== event.target || !this.items.includes(item)) return;
    const visible = this.visibleItems;
    const index = visible.indexOf(item);
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const open = rtl ? 'ArrowLeft' : 'ArrowRight';
    const close = rtl ? 'ArrowRight' : 'ArrowLeft';
    const expanded = item.getAttribute('aria-expanded') === 'true';
    let target: HTMLElement | undefined;
    if (this.checkboxes && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      this.#check(this.#leaves(), true);
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        target = visible[index + 1];
        break;
      case 'ArrowUp':
        target = visible[index - 1];
        break;
      case 'Home':
        target = visible[0];
        break;
      case 'End':
        target = visible.at(-1);
        break;
      case open:
        if (isBranch(item) && !expanded) this.expand(item);
        else if (isBranch(item)) target = this.visibleItems[index + 1];
        break;
      case close:
        if (isBranch(item) && expanded) this.expand(item, false);
        else target = parentItem(item) ?? undefined;
        break;
      case '*':
        for (const sibling of siblingsOf(item)) this.expand(sibling);
        break;
      case 'Enter':
      case ' ':
        if (this.checkboxes) this.#toggleCheck(item);
        else if (!isDisabled(item)) this.#choose(item, this.multiple && event.key === ' ');
        break;
      default: {
        const found = this.#typeahead(event, visible.map(labelOf), index);
        if (found === null) return;
        target = visible[found];
      }
    }
    event.preventDefault();
    if (target) this.#focus(target);
  }

  /** Checks an item, or everything under a branch; clears it when all of that was checked. */
  #toggleCheck(item: HTMLElement): void {
    const leaves = (isBranch(item) ? leavesUnder(item) : [item]).filter(leaf => !isItemDisabled(leaf, this.host));
    this.#check(leaves, !leaves.every(isChecked));
  }

  #check(leaves: readonly HTMLElement[], checked: boolean): void {
    if (this.host.getAttribute('aria-disabled') === 'true') return;
    const changed = leaves.filter(leaf => isChecked(leaf) !== checked && !isItemDisabled(leaf, this.host));
    if (!changed.length) return;
    for (const leaf of changed) setChecked(leaf, checked);
    this.#updateBranches();
    this.#dispatchSelect();
  }

  #dispatchSelect(): void {
    this.host.dispatchEvent(new CustomEvent('kp-tree-select', { bubbles: true, detail: { items: this.selectedItems, values: this.values } }));
  }

  #choose(item: HTMLElement, toggle: boolean): void {
    const before = this.values.join('\u0000');
    if (toggle) item.setAttribute('aria-selected', String(item.getAttribute('aria-selected') !== 'true'));
    else for (const other of this.items) other.setAttribute('aria-selected', String(other === item));
    if (this.values.join('\u0000') === before) return;
    this.#dispatchSelect();
  }
}

function groupOf(item: HTMLElement): HTMLElement | null {
  return item.querySelector<HTMLElement>(':scope > ul, :scope > ol');
}

function isChecked(item: HTMLElement): boolean {
  return item.getAttribute('aria-checked') === 'true';
}

function setChecked(item: HTMLElement, checked: boolean): void {
  if (isChecked(item) !== checked) item.setAttribute('aria-checked', String(checked));
}

/** Whether a click is on a branch's chevron: the space before its checkbox, as laid out in tree.css. */
function onChevron(event: MouseEvent, item: HTMLElement): boolean {
  const label = item.firstElementChild;
  // `element.click()` and some assistive technology give no position: that is a click on the item.
  if (event.detail === 0 || !label || label === groupOf(item)) return false;
  const style = getComputedStyle(label);
  const box = label.getBoundingClientRect();
  const from = style.direction === 'rtl' ? box.right - event.clientX : event.clientX - box.left;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return from < (parseFloat(style.paddingInlineStart) || 0) + rem + (parseFloat(style.columnGap) || 0) / 2;
}

function isBranch(item: HTMLElement): boolean {
  return groupOf(item) !== null;
}

function parentItem(item: HTMLElement): HTMLElement | null {
  const parent = item.parentElement?.closest('li');
  return parent && !parent.querySelector(':scope > [kp-tree]') && item.parentElement!.closest('[kp-tree]') === parent.closest('[kp-tree]') ? parent : null;
}

function siblingsOf(item: HTMLElement): HTMLElement[] {
  return [...(item.parentElement?.children ?? [])].filter((child): child is HTMLElement => child instanceof HTMLLIElement);
}

function levelOf(item: HTMLElement, tree: HTMLElement): number {
  let level = 1;
  for (let parent = item.parentElement; parent && parent !== tree; parent = parent.parentElement) if (parent instanceof HTMLLIElement) level += 1;
  return level;
}

/** The label: the item's own text, without its nested group. */
function labelOf(item: HTMLElement): string {
  return [...item.childNodes]
    .filter(node => !(node instanceof HTMLUListElement || node instanceof HTMLOListElement))
    .map(node => node.textContent ?? '')
    .join('')
    .trim();
}

function valueOf(item: HTMLElement): string {
  return item.dataset['value'] ?? labelOf(item);
}

function isDisabled(item: HTMLElement): boolean {
  return item.getAttribute('aria-disabled') === 'true';
}
