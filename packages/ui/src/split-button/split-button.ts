import { getLocale, KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';

/** The attributes of the main button that the menu button copies, so both look like one control. */
const MIRRORED = ['variant', 'color', 'size'] as const;

/**
 * A split button: a main action and, joined to it, a button that opens a `kp-menu` of related actions.
 *
 * ```html
 * <div kp-split-button menu="export-menu">
 *   <button kp-button color="success" type="button">Export to Excel</button>
 * </div>
 * <menu kp-menu id="export-menu">
 *   <li><button>All pages</button></li>
 *   <li><button>This page</button></li>
 * </menu>
 * ```
 *
 * - The first `[kp-button]` inside is the main action; it keeps its own click handler.
 * - The menu button is the `[kp-menu-trigger]` inside, or one the behavior adds for the `menu` attribute (a chevron
 *   named with the localized `moreActions` text). An added one copies the main button's `variant`, `color` and `size`.
 * - `disabled` on the group disables both buttons; `disabled` on the main button alone leaves the menu usable.
 * - The menu opens under the whole group (see `kp-menu`), and ArrowDown on the main button opens it too.
 */
export class KpSplitButton extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-split-button';
  static readonly hosts = ['div', 'span'];
  static readonly observedAttributes = ['menu', 'disabled'];

  /** The menu button this behavior added, removed again when it goes. */
  #added: HTMLButtonElement | undefined;
  #addedRole = false;

  /** The main action: the first `[kp-button]` that doesn't open the menu. */
  get main(): HTMLElement | undefined {
    return [...this.host.querySelectorAll<HTMLElement>('[kp-button]')].find(button => !button.hasAttribute('kp-menu-trigger'));
  }

  /** The button that opens the menu. */
  get toggle(): HTMLButtonElement | undefined {
    return this.host.querySelector<HTMLButtonElement>('[kp-menu-trigger]') ?? undefined;
  }

  override connected(): void {
    const host = this.host;
    if (!host.hasAttribute('role')) {
      host.setAttribute('role', 'group');
      this.#addedRole = true;
    }
    this.#update();
    const options = { signal: this.signal };
    onLocaleChange(() => this.#name(), this.signal);
    // The main button can change or be replaced later (a framework binding); the menu button follows it.
    const observer = new MutationObserver(() => this.#update());
    observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: [...MIRRORED, 'disabled'] });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    host.addEventListener(
      'keydown',
      event => {
        const main = this.main;
        const toggle = this.toggle;
        if (!main || !toggle || event.target !== main || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        // The menu listens for these keys on its trigger; send them there.
        event.preventDefault();
        toggle.focus();
        toggle.dispatchEvent(new KeyboardEvent('keydown', { key: event.key, bubbles: true, cancelable: true }));
      },
      options,
    );
  }

  override attributeChanged(): void {
    if (this.host.isConnected) this.#update();
  }

  override disconnected(): void {
    this.#added?.remove();
    this.#added = undefined;
    if (this.#addedRole) this.host.removeAttribute('role');
    this.#addedRole = false;
  }

  #update(): void {
    const menu = this.host.getAttribute('menu');
    const own = [...this.host.querySelectorAll<HTMLButtonElement>('[kp-menu-trigger]')].find(button => button !== this.#added);
    if (own || !menu) {
      this.#added?.remove();
      this.#added = undefined;
    } else {
      if (!this.#added) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('kp-button', '');
        button.setAttribute('kp-split-button-toggle', '');
        this.host.append(button);
        this.#added = button;
      }
      this.#added.setAttribute('kp-menu-trigger', menu);
    }
    this.toggle?.setAttribute('kp-split-button-toggle', '');
    this.#mirror();
    this.#name();
  }

  /** Copies the main button's look to an added menu button, and the group's `disabled` to both. */
  #mirror(): void {
    const main = this.main;
    const added = this.#added;
    if (main && added) {
      for (const name of MIRRORED) {
        const value = main.getAttribute(name);
        if (added.getAttribute(name) === value) continue;
        if (value === null) added.removeAttribute(name);
        else added.setAttribute(name, value);
      }
    }
    const disabled = this.host.hasAttribute('disabled');
    for (const button of [main, this.toggle]) {
      if (!(button instanceof HTMLButtonElement)) continue;
      if (disabled && !button.disabled) {
        button.disabled = true;
        button.setAttribute('data-kp-disabled-by-group', '');
      } else if (!disabled && button.hasAttribute('data-kp-disabled-by-group')) {
        button.disabled = false;
        button.removeAttribute('data-kp-disabled-by-group');
      }
    }
  }

  /** A menu button without its own text or name is named with the localized `moreActions`. */
  #name(): void {
    const toggle = this.toggle;
    if (!toggle) return;
    const named = toggle.hasAttribute('aria-label') && !toggle.hasAttribute('data-kp-named');
    if (named || toggle.textContent?.trim()) return;
    toggle.setAttribute('aria-label', getLocale().text.moreActions);
    toggle.setAttribute('data-kp-named', '');
  }
}
