import { KpBehavior, nextRovingIndex } from '@ketpsi-net/ui-core';
import { isDisabled, isRtl, itemsOf, KpMenuTree, levelOf, MENU_ITEMS, parentItemOf, submenuOf } from '../menu/menu-tree';
import type { KpMenuSelectDetail } from '../menu/menu';

/**
 * A menu bar: a horizontal row of top-level items, each of which may open a submenu (nested to any depth, see
 * `kp-menu`). The submenu of a top-level item opens below it, above when there is no room.
 *
 * ```html
 * <menu kp-menubar>
 *   <li><button>File</button>
 *     <menu>
 *       <li><button>New</button></li>
 *       <li><button>Export</button>
 *         <menu><li><button>Excel</button></li><li><button>PDF</button></li></menu>
 *       </li>
 *     </menu>
 *   </li>
 *   <li><button>Help</button></li>
 * </menu>
 * ```
 *
 * - One top-level item is in the tab order (roving tabindex); ArrowRight / ArrowLeft (mirrored in a right-to-left
 *   page), Home and End move between them.
 * - ArrowDown, Enter and Space open the item's submenu on its first item, ArrowUp on the last. A click toggles it.
 * - Once a menu is open, hovering or arrowing to another top-level item switches to its menu.
 * - Choosing an item (not one that opens a submenu) fires `kp-menu-select` on the bar (`detail: { item, target }`, where
 *   `target` is the top-level item the menu came from, `null` for a top-level item chosen directly) and closes the menus.
 *   Escape closes one level and returns to the item above; Tab and a click outside close all.
 */
