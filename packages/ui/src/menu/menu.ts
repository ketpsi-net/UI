import {
  ensureId,
  hidePopover,
  isPopoverOpen,
  KpBehavior,
  placeFloating,
  pointAnchor,
  showPopover,
  type KpVirtualAnchor,
} from '@ketpsi-net/ui-core';
import { isDisabled, itemsOf, KpMenuTree, levelOf, MENU_ITEMS, submenuOf } from './menu-tree';

const ITEMS = MENU_ITEMS;

/** Where a trigger's menu opens: under the whole split button the trigger is part of, else under the trigger. */
const anchorOf = (trigger: Element): Element => trigger.closest('[kp-split-button]') ?? trigger;

export interface KpMenuSelectDetail {
  readonly item: HTMLElement;
  /** The element the menu was opened from: the trigger, or the element right-clicked for a context menu. */
  readonly target: Element | null;
}

/**
 * A menu: `<menu kp-menu id="file-menu">` (or `ul`/`div`) with buttons or links in it, opened by
 * `<button kp-menu-trigger="file-menu">` or as a context menu of any `[kp-context-menu="file-menu"]` element.
 *
 * - Keyboard: on the trigger, Enter/Space/ArrowDown open on the first item, ArrowUp on the last. In the menu, arrows,
 *   Home/End and typing a letter move; Enter/Space choose; Escape closes and returns focus; Tab closes.
 * - Choosing an item fires `kp-menu-select` on the menu (`detail: { item, target }`) after the item's own click, then
 *   closes. A disabled item is skipped and can't be chosen.
 * - `<hr>` or `[role="separator"]` separate groups.
 * - Submenus: a `menu`, `ul` or `ol` right after an item opens beside it, to any depth. ArrowRight (ArrowLeft in a
 *   right-to-left page), Enter, Space or a click open it on its first item; ArrowLeft (mirrored) or Escape close one
 *   level and return to the parent item; hovering opens it after a short delay. Choosing an item closes every level.
 *
 * ```html
 * <button kp-button kp-menu-trigger="row-menu">Actions</button>
 * <menu kp-menu id="row-menu">
 *   <li><button>Edit</button></li>
 *   <li><button>Copy</button></li>
 *   <li role="separator"></li>
 *   <li><button class="danger">Delete</button></li>
 *   <li>
 *     <button>Export</button>
 *     <menu><li><button>Excel</button></li><li><button>PDF</button></li></menu>
 *   </li>
 * </menu>
 * ```
 */
