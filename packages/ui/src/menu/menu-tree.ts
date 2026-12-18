import { createTypeahead, ensureId, hidePopover, nextRovingIndex, placeFloating, showPopover, type KpPlaceOptions } from '@ketpsi-net/ui-core';

export const MENU_ITEMS = 'button, a[href], [role="menuitem"]';
const LEVELS = '[kp-menu], [kp-menubar], [data-kp-submenu]';
const SUBMENU = 'menu, ul, ol, [role="menu"]';

/** How long the pointer rests on an item before its submenu opens (or the open one closes). */
const HOVER_DELAY = 150;
/** The longer wait while the pointer travels toward an open submenu. */
const SAFE_DELAY = 400;

export function isDisabled(element: HTMLElement): boolean {
  return element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true';
}

export function isRtl(element: Element): boolean {
  return getComputedStyle(element).direction === 'rtl';
}

/** The menu (root or submenu) an item belongs to. */
export function levelOf(element: Element): HTMLElement | null {
  return element.closest<HTMLElement>(LEVELS);
}

/** The nested menu of an item: the menu element right after it, as in `<li><button>Export</button><menu>…</menu></li>`. */
export function submenuOf(item: Element): HTMLElement | null {
  const next = item.nextElementSibling;
  return next instanceof HTMLElement && next.matches(SUBMENU) ? next : null;
}

/** The item a submenu belongs to. */
export function parentItemOf(submenu: HTMLElement): HTMLElement | null {
  const previous = submenu.previousElementSibling;
  return previous instanceof HTMLElement && previous.matches(MENU_ITEMS) ? previous : null;
}

