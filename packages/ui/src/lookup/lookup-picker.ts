import {
  ensureId,
  getLocale,
  hidePopover,
  KpVirtualWindow,
  normalizeSearch,
  onLocaleChange,
  isAnchorInView,
  type KpLookupCheck,
  type KpLookupTree,
  type KpLookupTreeNode,
  lookupCheckState,
  lookupPath,
  lookupSetChecked,
  lookupTopmost,
  lookupTreeRows,
  parseVirtual,
  placeFloating,
  renderTemplate,
  setPropertySilently,
  shouldVirtualize,
  showPopover,
  VIRTUAL_THRESHOLD,
} from '@ketpsi-net/ui-core';
import type { KpLookup } from './lookup';
import template from './lookup.html?raw';

/** With `server-search`: how long typing must pause before the server is asked (as in kp-autocomplete). */
const SERVER_DELAY = 250;

type Status = 'loading' | 'ready' | 'failed';

/** What a row of a tree lookup adds to an entry. */
interface TreeEntry {
  readonly level: number;
  readonly setSize: number;
  readonly posInSet: number;
  readonly expandable: boolean;
  readonly expanded: boolean;
  /** With `multiple`: the check box (`mixed` is the dash); otherwise `null`. */
  readonly check: KpLookupCheck | null;
  /** Without `multiple`: whether choosing this row sets the value (a parent is not with `selectable="leaf"`). */
  readonly selectable: boolean;
  readonly parentKey: string | null;
}

/** One row of the popup list: the data of an option, kept so that rows that are not rendered can still be reached. */
interface Entry {
  readonly key: string;
  readonly text: string;
  readonly selected: boolean;
  /** Set for the rows of a tree lookup. */
  readonly tree?: TreeEntry;
}

/** How far PageDown / PageUp move when the list is not windowed. */
const PAGE_ROWS = 8;

/** Attributes of the select mirrored onto the trigger button, so assistive technology reads the button like the select. */
const MIRRORED = ['disabled', 'aria-invalid', 'aria-describedby', 'required', 'id'] as const;

/**
 * The searchable popup of a `kp-lookup`: a button that shows the selected text and a popover with a search box
 * and a listbox. The native select is visually hidden but stays in the form, so validation, `FormData` and
 * framework bindings keep using it.
 */
export class LookupPicker {
  readonly #lookup: KpLookup;
  readonly #select: HTMLSelectElement;
  readonly #abort = new AbortController();
  readonly #nodes: ChildNode[];
  readonly #trigger: HTMLButtonElement;
  readonly #text: HTMLElement;
  readonly #popup: HTMLElement;
  readonly #search: HTMLInputElement;
  readonly #list: HTMLUListElement;
  readonly #status: HTMLElement;
  readonly #mirror: MutationObserver;
  /** The parents the user opened in a tree lookup; kept between openings. */
  readonly #expanded = new Set<string>();
  /** While searching a tree: the ancestors the user closed (their matching descendants are shown by default). */
  readonly #searchCollapsed = new Set<string>();
  #visibleKeys: string[] = [];
  #entries: Entry[] = [];
  /** Set while the list renders only the rows on screen (many options, or `virtual` on the select). */
  #window: KpVirtualWindow | undefined;
  #active = -1;
  #state: Status = 'loading';
  /** With `server-search`: the pause after typing before the server is asked. */
  #searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(lookup: KpLookup) {
    this.#lookup = lookup;
    this.#select = lookup.host;

    const fragment = renderTemplate(template);
    this.#nodes = [...fragment.childNodes];
    const find = <T extends Element>(selector: string) => fragment.querySelector(selector) as T;
    this.#trigger = find<HTMLButtonElement>('[kp-lookup-trigger]');
    this.#text = find<HTMLElement>('[kp-lookup-text]');
    this.#popup = find<HTMLElement>('[kp-lookup-popup]');
    this.#search = find<HTMLInputElement>('[kp-lookup-search]');
    this.#list = find<HTMLUListElement>('[kp-lookup-list]');
    this.#status = find<HTMLElement>('[kp-lookup-status]');
    this.#select.after(fragment);

