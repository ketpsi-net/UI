import { ensureId, getLocale, KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';

/** `detail` of `kp-app-nav-drawer`. */
export interface KpAppNavDrawerDetail {
  readonly open: boolean;
}

/** `detail` of `kp-app-nav-collapsed`. */
export interface KpAppNavCollapsedDetail {
  readonly collapsed: boolean;
}

/** The wide layout. Keep in sync with the `@media` rules in `app-shell.css` (`48rem`). */
const WIDE = '(min-width: 48rem)';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * `<div kp-app-shell>`: the frame of an application: a header on top, a navigation at the inline start and the main
 * content that scrolls on its own. Mobile-first and right-to-left aware (the navigation is at the right in RTL).
 *
 * Parts (children of the shell, at any depth):
 * - `[kp-app-header]`: the top bar.
 * - `[kp-app-nav-toggle]`: a button (usually in the header) that opens and closes the navigation drawer on narrow
 *   screens. It gets `aria-controls` and `aria-expanded`; without text and `aria-label` it is named by the locale.
 * - `[kp-app-nav]`: the navigation (`<nav aria-label="…">`). A link with `aria-current="page"` is highlighted.
 *   Inside it, `[kp-app-nav-label]` marks the text of an item: it is hidden (but still names the link) in the icon rail.
 * - `[kp-app-nav-collapse]`: an optional button that collapses the navigation to an icon rail and back (wide screens).
 * - `[kp-app-main]`: the content.
 *
 * Wide screens (`min-width: 48rem`): the navigation is a column; `collapsed` turns it into a rail; `storage-key`
 * remembers `collapsed` in `localStorage` (the stored value wins over the attribute).
 * Narrow screens: the navigation is a drawer from the inline-start edge. Opening it moves focus into it and makes the
 * header and main `inert`; Escape, a click on the dimmed area and a click on a link inside it close it and give focus
 * back to the toggle. Going wide closes it.
 *
 * Events (bubble): `kp-app-nav-drawer` (`detail: { open }`) and `kp-app-nav-collapsed` (`detail: { collapsed }`),
 * fired for user changes and for `open`/`collapsed` set from code.
 *
 * ```html
 * <div kp-app-shell storage-key="inbox-nav">
 *   <header kp-app-header><button kp-app-nav-toggle aria-label="Menu">☰</button><h1>Inbox</h1></header>
 *   <nav kp-app-nav aria-label="Main"><a href="/inbox" aria-current="page"><span kp-app-nav-label>Inbox</span></a></nav>
 *   <main kp-app-main>…</main>
 * </div>
 * ```
 */
export class KpAppShell extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-app-shell';
  static readonly hosts = ['div', 'section'];
  static readonly observedAttributes = ['collapsed'];

  #open = false;
  #lastCollapsed = false;
  #connected = false;
  #query: MediaQueryList | undefined;
  #observer: MutationObserver | undefined;
  /** Elements this behavior made inert, so it only removes its own marks. */
  readonly #inerted = new Set<Element>();

  /** Whether the drawer is open. Only meaningful on narrow screens: on wide ones it is always `false`. */
  get open(): boolean {
    return this.#open && this.#narrow;
  }

  set open(value: boolean) {
    if (value) this.openDrawer();
    else this.closeDrawer();
  }

  /** Whether the navigation is the icon rail (wide screens). Setting it fires `kp-app-nav-collapsed`. */
  get collapsed(): boolean {
    return this.host.hasAttribute('collapsed');
  }

  set collapsed(value: boolean) {
    this.host.toggleAttribute('collapsed', value);
    this.#collapsedChanged();
  }

  get #narrow(): boolean {
    return !(this.#query?.matches ?? false);
  }

  #part(name: string): HTMLElement | null {
    for (const element of this.host.querySelectorAll<HTMLElement>(`[${name}]`)) {
      if (element.closest('[kp-app-shell]') === this.host) return element;
    }
    return null;
  }

  override connected(): void {
    const options = { signal: this.signal };
    const host = this.host;
    this.#query = typeof matchMedia === 'function' ? matchMedia(WIDE) : undefined;
    this.#query?.addEventListener('change', () => this.#onViewport(), options);

    host.addEventListener('click', event => this.#onClick(event), options);
    document.addEventListener('keydown', event => this.#onKey(event), options);
    onLocaleChange(() => this.#sync(), this.signal);
    this.#observer = new MutationObserver(() => this.#sync());
    this.#observer.observe(host, { childList: true, subtree: true });

    this.#load();
    this.#lastCollapsed = this.collapsed;
    this.#connected = true;
    this.#sync();
  }

  /** Attribute changes arrive asynchronously; the setter has usually handled this one already. */
  override attributeChanged(name: string): void {
    if (name === 'collapsed' && this.#connected) this.#collapsedChanged();
  }

  #collapsedChanged(): void {
    if (!this.#connected || this.collapsed === this.#lastCollapsed) return;
    this.#lastCollapsed = this.collapsed;
    this.#save();
    this.#sync();
    this.#fire('kp-app-nav-collapsed', { collapsed: this.collapsed });
  }

  override disconnected(): void {
    this.#observer?.disconnect();
    for (const element of this.#inerted) element.removeAttribute('inert');
    this.#inerted.clear();
    // The attribute is already gone, so #part (which looks for the owning shell) cannot be used here.
    this.host.querySelector('[kp-app-nav]')?.removeAttribute('inert');
    this.host.removeAttribute('data-nav-open');
    const toggle = this.host.querySelector('[kp-app-nav-toggle]');
    toggle?.removeAttribute('aria-expanded');
    toggle?.removeAttribute('aria-controls');
    this.#open = false;
  }

  /** Opens the drawer and moves focus into it. Does nothing on wide screens. */
  openDrawer(): void {
    if (!this.#narrow || this.#open) return;
    this.#open = true;
    this.#sync();
    this.#focusInto();
    this.#fire('kp-app-nav-drawer', { open: true });
  }

  /** Closes the drawer and gives focus back to the toggle. */
  closeDrawer(restoreFocus = true): void {
    if (!this.#open) return;
    this.#open = false;
    const nav = this.#part('kp-app-nav');
    const active = document.activeElement;
    const focusWasInside = !active || active === document.body || (nav?.contains(active) ?? false);
    this.#sync();
    if (restoreFocus && focusWasInside) this.#part('kp-app-nav-toggle')?.focus();
    this.#fire('kp-app-nav-drawer', { open: false });
  }

  /** Opens the drawer when closed and closes it when open. */
  toggleDrawer(): void {
    if (this.open) this.closeDrawer();
    else this.openDrawer();
  }

  #onViewport(): void {
    if (!this.#narrow && this.#open) {
      this.#open = false;
      this.#fire('kp-app-nav-drawer', { open: false });
    }
    this.#sync();
  }

  #onClick(event: MouseEvent): void {
    const target = event.target;
    if (target === this.host) {
      // The dimmed area is the host's ::before; a click on it is a click on the host itself.
      if (this.open) this.closeDrawer();
      return;
    }
    if (!(target instanceof Element)) return;
    const toggle = this.#part('kp-app-nav-toggle');
    if (toggle?.contains(target)) {
      this.toggleDrawer();
      return;
    }
    const collapse = this.#part('kp-app-nav-collapse');
    if (collapse?.contains(target)) {
      this.collapsed = !this.collapsed;
      return;
    }
    const nav = this.#part('kp-app-nav');
    if (this.open && nav?.contains(target) && target.closest('a[href]')) this.closeDrawer();
  }

  #onKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || !this.open) return;
    event.preventDefault();
    this.closeDrawer();
  }

  #focusInto(): void {
    const nav = this.#part('kp-app-nav');
    if (!nav) return;
    const target = nav.querySelector<HTMLElement>('[aria-current="page"]') ?? nav.querySelector<HTMLElement>(FOCUSABLE);
    if (target) target.focus();
    else {
      nav.tabIndex = -1;
      nav.focus();
    }
  }

  /** Makes the markup match the state: ids, ARIA, `inert` and the drawer mark. Safe to call repeatedly. */
  #sync(): void {
    const { text } = getLocale();
    const host = this.host;
    const nav = this.#part('kp-app-nav');
    const narrow = this.#narrow;
    const drawerOpen = this.#open && narrow;
    host.toggleAttribute('data-nav-open', drawerOpen);

    if (nav) {
      const id = ensureId(nav, 'kp-app-nav');
      // A closed drawer is off screen: keep it out of the Tab order and the accessibility tree.
      nav.toggleAttribute('inert', narrow && !drawerOpen);
      const toggle = this.#part('kp-app-nav-toggle');
      if (toggle) {
        if (toggle instanceof HTMLButtonElement && !toggle.hasAttribute('type')) toggle.type = 'button';
        toggle.setAttribute('aria-controls', id);
        toggle.setAttribute('aria-expanded', String(drawerOpen));
        if (!toggle.textContent?.trim() && !toggle.hasAttribute('aria-labelledby') && (!toggle.hasAttribute('aria-label') || toggle.hasAttribute('data-kp-labelled'))) {
          toggle.setAttribute('aria-label', text.openNavigation);
          toggle.setAttribute('data-kp-labelled', '');
        }
      }
      const collapse = this.#part('kp-app-nav-collapse');
      if (collapse) {
        if (collapse instanceof HTMLButtonElement && !collapse.hasAttribute('type')) collapse.type = 'button';
        collapse.setAttribute('aria-controls', id);
        collapse.setAttribute('aria-expanded', String(!this.collapsed));
        if (!collapse.textContent?.trim() && !collapse.hasAttribute('aria-labelledby') && (!collapse.hasAttribute('aria-label') || collapse.hasAttribute('data-kp-labelled'))) {
          collapse.setAttribute('aria-label', this.collapsed ? text.expandNavigation : text.collapseNavigation);
          collapse.setAttribute('data-kp-labelled', '');
        }
      }
    }

    // The page behind the open drawer: everything in the shell except the navigation.
    for (const child of [...host.children]) {
      if (child === nav || (nav && child.contains(nav))) continue;
      if (drawerOpen) {
        child.setAttribute('inert', '');
        this.#inerted.add(child);
      }
    }
    for (const child of [...this.#inerted]) {
      if (!drawerOpen || !child.isConnected) {
        child.removeAttribute('inert');
        this.#inerted.delete(child);
      }
    }
  }

  #fire(type: string, detail: KpAppNavDrawerDetail | KpAppNavCollapsedDetail): void {
    this.host.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  }

  #save(): void {
    const key = this.host.getAttribute('storage-key');
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({ collapsed: this.collapsed }));
    } catch {
      // storage full or blocked: the state is just not remembered
    }
  }

  #load(): void {
    const key = this.host.getAttribute('storage-key');
    if (!key) return;
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (typeof data !== 'object' || data === null) return;
      const { collapsed } = data as { collapsed?: unknown };
      if (typeof collapsed === 'boolean') this.host.toggleAttribute('collapsed', collapsed);
    } catch {
      // unreadable value: keep the attribute
    }
  }
}