/** The items of one level, not those of the submenus inside it. */
export function itemsOf(level: HTMLElement): HTMLElement[] {
  return [...level.querySelectorAll<HTMLElement>(MENU_ITEMS)].filter(item => levelOf(item) === level && !item.closest('[role="separator"]'));
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Whether `point` lies inside the triangle `a`, `b`, `c` (edges included). */
export function pointInTriangle(point: Point, a: Point, b: Point, c: Point): boolean {
  const cross = (p: Point, q: Point, r: Point) => (p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y);
  const d1 = cross(point, a, b);
  const d2 = cross(point, b, c);
  const d3 = cross(point, c, a);
  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(negative && positive);
}

export interface KpMenuTreeOptions {
  /** Where the submenu of a top-level item opens. `end`: beside it (menu); `bottom`: below it (menu bar). */
  readonly rootPlacement: 'end' | 'bottom';
  /** Menu bar: hovering a top-level item only switches menus once one is open, it never opens one. */
  readonly switchOnly?: boolean;
  /** Called when the first submenu opens (`true`) and the last one closes (`false`). */
  readonly onActiveChange?: (active: boolean) => void;
}

/**
 * The shared logic of nested menus, for `kp-menu` and `kp-menubar`: marks up submenus, opens and places them, keeps the
 * chain of open submenus, and handles the keys and hover that open and close them. A submenu is the `menu`, `ul` or
 * `ol` right after an item; the owner keeps handling everything else (selecting, closing the root, the trigger).
 */
export class KpMenuTree {
  readonly #root: HTMLElement;
  readonly #options: KpMenuTreeOptions;
  readonly #typeahead = createTypeahead();
  /** The items whose submenu is open; `#chain[n]` is an item of depth `n`. */
  #chain: HTMLElement[] = [];
  #hoverTimer: ReturnType<typeof setTimeout> | undefined;
  #pointer: Point | null = null;

  constructor(root: HTMLElement, signal: AbortSignal, options: KpMenuTreeOptions) {
    this.#root = root;
    this.#options = options;
    const listen = { signal };
    root.addEventListener('pointerover', event => this.#onPointerOver(event), listen);
    root.addEventListener('pointermove', event => (this.#pointer = { x: event.clientX, y: event.clientY }), { ...listen, passive: true });
    signal.addEventListener('abort', () => this.#cancelHover(), { once: true });
  }

  /** The items whose submenus are open, outermost first. */
  get openItems(): readonly HTMLElement[] {
    return this.#chain;
  }

  /** Gives the items their roles and every item with a submenu its popup attributes. */
  decorate(): void {
    for (const item of this.#root.querySelectorAll<HTMLElement>(MENU_ITEMS)) {
      if (item.closest('[role="separator"]')) continue;
      item.setAttribute('role', 'menuitem');
      item.tabIndex = -1;
      if (item instanceof HTMLButtonElement && !item.hasAttribute('type')) item.type = 'button';

      const submenu = submenuOf(item);
      if (!submenu) continue;
      submenu.setAttribute('role', 'menu');
      submenu.setAttribute('data-kp-submenu', '');
      if (!submenu.hasAttribute('popover')) submenu.setAttribute('popover', 'manual');
      if (!this.#chain.includes(item)) submenu.hidden = true;
      if (!submenu.hasAttribute('aria-labelledby')) submenu.setAttribute('aria-labelledby', ensureId(item, 'kp-menuitem'));
      item.setAttribute('aria-haspopup', 'menu');
      item.setAttribute('aria-controls', ensureId(submenu, 'kp-submenu'));
      if (!item.hasAttribute('aria-expanded')) item.setAttribute('aria-expanded', 'false');
    }
  }

  /** How many open submenus the level of `item` is inside of: 0 for the root level. */
  depthOf(item: HTMLElement): number {
    const level = levelOf(item);
    return this.#chain.findIndex(open => submenuOf(open) === level) + 1;
  }

  /** Opens the submenu of `item` (closing a sibling's) and optionally focuses an item in it. */
  open(item: HTMLElement, focus: 'first' | 'last' | 'none' = 'none'): void {
    const submenu = submenuOf(item);
    if (!submenu || isDisabled(item)) return;
    if (item.getAttribute('aria-haspopup') !== 'menu') this.decorate();
    const depth = this.depthOf(item);
    if (this.#chain[depth] !== item) {
      const wasActive = this.#chain.length > 0;
      this.#truncate(depth, true, false);
      showPopover(submenu);
      const options: KpPlaceOptions = depth === 0 && this.#options.rootPlacement === 'bottom' ? { placement: 'bottom', offset: 2 } : { placement: 'end', offset: 0 };
      placeFloating(item, submenu, options);
      item.setAttribute('aria-expanded', 'true');
      this.#chain.push(item);
      if (!wasActive) this.#options.onActiveChange?.(true);
    }
    if (focus === 'none') return;
    const enabled = itemsOf(submenu).filter(candidate => !isDisabled(candidate));
    (focus === 'first' ? enabled[0] : enabled.at(-1))?.focus();
  }

  /** Closes the open submenus from depth `depth` on. Focus inside one of them goes to the item that opened the outermost. */
  truncate(depth: number, restoreFocus = true): void {
    this.#truncate(depth, restoreFocus, true);
  }

  #truncate(depth: number, restoreFocus: boolean, notify: boolean): void {
    if (this.#chain.length <= depth) return;
    const active = document.activeElement;
    let focusTarget: HTMLElement | null = null;
    while (this.#chain.length > depth) {
      const item = this.#chain.pop()!;
      const submenu = submenuOf(item);
      if (submenu) {
        if (active && submenu.contains(active)) focusTarget = item;
        hidePopover(submenu);
      }
      item.setAttribute('aria-expanded', 'false');
    }
    if (restoreFocus) focusTarget?.focus();
    if (notify && this.#chain.length === 0) this.#options.onActiveChange?.(false);
  }

  /** Closes every submenu. */
  closeAll(restoreFocus = false): void {
    this.#cancelHover();
    this.truncate(0, restoreFocus);
  }

  /** Closes the level `level` (a submenu) and focuses the item it belongs to. */
  closeLevel(level: HTMLElement): void {
    const parent = parentItemOf(level);
    if (!parent) return;
    this.truncate(this.depthOf(parent));
    parent.focus();
  }

  /** The key of this item's direction that opens a submenu (and the one that closes it). */
  keys(item: Element): { open: string; close: string } {
    return isRtl(item) ? { open: 'ArrowLeft', close: 'ArrowRight' } : { open: 'ArrowRight', close: 'ArrowLeft' };
  }

  /** Keys that open and close submenus. Returns whether it handled the event. */
  handleKey(event: KeyboardEvent, item: HTMLElement): boolean {
    if (event.altKey || event.ctrlKey || event.metaKey) return false;
    const level = levelOf(item);
    const isRoot = level === this.#root;
    const { open, close } = this.keys(item);
    const submenu = submenuOf(item);
    if (event.key === 'Escape' && !isRoot && level) {
      event.preventDefault();
      event.stopPropagation();
      this.closeLevel(level);
      return true;
    }
    if (submenu && (event.key === open || event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      this.open(item, 'first');
      return true;
    }
    if (event.key === close && !isRoot && level) {
      event.preventDefault();
      this.closeLevel(level);
      return true;
    }
    return false;
  }

  /** The item in `level` that a vertical arrow, Home, End or a typed letter moves to from `item` (none: -1), or `null`. */
  next(event: KeyboardEvent, level: HTMLElement, item: HTMLElement | null): HTMLElement | null {
    const items = itemsOf(level);
    const current = item ? items.indexOf(item) : -1;
    const skip = (index: number) => isDisabled(items[index]!);
    const index = nextRovingIndex(event.key, current, items.length, { orientation: 'vertical' }, skip) ?? this.#typeahead(event, items.map(candidate => candidate.textContent ?? ''), current, skip);
    return index === null ? null : (items[index] ?? null);
  }

  #cancelHover(): void {
    clearTimeout(this.#hoverTimer);
    this.#hoverTimer = undefined;
  }

  #onPointerOver(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    const target = event.target as Element;
    const item = target.closest<HTMLElement>(MENU_ITEMS);
    if (!item || !this.#root.contains(item) || item.closest('[role="separator"]')) {
      // Inside an open submenu but not on an item: the pointer arrived, so don't change menus.
      if (this.#root.contains(target) && target.closest('[data-kp-submenu]')) this.#cancelHover();
      return;
    }
    this.#cancelHover();
    const depth = this.depthOf(item);
    const open = this.#chain[depth];
    if (open === item) return;

    if (depth === 0 && this.#options.switchOnly) {
      if (this.#chain.length > 0) this.#apply(item);
      return;
    }
    if (!open && !submenuOf(item)) return;
    const delay = open && this.#towards(event, open) ? SAFE_DELAY : HOVER_DELAY;
    this.#hoverTimer = setTimeout(() => this.#apply(item), delay);
  }

  /** Hover settled on `item`: open its submenu, or close the open ones next to it, and put focus on it. */
  #apply(item: HTMLElement): void {
    this.#hoverTimer = undefined;
    if (!item.isConnected) return;
    const submenu = submenuOf(item);
    if (submenu && !isDisabled(item)) this.open(item);
    else this.truncate(this.depthOf(item), false);
    item.focus({ preventScroll: true });
  }

  /** Whether the pointer, coming from where it last was, is on its way to the submenu of `open`: inside the triangle between the two. */
  #towards(event: PointerEvent, open: HTMLElement): boolean {
    const submenu = submenuOf(open);
    const from = this.#pointer;
    if (!submenu || !from) return false;
    const rect = submenu.getBoundingClientRect();
    const [a, b]: [Point, Point] = (() => {
      switch (submenu.dataset['placement']) {
        case 'left':
          return [{ x: rect.right, y: rect.top }, { x: rect.right, y: rect.bottom }];
        case 'top':
          return [{ x: rect.left, y: rect.bottom }, { x: rect.right, y: rect.bottom }];
        case 'bottom':
          return [{ x: rect.left, y: rect.top }, { x: rect.right, y: rect.top }];
        default:
          return [{ x: rect.left, y: rect.top }, { x: rect.left, y: rect.bottom }];
      }
    })();
    return pointInTriangle({ x: event.clientX, y: event.clientY }, from, a, b);
  }
}
