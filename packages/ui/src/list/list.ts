import { createTypeahead, KpBehavior, KpVirtualWindow, nextRovingIndex, parseVirtual, reflectBooleanAttribute, shouldVirtualize, VIRTUAL_THRESHOLD } from '@ketpsi/ui-core';
import { listFormControl, releaseListFormControl, syncListFormControl } from './list-form-control';
import { childGroup, isItemDisabled, itemLabel, itemValue, leafItems, leavesUnder, listItems, setWindowedItems } from './list-items';

/**
 * `<ul kp-list>`: a selectable list (ARIA listbox). Each `li` is an option; its value is `data-value`, else its text.
 *
 * - One Tab stop; arrows, Home/End and typed letters move; Space or Enter selects; click selects. Each item shows a
 *   radio mark.
 * - `multiple`: each item shows a checkbox, and a click (or Space) toggles it, as on a checkbox; Shift+click and
 *   Shift+arrows extend, Ctrl+A selects all, Enter selects only the focused item.
 * - Children (with `multiple`): an item can hold a nested `<ul>` of child items. It is their parent: its checkbox is
 *   checked when all its children are selected, mixed (a dash, `aria-checked="mixed"`) when some are, and empty when
 *   none are, and a click or Space on it selects all of them, or clears them when all were selected. Parents only
 *   group: the list's values are its other items' (the leaves'). Any depth works.
 * - `li[aria-disabled="true"]` can't be selected (nor can its children); `aria-disabled="true"` on the list itself
 *   blocks every change. `li[aria-selected="true"]` starts selected.
 * - Fires `kp-list-change` (`detail: { values, items }`) when the selection changes by the user.
 * - Long flat lists render only the items on screen (more than 200, or `virtual` on the list forces it, `virtual="off"`
 *   stops it; `virtual-threshold="N"` changes the 200). The items stay in memory, so selection, keyboard and values
 *   work on all of them; `aria-setsize` and `aria-posinset` tell assistive technology the real size. A list with
 *   nested items always renders all of them. Give a windowed list a height (`max-block-size`).
 * - Give it an `aria-label` or `aria-labelledby`, or put it in a `kp-field` with a `<label>`.
 * - `name`: the selection is part of the form (submitted, in `FormData`); `required`: the form is invalid until
 *   something is selected. Both work through a hidden select that stands in for the list (see `listFormControl`).
 *
 * ```html
 * <ul kp-list multiple aria-label="Branches">
 *   <li data-value="10">Central</li><li data-value="20">Vanak</li>
 * </ul>
 * ```
 */