export class KpMenu extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-menu';
  static readonly hosts = ['menu', 'ul', 'ol', 'div'];

  #opener: Element | null = null;
  #whileOpen: AbortController | undefined;
  #tree!: KpMenuTree;

  /** The items of the menu itself, not those of its submenus. */
  get items(): HTMLElement[] {
    return itemsOf(this.host);
  }

  get isOpen(): boolean {
    return isPopoverOpen(this.host);
  }

  /** The triggers that open this menu. */
  get triggers(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>(`[kp-menu-trigger="${CSS.escape(this.host.id)}"]`)];
  }

  override connected(): void {
    const host = this.host;
    ensureId(host, 'kp-menu');
    host.setAttribute('role', 'menu');
    if (!host.hasAttribute('popover')) host.setAttribute('popover', 'manual');
    host.hidden = true;
    this.#tree = new KpMenuTree(host, this.signal, { rootPlacement: 'end' });
    this.#decorate();

    const options = { signal: this.signal };
    host.addEventListener('keydown', event => this.#onMenuKey(event), options);
    host.addEventListener('click', event => this.#onMenuClick(event), options);
    // Triggers and context targets anywhere on the page, also ones added later.
    document.addEventListener('click', event => this.#onDocumentClick(event), options);
    document.addEventListener('keydown', event => this.#onTriggerKey(event), options);
    document.addEventListener('contextmenu', event => this.#onContextMenu(event), options);
  }

  override disconnected(): void {
    this.close(false);
  }

  /** Opens the menu next to `anchor` (an element or a point). `focus` picks the item that gets focus. */
  open(anchor: Element | KpVirtualAnchor, opener: Element | null, focus: 'first' | 'last' = 'first'): void {
    this.#decorate();
    this.#opener = opener;
    showPopover(this.host);
    placeFloating(anchor, this.host, { placement: 'bottom', offset: anchor instanceof Element ? 4 : 0 });
    if (opener?.hasAttribute('kp-menu-trigger')) opener.setAttribute('aria-expanded', 'true');

    const items = this.items;
    const enabled = items.filter(item => !isDisabled(item));
    (focus === 'first' ? enabled[0] : enabled.at(-1))?.focus();

    this.#whileOpen = new AbortController();
    const options = { signal: this.#whileOpen.signal, capture: true };
    document.addEventListener(
      'pointerdown',
      event => {
        const target = event.target as Node;
        if (!this.host.contains(target) && !(this.#opener?.contains(target) && this.#opener.hasAttribute('kp-menu-trigger'))) this.close(false);
      },
      options,
    );
    addEventListener('resize', () => this.close(false), options);
    addEventListener('scroll', event => !this.host.contains(event.target as Node) && this.close(false), { ...options, passive: true });
  }

  close(returnFocus = true): void {
    if (!this.isOpen) return;
    this.#tree.closeAll();
    this.#whileOpen?.abort();
    hidePopover(this.host);
    const opener = this.#opener;
    if (opener?.hasAttribute('kp-menu-trigger')) opener.setAttribute('aria-expanded', 'false');
    if (returnFocus && opener instanceof HTMLElement) opener.focus();
  }

  #decorate(): void {
    for (const trigger of this.triggers) {
      trigger.setAttribute('aria-haspopup', 'menu');
      trigger.setAttribute('aria-controls', this.host.id);
      if (!trigger.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded', 'false');
    }
    for (const element of this.host.querySelectorAll('li')) {
      if (element.getAttribute('role') !== 'separator') element.setAttribute('role', 'none');
    }
    for (const separator of this.host.querySelectorAll('hr')) separator.setAttribute('role', 'separator');
    this.#tree.decorate();
  }

  #onDocumentClick(event: MouseEvent): void {
    const trigger = (event.target as Element).closest?.(`[kp-menu-trigger="${CSS.escape(this.host.id)}"]`);
    if (!trigger || isDisabled(trigger as HTMLElement)) return;
    if (this.isOpen && this.#opener === trigger) this.close();
    else this.open(anchorOf(trigger), trigger);
  }

  #onTriggerKey(event: KeyboardEvent): void {
    const trigger = (event.target as Element).closest?.(`[kp-menu-trigger="${CSS.escape(this.host.id)}"]`);
    if (!trigger || isDisabled(trigger as HTMLElement)) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.open(anchorOf(trigger), trigger, event.key === 'ArrowUp' ? 'last' : 'first');
    }
    // Enter and Space reach the trigger as a click.
  }

  #onContextMenu(event: MouseEvent): void {
    const target = (event.target as Element).closest?.(`[kp-context-menu="${CSS.escape(this.host.id)}"]`);
    if (!target) return;
    event.preventDefault();
    // A keyboard context menu (Shift+F10, the Menu key) may have no pointer position: open at the element then.
    // `button` can't tell: Control-click on macOS reports button 0 with a real position.
    const fromKeyboard = event.clientX === 0 && event.clientY === 0;
    this.open(fromKeyboard ? target : pointAnchor(event.clientX, event.clientY), target);
  }

  #onMenuKey(event: KeyboardEvent): void {
    if (event.key === 'Tab') {
      // Put focus back on the opener first, so the browser moves on from there.
      this.close(true);
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    const item = active?.closest<HTMLElement>(ITEMS) ?? null;
    const own = item && this.host.contains(item) ? item : null;
    if (own && this.#tree.handleKey(event, own)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return;
    }
    const next = this.#tree.next(event, own ? levelOf(own) ?? this.host : this.host, own);
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }

  #onMenuClick(event: MouseEvent): void {
    const item = (event.target as Element).closest<HTMLElement>(ITEMS);
    if (!item || !this.host.contains(item)) return;
    if (isDisabled(item)) {
      event.preventDefault();
      return;
    }
    if (submenuOf(item)) {
      // A click (or Enter / Space) on an item with a submenu opens it; it is not a choice.
      event.preventDefault();
      this.#tree.open(item, event.detail === 0 ? 'first' : 'none');
      return;
    }
    const detail: KpMenuSelectDetail = { item, target: this.#opener };
    this.host.dispatchEvent(new CustomEvent('kp-menu-select', { bubbles: true, detail }));
    this.close(!(item instanceof HTMLAnchorElement));
  }
}