    const listId = ensureId(this.#list, 'kp-lookup-list');
    this.#trigger.setAttribute('aria-controls', listId);
    this.#search.setAttribute('aria-controls', listId);

    this.#select.setAttribute('data-kp-enhanced', '');
    this.#select.tabIndex = -1;

    this.#mirror = new MutationObserver(() => this.#mirrorSelect());
    this.#mirror.observe(this.#select, { attributes: true, attributeFilter: [...MIRRORED] });
    this.#mirrorSelect();
    this.#listen();
    this.sync();
  }

  get isOpen(): boolean {
    return this.#trigger.getAttribute('aria-expanded') === 'true';
  }

  /** Shows the selected option's text on the button; with `multiple`, a chip for each selected option. */
  sync(): void {
    const tree = this.#lookup.tree;
    this.#list.setAttribute('role', tree ? 'tree' : 'listbox');
    this.#trigger.setAttribute('aria-haspopup', tree ? 'tree' : 'listbox');
    this.#list.setAttribute('aria-multiselectable', String(this.#select.multiple));
    const label = this.#labeler(tree);
    if (this.#select.multiple) {
      const chips = this.#chipOptions(tree).map(option => {
        const chip = document.createElement('span');
        chip.setAttribute('kp-lookup-chip', '');
        chip.textContent = label(option);
        // Removing with the pointer; with the keyboard, Backspace on the button or the list does it.
        const remove = document.createElement('span');
        remove.setAttribute('kp-lookup-chip-remove', '');
        remove.setAttribute('aria-hidden', 'true');
        remove.dataset['key'] = option.value;
        chip.append(remove);
        return chip;
      });
      this.#text.replaceChildren(...chips);
      this.#trigger.toggleAttribute('data-empty', chips.length === 0);
    } else {
      const option = this.#select.selectedOptions[0];
      const text = option && option.value !== '' ? label(option) : '';
      this.#text.textContent = text;
      this.#trigger.toggleAttribute('data-empty', text === '');
    }
    if (this.isOpen) {
      this.#renderList();
      this.#highlight();
    }
  }

  /** The text shown for a chosen option: its own, or with `show-path` (in a tree) its ancestors' too. */
  #labeler(tree: KpLookupTree | undefined): (option: HTMLOptionElement) => string {
    if (!tree || !this.#select.hasAttribute('show-path')) return option => option.text;
    const texts = new Map<string, string>();
    for (const option of this.#select.options) texts.set(option.value, option.text);
    const separator = getLocale().text.pathSeparator;
    return option => {
      const node = tree.nodes.get(option.value);
      return node ? lookupPath(node).map(step => texts.get(step.key) ?? step.key).join(separator) : option.text;
    };
  }

  /**
   * The chosen options that get a chip. In a tree with `selectable="any"` a chosen parent stands for everything under
   * it, so its descendants get no chip of their own.
   */
  #chipOptions(tree: KpLookupTree | undefined = this.#lookup.tree): HTMLOptionElement[] {
    const chosen = [...this.#select.selectedOptions].filter(option => option.value !== '');
    if (!tree || this.#lookup.selectable === 'leaf') return chosen;
    const top = new Set(lookupTopmost(tree, new Set(chosen.map(option => option.value))).map(node => node.key));
    return chosen.filter(option => top.has(option.value) || !tree.nodes.has(option.value));
  }

  setStatus(state: Status): void {
    this.#state = state;
    if (!this.isOpen) return;
    this.#renderList();
    // Items that arrived after typing (a server search): the first one is ready for Enter, as after a local filter.
    if (this.#active < 0 || this.#active >= this.#visibleKeys.length) {
      this.#active = this.#visibleKeys.length > 0 ? 0 : -1;
      this.#highlight();
    }
  }

  open(query = ''): void {
    if (this.#select.disabled || this.isOpen) return;
    this.#search.value = query;
    this.#search.placeholder = getLocale().text.search;
    this.#searchCollapsed.clear();
    this.#reveal();
    if (this.#lookup.serverSearch) void this.#lookup.search(query);
    this.#trigger.setAttribute('aria-expanded', 'true');
    showPopover(this.#popup);
    this.#renderList();
    this.#active = Math.max(0, this.#visibleKeys.indexOf(this.#select.value));
    this.#highlight();
    this.#position();
    this.#search.focus();
  }

  /** In a tree: opens the ancestors of the chosen items (and everything with `expand-all`), so the choice is in view. */
  #reveal(): void {
    const tree = this.#lookup.tree;
    if (!tree) return;
    if (this.#select.hasAttribute('expand-all')) {
      for (const node of tree.nodes.values()) if (node.children.length > 0) this.#expanded.add(node.key);
    }
    for (const option of this.#select.selectedOptions) {
      for (let up = tree.nodes.get(option.value)?.parent; up; up = up.parent) this.#expanded.add(up.key);
    }
  }

  close(returnFocus = true): void {
    if (!this.isOpen) return;
    this.#trigger.setAttribute('aria-expanded', 'false');
    hidePopover(this.#popup);
    if (returnFocus) this.#trigger.focus();
  }

  destroy(): void {
    clearTimeout(this.#searchTimer);
    this.#abort.abort();
    this.#window?.destroy();
    this.#window = undefined;
    this.#mirror.disconnect();
    this.#nodes.forEach(node => node.remove());
    this.#select.removeAttribute('data-kp-enhanced');
    this.#select.removeAttribute('tabindex');
  }

  #listen(): void {
    const options = { signal: this.#abort.signal };

    // A chip's remove mark takes the press, so the button doesn't open or take focus from the list.
    this.#trigger.addEventListener(
      'pointerdown',
      event => {
        if ((event.target as Element).closest('[kp-lookup-chip-remove]')) event.preventDefault();
      },
      options,
    );
    this.#trigger.addEventListener(
      'click',
      event => {
        const remove = (event.target as Element).closest<HTMLElement>('[kp-lookup-chip-remove]');
        if (remove?.dataset['key'] !== undefined) {
          if (!this.#select.disabled) this.#toggle(remove.dataset['key'], false);
          return;
        }
        if (this.isOpen) this.close();
        else this.open();
      },
      options,
    );
    this.#trigger.addEventListener(
      'keydown',
      event => {
        if (event.key === 'Backspace' && this.#select.multiple) {
          const last = this.#chipOptions().at(-1);
          if (last) this.#toggle(last.value, false);
          event.preventDefault();
        } else if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          this.open();
        } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          // Typing on the closed lookup starts a search with that character.
          event.preventDefault();
          this.open(event.key);
        }
      },
      options,
    );

    this.#search.addEventListener('input', () => {
      this.#searchCollapsed.clear();
      if (this.#lookup.serverSearch) {
        clearTimeout(this.#searchTimer);
        const query = this.#search.value;
        this.#searchTimer = setTimeout(() => void this.#lookup.search(query), SERVER_DELAY);
      }
      this.#renderList();
      this.#active = this.#visibleKeys.length > 0 ? 0 : -1;
      this.#highlight();
    }, options);
    this.#search.addEventListener('keydown', event => this.#onSearchKeydown(event), options);

    this.#list.addEventListener('pointerdown', event => event.preventDefault(), options); // keep focus in the search box
    this.#list.addEventListener(
      'click',
      event => {
        const target = event.target as Element;
        const option = target.closest<HTMLElement>('[role="option"], [role="treeitem"]');
        const key = option?.dataset['key'];
        if (!option || key === undefined) return;
        // The chevron of a parent opens or closes it; the rest of the row chooses.
        if (target.closest('[kp-lookup-toggle]') && option.hasAttribute('aria-expanded')) this.#setExpanded(key, option.getAttribute('aria-expanded') !== 'true');
        else this.#choose(key);
      },
      options,
    );

    // Focus leaving the trigger and the popup closes it and counts as the select's blur (frameworks mark it touched).
    for (const part of [this.#trigger, this.#popup]) {
      part.addEventListener(
        'focusout',
        event => {
          const next = event.relatedTarget;
          if (next instanceof Node && (this.#trigger.contains(next) || this.#popup.contains(next))) return;
          this.close(false);
          this.#select.dispatchEvent(new FocusEvent('blur'));
          this.#select.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        },
        options,
      );
    }

    // Clicking the label or calling select.focus() (e.g. a form focusing the first invalid control) lands on the button.
    this.#select.addEventListener('focus', () => this.#trigger.focus(), options);
    document.addEventListener(
      'pointerdown',
      event => {
        const target = event.target;
        if (this.isOpen && target instanceof Node && !this.#trigger.contains(target) && !this.#popup.contains(target)) this.close(false);
      },
      options,
    );
    const reposition = () => this.isOpen && this.#position();
    addEventListener('resize', reposition, options);
    // Follows the button while it scrolls; closes once the button is scrolled out of sight.
    addEventListener('scroll', event => {
      if (!this.isOpen || (event.target instanceof Node && this.#popup.contains(event.target))) return;
      if (isAnchorInView(this.#trigger)) this.#position();
      else this.close(false);
    }, { ...options, capture: true, passive: true });
    onLocaleChange(() => {
      this.#search.placeholder = getLocale().text.search;
      if (this.isOpen) this.#renderList();
    }, this.#abort.signal);
  }

  #onSearchKeydown(event: KeyboardEvent): void {
    const count = this.#visibleKeys.length;
    if (this.#lookup.tree && this.#onTreeKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      this.#highlight();
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        this.#active = count === 0 ? -1 : (this.#active + 1) % count;
        break;
      case 'ArrowUp':
        this.#active = count === 0 ? -1 : (this.#active - 1 + count) % count;
        break;
      case 'Home':
      case 'End':
        if (!event.ctrlKey) return; // plain Home/End move the caret in the search box
        this.#active = event.key === 'Home' ? 0 : count - 1;
        break;
      case 'PageDown':
      case 'PageUp': {
        if (count === 0) return;
        const step = this.#window?.pageRows ?? PAGE_ROWS;
        this.#active = Math.min(Math.max(0, this.#active + (event.key === 'PageDown' ? step : -step)), count - 1);
        break;
      }
      case 'Enter': {
        const key = this.#visibleKeys[this.#active];
        if (key !== undefined) this.#choose(key);
        break;
      }
      case 'Backspace': {
        // In a multiple lookup, Backspace in an empty search box removes the last chosen item.
        const last = this.#chipOptions().at(-1);
        if (!this.#select.multiple || this.#search.value !== '' || !last) return;
        this.#toggle(last.value, false);
        break;
      }
      case 'Escape':
        this.close();
        break;
      case 'Tab':
        this.close(false);
        return;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.#highlight();
  }

  /**
   * The treeview keys, mirrored in right-to-left text. They share the search box with the caret, so Left and Right act
   * on the tree only when the box is empty or the caret is already at the edge they move towards; Home and End only
   * when it is empty. Returns whether the key was used.
   */
  #onTreeKey(event: KeyboardEvent): boolean {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    const entry = this.#entries[this.#active];
    const search = this.#search;
    const empty = search.value === '';
    const rtl = getComputedStyle(this.#popup).direction === 'rtl';
    const { key } = event;
    if (key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
      const atEnd = empty || (search.selectionStart === search.value.length && search.selectionEnd === search.value.length);
      if (!atEnd || !entry?.tree?.expandable) return false;
      if (!entry.tree.expanded) this.#setExpanded(entry.key, true);
      else if (this.#active + 1 < this.#entries.length) this.#active += 1; // the first child
      return true;
    }
    if (key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
      const atStart = empty || (search.selectionStart === 0 && search.selectionEnd === 0);
      if (!atStart || !entry?.tree) return false;
      if (entry.tree.expanded) {
        this.#setExpanded(entry.key, false);
        return true;
      }
      const parent = entry.tree.parentKey === null ? -1 : this.#visibleKeys.indexOf(entry.tree.parentKey);
      if (parent < 0) return false;
      this.#active = parent;
      return true;
    }
    if ((key === 'Home' || key === 'End') && empty && this.#entries.length > 0) {
      this.#active = key === 'Home' ? 0 : this.#entries.length - 1;
      return true;
    }
    return false;
  }

  /** Opens or closes a parent of a tree (while searching: the ancestors the search opened), keeping `key` the active row. */
  #setExpanded(key: string, expand: boolean): void {
    const searching = normalizeSearch(this.#search.value) !== '';
    // While searching, the set holds what was closed; otherwise what is open.
    const set = searching ? this.#searchCollapsed : this.#expanded;
    if (expand === !searching) set.add(key);
    else set.delete(key);
    this.#renderList();
    const index = this.#visibleKeys.indexOf(key);
    this.#active = index >= 0 ? index : Math.min(Math.max(0, this.#active), this.#visibleKeys.length - 1);
    this.#highlight();
  }

  #choose(key: string): void {
    const node = this.#lookup.tree?.nodes.get(key);
    if (this.#select.multiple) {
      // Checking items keeps the list open; Escape, Tab or a click outside closes it.
      const option = [...this.#select.options].find(candidate => candidate.value === key);
      if (!option) return;
      if (node) this.#checkNode(node, lookupCheckState(node, this.#chosenKeys(), this.#lookup.selectable) !== 'true');
      else this.#toggle(key, !option.selected);
      return;
    }
    if (node && node.children.length > 0 && this.#lookup.selectable === 'leaf') {
      // A parent is not an item to choose: it opens or closes.
      const row = this.#entries[this.#visibleKeys.indexOf(key)]?.tree;
      if (row?.expandable) this.#setExpanded(key, !row.expanded);
      return;
    }
    const changed = this.#select.value !== key;
    setPropertySilently(this.#select, 'value', key);
    this.sync();
    this.close();
    if (changed) {
      this.#select.dispatchEvent(new Event('input', { bubbles: true }));
      this.#select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  #chosenKeys(): Set<string> {
    return new Set([...this.#select.selectedOptions].map(option => option.value));
  }

  /** With `multiple`: selects or clears one option (in a tree, with its descendants), and tells listeners. */
  #toggle(key: string, selected: boolean): void {
    const node = this.#lookup.tree?.nodes.get(key);
    if (node) {
      this.#checkNode(node, selected);
      return;
    }
    const option = [...this.#select.options].find(candidate => candidate.value === key);
    if (!option || option.selected === selected) return;
    option.selected = selected;
    this.sync();
    this.#select.dispatchEvent(new Event('input', { bubbles: true }));
    this.#select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /** Checks or unchecks a node of a tree with what goes with it (see `lookupSetChecked`), and tells listeners once. */
  #checkNode(node: KpLookupTreeNode, checked: boolean): void {
    const next = lookupSetChecked(node, checked, this.#chosenKeys(), this.#lookup.selectable);
    let changed = false;
    for (const option of this.#select.options) {
      const wanted = next.has(option.value);
      if (option.selected === wanted) continue;
      option.selected = wanted;
      changed = true;
    }
    if (!changed) return;
    this.sync();
    this.#select.dispatchEvent(new Event('input', { bubbles: true }));
    this.#select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  #renderList(): void {
    const { text } = getLocale();
    const query = normalizeSearch(this.#search.value);
    const tree = this.#lookup.tree;
    const entries = tree ? this.#treeEntries(tree, query) : this.#flatEntries(query);
    this.#entries = entries;
    this.#visibleKeys = entries.map(entry => entry.key);

    const threshold = Number(this.#select.getAttribute('virtual-threshold')) || VIRTUAL_THRESHOLD;
    if (shouldVirtualize(parseVirtual(this.#select.getAttribute('virtual')), entries.length, threshold)) {
      if (this.#window) {
        this.#window.refresh();
      } else {
        this.#window = new KpVirtualWindow({
          scroller: this.#list,
          container: this.#list,
          count: () => this.#entries.length,
          render: index => this.#createOption(index, true),
          keep: () => (this.#active >= 0 ? this.#active : undefined), // aria-activedescendant must point at a rendered row
          onUpdate: () => this.#markActive(),
        });
      }
    } else {
      this.#window?.destroy();
      this.#window = undefined;
      const fragment = document.createDocumentFragment();
      entries.forEach((_, index) => fragment.append(this.#createOption(index, false)));
      this.#list.replaceChildren(fragment);
    }

    const server = this.#lookup.serverSearch;
    const short = server && this.#search.value.trim().length < this.#lookup.minLength;
    const message =
      this.#state === 'loading' ? text.loading
      : this.#state === 'failed' ? text.loadFailed
      : short ? text.typeToSearch
      : this.#visibleKeys.length === 0 ? text.noResults
      : '';
    this.#status.textContent = message;
    this.#status.hidden = message === '';
  }

  /** The options that match the search, in list order. */
  #flatEntries(query: string): Entry[] {
    const fields = this.#lookup.definition?.search ?? [];
    const entries: Entry[] = [];
    // With server-search the server matched: list the last search's items (and the "All" option), as they came.
    const results = this.#lookup.serverSearch ? (this.#lookup.searchResults ?? new Set<string>()) : null;
    for (const option of this.#select.options) {
      if (option.value === '' && option.text === '') continue; // the empty placeholder option
      if (results) {
        if (results.has(option.value) || option.getAttribute('data-kp-generated') === 'all') entries.push({ key: option.value, text: option.text, selected: option.selected });
        continue;
      }
      const item = this.#lookup.itemForKey(option.value);
      const haystack = item !== undefined && fields.length > 0 ? fields.map(field => String(field(item as never) ?? '')).join(' ') : option.text;
      if (query !== '' && !normalizeSearch(haystack).includes(query)) continue;
      entries.push({ key: option.value, text: option.text, selected: option.selected });
    }
    return entries;
  }

  /**
   * The rows of a tree: options that are not items (the "All" option) first, then the visible nodes. A search shows the
   * matches with their ancestors.
   */
  #treeEntries(tree: KpLookupTree, query: string): Entry[] {
    const fields = this.#lookup.definition?.search ?? [];
    const selectable = this.#lookup.selectable;
    const multiple = this.#select.multiple;
    const chosen = new Set<string>();
    const texts = new Map<string, string>();
    const matches = new Set<string>();
    const extras: Entry[] = [];
    for (const option of this.#select.options) {
      if (option.value === '' && option.text === '') continue;
      if (option.selected) chosen.add(option.value);
      const node = tree.nodes.get(option.value);
      const haystack = node && fields.length > 0 ? fields.map(field => String(field(node.item as never) ?? '')).join(' ') : option.text;
      const matched = query === '' || normalizeSearch(haystack).includes(query);
      if (!node) {
        if (matched) extras.push({ key: option.value, text: option.text, selected: option.selected });
        continue;
      }
      texts.set(option.value, option.text);
      if (matched) matches.add(option.value);
    }

    const rows = lookupTreeRows(tree, { expanded: this.#expanded, matches: query === '' ? null : matches, collapsed: this.#searchCollapsed });
    const top = rows.filter(row => row.level === 1).length + extras.length;
    const entries: Entry[] = extras.map((extra, index) => ({
      ...extra,
      tree: { level: 1, setSize: top, posInSet: index + 1, expandable: false, expanded: false, check: null, selectable: true, parentKey: null },
    }));
    for (const row of rows) {
      const { node } = row;
      const check = multiple ? lookupCheckState(node, chosen, selectable) : null;
      const canChoose = selectable === 'any' || node.children.length === 0;
      entries.push({
        key: node.key,
        text: texts.get(node.key) ?? node.key,
        selected: multiple ? check === 'true' : canChoose && chosen.has(node.key),
        tree: {
          level: row.level,
          setSize: row.level === 1 ? top : row.setSize,
          posInSet: row.level === 1 ? row.posInSet + extras.length : row.posInSet,
          expandable: row.expandable,
          expanded: row.expanded,
          check,
          selectable: canChoose,
          parentKey: node.parent?.key ?? null,
        },
      });
    }
    return entries;
  }

  #createOption(index: number, windowed: boolean): HTMLElement {
    const entry = this.#entries[index]!;
    const li = document.createElement('li');
    li.id = `${this.#list.id}-${index}`;
    li.dataset['key'] = entry.key;
    if (entry.tree) return this.#createTreeItem(li, entry, entry.tree, index);
    li.setAttribute('role', 'option');
    li.textContent = entry.text;
    li.setAttribute('aria-selected', String(entry.selected));
    if (windowed) {
      li.setAttribute('aria-setsize', String(this.#entries.length));
      li.setAttribute('aria-posinset', String(index + 1));
    }
    if (index === this.#active) li.setAttribute('data-active', '');
    return li;
  }

  /** A row of a tree: a chevron (parents), the text, the level for the indent and the ARIA tree attributes. */
  #createTreeItem(li: HTMLElement, entry: Entry, tree: TreeEntry, index: number): HTMLElement {
    li.setAttribute('role', 'treeitem');
    li.style.setProperty('--_level', String(tree.level));
    li.setAttribute('aria-level', String(tree.level));
    li.setAttribute('aria-setsize', String(tree.setSize));
    li.setAttribute('aria-posinset', String(tree.posInSet));
    if (tree.expandable) li.setAttribute('aria-expanded', String(tree.expanded));
    if (tree.check !== null) li.setAttribute('aria-checked', tree.check);
    else if (tree.selectable) li.setAttribute('aria-selected', String(entry.selected));
    else li.setAttribute('data-unselectable', '');
    const toggle = document.createElement('span');
    toggle.setAttribute('kp-lookup-toggle', '');
    toggle.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.setAttribute('kp-lookup-label', '');
    label.textContent = entry.text;
    li.append(toggle, label);
    if (index === this.#active) li.setAttribute('data-active', '');
    return li;
  }

  /** Marks the active row among the rendered ones. */
  #markActive(): void {
    const id = `${this.#list.id}-${this.#active}`;
    for (const option of this.#list.querySelectorAll<HTMLElement>('[role="option"], [role="treeitem"]')) option.toggleAttribute('data-active', option.id === id);
  }

  #highlight(): void {
    // A windowed list renders the active row first (it may be far from the rows on screen).
    if (this.#window && this.#active >= 0) this.#window.scrollToIndex(this.#active);
    this.#markActive();
    const active = this.#window ? this.#window.elementAt(this.#active) : this.#list.children[this.#active];
    if (active) {
      this.#search.setAttribute('aria-activedescendant', active.id);
      if (!this.#window) active.scrollIntoView?.({ block: 'nearest' });
    } else {
      this.#search.removeAttribute('aria-activedescendant');
    }
  }

  /** Places the popup under the button (or above it when there is no room), aligned to the inline start. */
  #position(): void {
    placeFloating(this.#trigger, this.#popup, { placement: 'bottom', matchWidth: true });
  }

  #mirrorSelect(): void {
    const select = this.#select;
    this.#trigger.disabled = select.disabled;
    for (const name of ['aria-invalid', 'aria-describedby'] as const) {
      const value = select.getAttribute(name);
      if (value === null) this.#trigger.removeAttribute(name);
      else this.#trigger.setAttribute(name, value);
    }
    this.#trigger.toggleAttribute('aria-required', select.required);
    if (select.required) this.#trigger.setAttribute('aria-required', 'true');
    const label = select.labels?.[0];
    if (label) {
      this.#trigger.setAttribute('aria-labelledby', `${ensureId(label, 'kp-label')} ${ensureId(this.#text, 'kp-lookup-text')}`);
    }
  }
}