export class KpMenubar extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-menubar';
  static readonly hosts = ['menu', 'ul', 'ol', 'div', 'nav'];

  #tree!: KpMenuTree;
  #whileOpen: AbortController | undefined;

  /** The top-level items. */
  get items(): HTMLElement[] {
    return itemsOf(this.host);
  }

  /** Whether a menu of the bar is open. */
  get isOpen(): boolean {
    return this.#tree.openItems.length > 0;
  }

  override connected(): void {
    const host = this.host;
    host.setAttribute('role', 'menubar');
    this.#tree = new KpMenuTree(host, this.signal, {
      rootPlacement: 'bottom',
      switchOnly: true,
      onActiveChange: active => (active ? this.#watchOutside() : this.#whileOpen?.abort()),
    });
    this.#decorate();

    const options = { signal: this.signal };
    host.addEventListener('keydown', event => this.#onKey(event), options);
    host.addEventListener('click', event => this.#onClick(event), options);
    host.addEventListener('focusin', event => this.#onFocusIn(event), options);
    // Items added or removed later (a framework binding).
    const observer = new MutationObserver(() => this.#decorate());
    observer.observe(host, { subtree: true, childList: true });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }

  override disconnected(): void {
    this.close(false);
  }

  /** Closes every open menu. */
  close(returnFocus = true): void {
    const top = this.#tree?.openItems[0];
    this.#tree?.closeAll();
    this.#whileOpen?.abort();
    if (returnFocus) top?.focus();
  }

  /** Opens the menu of a top-level item. */
  open(item: HTMLElement, focus: 'first' | 'last' | 'none' = 'first'): void {
    this.#tree.open(item, focus);
  }

  #decorate(): void {
    const host = this.host;
    for (const element of host.querySelectorAll('li')) {
      if (element.getAttribute('role') !== 'separator') element.setAttribute('role', 'none');
    }
    for (const separator of host.querySelectorAll('hr')) separator.setAttribute('role', 'separator');
    this.#tree.decorate();
    const items = this.items;
    const current = items.find(item => item.hasAttribute('data-kp-current')) ?? items.find(item => !isDisabled(item));
    for (const item of items) {
      item.tabIndex = item === current ? 0 : -1;
      if (item === current) item.setAttribute('data-kp-current', '');
      else item.removeAttribute('data-kp-current');
    }
  }

  /** Outside clicks, resize and scroll close the menus while any is open. */
  #watchOutside(): void {
    this.#whileOpen?.abort();
    this.#whileOpen = new AbortController();
    const options = { signal: this.#whileOpen.signal, capture: true };
    document.addEventListener('pointerdown', event => !this.host.contains(event.target as Node) && this.close(false), options);
    addEventListener('resize', () => this.close(false), options);
    addEventListener('scroll', event => !this.host.contains(event.target as Node) && this.close(false), { ...options, passive: true });
  }

  #onFocusIn(event: FocusEvent): void {
    const item = (event.target as Element).closest<HTMLElement>(MENU_ITEMS);
    if (!item || levelOf(item) !== this.host) return;
    for (const other of this.items) {
      other.tabIndex = other === item ? 0 : -1;
      other.toggleAttribute('data-kp-current', other === item);
    }
  }

  /** The top-level item that the open chain started from. */
  #topOf(item: HTMLElement): HTMLElement {
    let current = item;
    for (let level = levelOf(current); level && level !== this.host; level = levelOf(current)) {
      const parent = parentItemOf(level);
      if (!parent) break;
      current = parent;
    }
    return current;
  }

  /** Moves from top-level item `from` to the one the arrow `key` points at, switching menus when one is open. */
  #moveTop(event: KeyboardEvent, from: HTMLElement, intoMenu: boolean): boolean {
    const items = this.items;
    const next = nextRovingIndex(event.key, items.indexOf(from), items.length, { orientation: 'horizontal', rtl: isRtl(this.host) }, index => isDisabled(items[index]!));
    if (next === null) return false;
    event.preventDefault();
    const target = items[next]!;
    const switching = this.isOpen;
    target.focus();
    if (switching) {
      if (submenuOf(target)) this.#tree.open(target, intoMenu ? 'first' : 'none');
      else this.#tree.closeAll();
    }
    return true;
  }

  #onKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const item = (event.target as Element).closest<HTMLElement>(MENU_ITEMS);
    if (!item || !this.host.contains(item)) return;
    if (event.key === 'Tab') {
      this.close(true);
      return;
    }
    const isTop = levelOf(item) === this.host;
    const { open, close } = this.#tree.keys(item);

    if (isTop) {
      if (event.key === 'Escape') {
        if (this.isOpen) {
          event.preventDefault();
          this.close(true);
        }
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        if (submenuOf(item) && !isDisabled(item)) {
          event.preventDefault();
          this.#tree.open(item, event.key === 'ArrowUp' ? 'last' : 'first');
        }
        return;
      }
      this.#moveTop(event, item, false);
      return;
    }

    // Inside a menu: the horizontal arrows travel along the bar when they have nothing to open or close.
    const top = this.#topOf(item);
    const level = levelOf(item);
    const parent = level ? parentItemOf(level) : null;
    if (event.key === open && !submenuOf(item)) {
      this.#moveTop(event, top, true);
      return;
    }
    if (event.key === close && parent === top) {
      this.#moveTop(event, top, true);
      return;
    }
    if (this.#tree.handleKey(event, item)) return;
    const next = level ? this.#tree.next(event, level, item) : null;
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }

  #onClick(event: MouseEvent): void {
    const item = (event.target as Element).closest<HTMLElement>(MENU_ITEMS);
    if (!item || !this.host.contains(item)) return;
    if (isDisabled(item)) {
      event.preventDefault();
      return;
    }
    const isTop = levelOf(item) === this.host;
    if (submenuOf(item)) {
      event.preventDefault();
      if (isTop && this.#tree.openItems[0] === item && event.detail !== 0) this.close(false);
      else this.#tree.open(item, event.detail === 0 ? 'first' : 'none');
      return;
    }
    const top = this.#topOf(item);
    const detail: KpMenuSelectDetail = { item, target: isTop ? null : top };
    this.host.dispatchEvent(new CustomEvent('kp-menu-select', { bubbles: true, detail }));
    this.close(!isTop && !(item instanceof HTMLAnchorElement));
  }
}