export class KpList extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-list';
  static readonly hosts = ['ul', 'ol', 'div'];
  static readonly observedAttributes = ['multiple', 'virtual', 'virtual-threshold'];

  readonly #typeahead = createTypeahead();
  #current = 0;
  #anchor = 0;
  #observer: MutationObserver | undefined;

  #selectionObserver: MutationObserver | undefined;

  /** Set while only a window of the items is in the DOM: all the items, in order, and the ones rendered now. */
  #window: KpVirtualWindow | undefined;
  #model: HTMLElement[] = [];
  #known = new Set<HTMLElement>();
  #tabStop: HTMLElement | undefined;

  /** Every item in document order, parents and children. */
  get items(): HTMLElement[] {
    return listItems(this.host);
  }

  get multiple(): boolean {
    return this.host.hasAttribute('multiple');
  }

  /** The selected items that hold values (parents only group their children). */
  get selectedItems(): HTMLElement[] {
    return leafItems(this.host).filter(item => item.getAttribute('aria-selected') === 'true');
  }

  /** The selected values (`data-value`, else the item's own text). */
  get values(): string[] {
    return this.selectedItems.map(itemValue);
  }

  /** The first selected value, or `null`. */
  get value(): string | null {
    return this.values[0] ?? null;
  }

  /** Selects the items with these values (only the first unless `multiple`). Fires no event. */
  set values(values: readonly string[]) {
    const wanted = this.multiple ? values : values.slice(0, 1);
    for (const item of leafItems(this.host)) item.setAttribute('aria-selected', String(wanted.includes(itemValue(item))));
    this.#updateParents();
    syncListFormControl(this.host);
  }

  /** Whether only a window of the items is rendered now. */
  get windowed(): boolean {
    return this.#window !== undefined;
  }

  /** How many items are in the DOM now (all of them unless the list is windowed). */
  get renderedCount(): number {
    return this.#window ? this.#window.renderedCount : this.items.length;
  }

  /** Replaces the items (flat items, `li` or `[role="option"]`). The way to remove or replace items of a windowed list. */
  setItems(items: readonly HTMLElement[]): void {
    if (this.#window) {
      this.#model = [...items];
      this.#known = new Set(items);
      this.#current = Math.min(this.#current, Math.max(0, items.length - 1));
      this.#applyWindow();
      this.#window?.refresh();
    } else {
      this.host.replaceChildren(...items);
      this.#applyWindow();
    }
    this.#sync();
  }

  /** Scrolls an item into view; a windowed list renders it first. */
  scrollToIndex(index: number): void {
    if (this.#window) this.#window.scrollToIndex(index);
    else this.items[index]?.scrollIntoView?.({ block: 'nearest' });
  }

  override connected(): void {
    const host = this.host;
    host.setAttribute('role', 'listbox');
    // `host.multiple = true` (React writes `multiple` as a property) sets the attribute, as on a native select.
    reflectBooleanAttribute(host, 'multiple', this.signal);
    const options = { signal: this.signal };
    host.addEventListener('keydown', event => this.#onKey(event), options);
    host.addEventListener('click', event => this.#onClick(event), options);
    host.addEventListener('focusin', event => {
      const index = this.#indexOf(event.target as HTMLElement);
      if (index >= 0) this.#current = index;
    }, options);
    this.#observer = new MutationObserver(records => this.#onChildren(records));
    this.#observer.observe(host, { childList: true, subtree: true });
    // A selection written by code (a framework, a form reset) still updates the parents' checkboxes.
    this.#selectionObserver = new MutationObserver(records => {
      if (records.some(record => record.target instanceof HTMLElement && !childGroup(record.target))) this.#updateParents();
    });
    this.#selectionObserver.observe(host, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
    const selected = this.items.findIndex(item => item.getAttribute('aria-selected') === 'true');
    this.#current = Math.max(0, selected);
    this.#anchor = this.#current;
    this.#applyWindow();
    this.#sync();
    if (host.hasAttribute('name') || host.hasAttribute('required')) listFormControl(host);
  }

  override attributeChanged(name: string): void {
    if (name === 'multiple') this.host.setAttribute('aria-multiselectable', String(this.multiple));
    else if (this.#observer) {
      this.#applyWindow();
      this.#window?.refresh();
      this.#sync();
    }
  }

  override disconnected(): void {
    this.#leaveWindow();
    this.#observer?.disconnect();
    this.#selectionObserver?.disconnect();
    releaseListFormControl(this.host);
  }

  #indexOf(item: HTMLElement): number {
    return this.#window ? this.#window.indexOf(item) : this.items.indexOf(item);
  }

  // ---- windowing -----------------------------------------------------------------------------------------------

  #wantsWindow(): boolean {
    const host = this.host;
    const items = this.items;
    const threshold = Number(host.getAttribute('virtual-threshold')) || VIRTUAL_THRESHOLD;
    if (!shouldVirtualize(parseVirtual(host.getAttribute('virtual')), items.length, threshold)) return false;
    // A windowed list is flat; nested items (parents with checkboxes) need every item in the DOM.
    return this.#window !== undefined || !items.some(item => childGroup(item));
  }

  #applyWindow(): void {
    const wanted = this.#wantsWindow();
    if (wanted && !this.#window) this.#enterWindow();
    else if (!wanted && this.#window) this.#leaveWindow();
  }

  #enterWindow(): void {
    const host = this.host;
    this.#model = listItems(host);
    this.#known = new Set(this.#model);
    for (const item of this.#model) {
      item.setAttribute('role', 'option');
      if (!item.hasAttribute('aria-selected')) item.setAttribute('aria-selected', 'false');
      item.tabIndex = -1;
    }
    setWindowedItems(host, () => this.#model);
    host.setAttribute('data-virtual', '');
    this.#window = new KpVirtualWindow({
      scroller: host,
      container: host,
      count: () => this.#model.length,
      render: index => this.#decorate(index),
      keep: () => this.#current,
      // Rendering the window changes the children: those records are not the author's.
      onUpdate: () => void this.#observer?.takeRecords(),
    });
  }

  /** Puts every item back in the DOM. */
  #leaveWindow(): void {
    const window = this.#window;
    if (!window) return;
    this.#window = undefined;
    window.destroy();
    setWindowedItems(this.host, null);
    this.host.removeAttribute('data-virtual');
    for (const item of this.#model) {
      item.removeAttribute('aria-setsize');
      item.removeAttribute('aria-posinset');
    }
    this.host.append(...this.#model);
    this.#observer?.takeRecords();
    this.#model = [];
    this.#known.clear();
    this.#tabStop = undefined;
  }

  /** The element for an item as it enters the window: its position in the whole list, and the tab stop. */
  #decorate(index: number): HTMLElement {
    const item = this.#model[index]!;
    item.setAttribute('aria-setsize', String(this.#model.length));
    item.setAttribute('aria-posinset', String(index + 1));
    item.tabIndex = index === this.#current ? 0 : -1;
    if (index === this.#current) this.#tabStop = item;
    return item;
  }

  #moveTabStop(index: number): void {
    const item = this.#model[index];
    if (!item) return;
    if (this.#tabStop && this.#tabStop !== item) this.#tabStop.tabIndex = -1;
    item.tabIndex = 0;
    this.#tabStop = item;
  }

  /** The author changed the children: items added to a windowed list join it (removing goes through `setItems`). */
  #onChildren(records: MutationRecord[]): void {
    if (this.#window) {
      let changed = false;
      for (const record of records) {
        if (record.target !== this.host) continue;
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement) || node.hasAttribute('data-kp-virtual-spacer') || this.#known.has(node)) continue;
          if (!node.matches('li, [role="option"]')) continue;
          const next = record.nextSibling;
          const at = next instanceof HTMLElement ? this.#model.indexOf(next) : -1;
          const first = next instanceof HTMLElement && next === this.host.firstElementChild && next.hasAttribute('data-kp-virtual-spacer');
          this.#model.splice(first ? 0 : at < 0 ? this.#model.length : at, 0, node);
          this.#known.add(node);
          node.setAttribute('role', 'option');
          if (!node.hasAttribute('aria-selected')) node.setAttribute('aria-selected', 'false');
          node.remove();
          changed = true;
        }
      }
      if (changed) this.#window.refresh();
    }
    this.#applyWindow();
    this.#sync();
  }

  #sync(): void {
    const items = this.items;
    this.#current = Math.min(this.#current, Math.max(0, items.length - 1));
    if (this.#window) {
      this.#moveTabStop(this.#current);
      this.#window.update();
      return;
    }
    items.forEach((item, index) => {
      item.setAttribute('role', 'option');
      if (!item.hasAttribute('aria-selected')) item.setAttribute('aria-selected', 'false');
      item.tabIndex = index === this.#current ? 0 : -1;
      const group = childGroup(item);
      if (group) group.setAttribute('role', 'group');
      else item.removeAttribute('aria-checked');
    });
    this.#updateParents();
  }

  /** Sets each parent's checkbox from its leaves: all selected, some (mixed) or none. */
  #updateParents(): void {
    if (this.#window) return; // a windowed list is flat
    for (const item of this.items) {
      const leaves = leavesUnder(item);
      if (!childGroup(item)) continue;
      const selected = leaves.filter(leaf => leaf.getAttribute('aria-selected') === 'true').length;
      const all = leaves.length > 0 && selected === leaves.length;
      const state = all ? 'true' : selected > 0 ? 'mixed' : 'false';
      if (item.getAttribute('aria-checked') !== state) item.setAttribute('aria-checked', state);
      if (item.getAttribute('aria-selected') !== String(all)) item.setAttribute('aria-selected', String(all));
    }
  }

  #focus(index: number): void {
    this.#current = index;
    if (this.#window) {
      this.#moveTabStop(index);
      this.#window.scrollToIndex(index); // renders the item (and its neighbours) before it takes focus
    } else {
      this.#sync();
    }
    this.items[index]?.focus();
  }

  get #locked(): boolean {
    return this.host.getAttribute('aria-disabled') === 'true';
  }

  #onClick(event: MouseEvent): void {
    if (this.#locked) return;
    const item = (event.target as Element).closest<HTMLElement>('li, [role="option"]');
    const index = item ? this.#indexOf(item) : -1;
    if (index < 0 || this.#disabled(item!)) return;
    // A multiple list shows checkboxes, so a click toggles like one (not a native list box's "select only this").
    if (this.multiple && event.shiftKey) this.#selectRange(index);
    else if (this.multiple) this.#toggle(index);
    else this.#selectOnly(index);
    this.#focus(index);
  }

  #onKey(event: KeyboardEvent): void {
    const items = this.items;
    const current = this.#indexOf(event.target as HTMLElement);
    if (current < 0) return;
    if (this.#locked && (event.key === ' ' || event.key === 'Enter' || (event.key.toLowerCase() === 'a' && (event.ctrlKey || event.metaKey)))) return;
    if (this.multiple && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      this.#change(() => leafItems(this.host).forEach(leaf => !this.#disabled(leaf) && leaf.setAttribute('aria-selected', 'true')));
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (this.#disabled(items[current]!)) return;
      if (this.multiple && event.key === ' ') this.#toggle(current);
      else this.#selectOnly(current);
      this.#anchor = current;
      return;
    }
    const next = this.#pageIndex(event.key, current) ?? nextRovingIndex(event.key, current, items.length, { orientation: 'vertical', loop: false }, index => this.#disabled(items[index]!));
    if (next !== null) {
      event.preventDefault();
      this.#focus(next);
      if (this.multiple && event.shiftKey && !this.#locked) this.#selectRange(next);
      else if (!this.multiple && !this.#locked) this.#selectOnly(next); // single choice follows focus, like a native list
      return;
    }
    const found = this.#typeahead(event, items.map(itemLabel), current, index => this.#disabled(items[index]!));
    if (found !== null) {
      event.preventDefault();
      this.#focus(found);
      if (!this.multiple && !this.#locked) this.#selectOnly(found);
    }
  }

  /** PageUp / PageDown of a windowed list: a screenful away (the nearest enabled item), or `null`. */
  #pageIndex(key: string, current: number): number | null {
    if (!this.#window || (key !== 'PageDown' && key !== 'PageUp')) return null;
    const items = this.items;
    const direction = key === 'PageDown' ? 1 : -1;
    let index = Math.min(Math.max(0, current + direction * this.#window.pageRows), items.length - 1);
    while (index >= 0 && index < items.length && this.#disabled(items[index]!)) index -= direction;
    return index < 0 || index >= items.length || index === current ? null : index;
  }

  /** The leaves an item stands for: itself, or a parent's enabled leaves. */
  #leavesOf(item: HTMLElement): HTMLElement[] {
    return childGroup(item) ? leavesUnder(item).filter(leaf => !this.#disabled(leaf)) : [item];
  }

  #selectOnly(index: number): void {
    const item = this.items[index]!;
    // A parent of a single-choice list only groups: it can't be the one choice.
    if (childGroup(item) && !this.multiple) return;
    this.#anchor = index;
    const chosen = new Set(this.#leavesOf(item));
    this.#change(() => leafItems(this.host).forEach(leaf => leaf.setAttribute('aria-selected', String(chosen.has(leaf)))));
  }

  #toggle(index: number): void {
    const item = this.items[index]!;
    this.#anchor = index;
    const leaves = this.#leavesOf(item);
    const select = !leaves.every(leaf => leaf.getAttribute('aria-selected') === 'true');
    this.#change(() => leaves.forEach(leaf => leaf.setAttribute('aria-selected', String(select))));
  }

  #selectRange(index: number): void {
    const [start, end] = [Math.min(this.#anchor, index), Math.max(this.#anchor, index)];
    const chosen = new Set(this.items.slice(start, end + 1).flatMap(item => this.#leavesOf(item)).filter(leaf => !this.#disabled(leaf)));
    this.#change(() => leafItems(this.host).forEach(leaf => leaf.setAttribute('aria-selected', String(chosen.has(leaf)))));
  }

  #disabled(item: HTMLElement): boolean {
    return isItemDisabled(item, this.host);
  }

  #change(apply: () => void): void {
    const before = this.values.join('\u0000');
    apply();
    this.#updateParents();
    if (this.values.join('\u0000') === before) return;
    this.host.dispatchEvent(new CustomEvent('kp-list-change', { bubbles: true, detail: { values: this.values, items: this.selectedItems } }));
  }
}

