import { KpBehavior, nextRovingIndex } from '@ketpsi-net/ui-core';

const ITEMS = 'button, a[href], [role="button"], [kp-lookup-trigger], input[type="checkbox"], input[type="radio"]';

/**
 * `<div kp-toolbar>`: a group of controls that is one Tab stop; arrow keys move between them (RTL-aware), Home and
 * End go to the ends. Disabled controls are skipped.
 *
 * - `orientation="vertical"`: up/down keys.
 * - Give it an `aria-label` that says what the tools act on.
 * - Text inputs inside keep their arrow keys; they are reached with Tab.
 *
 * ```html
 * <div kp-toolbar aria-label="Cash box">
 *   <button kp-button>New</button><button kp-button>Edit</button><button kp-button color="danger">Delete</button>
 * </div>
 * ```
 */
export class KpToolbar extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-toolbar';
  static readonly observedAttributes = ['orientation'];

  #current = 0;
  #observer: MutationObserver | undefined;

  get items(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>(ITEMS)].filter(item => item.closest('[kp-toolbar]') === this.host);
  }

  override connected(): void {
    const host = this.host;
    host.setAttribute('role', 'toolbar');
    const options = { signal: this.signal };
    host.addEventListener('keydown', event => this.#onKey(event), options);
    host.addEventListener(
      'focusin',
      event => {
        const index = this.items.indexOf(event.target as HTMLElement);
        if (index >= 0) {
          this.#current = index;
          this.#sync();
        }
      },
      options,
    );
    this.#observer = new MutationObserver(() => this.#sync());
    this.#observer.observe(host, { childList: true, subtree: true, attributeFilter: ['disabled'] });
    this.#sync();
  }

  override attributeChanged(name: string, _old: string | null, value: string | null): void {
    if (name === 'orientation') {
      if (value === 'vertical') this.host.setAttribute('aria-orientation', 'vertical');
      else this.host.removeAttribute('aria-orientation');
    }
  }

  override disconnected(): void {
    this.#observer?.disconnect();
    this.items.forEach(item => item.removeAttribute('tabindex'));
    this.host.removeAttribute('role');
  }

  #onKey(event: KeyboardEvent): void {
    const items = this.items;
    const current = items.indexOf(event.target as HTMLElement);
    if (current < 0) return;
    const vertical = this.host.getAttribute('orientation') === 'vertical';
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const next = nextRovingIndex(event.key, current, items.length, { orientation: vertical ? 'vertical' : 'horizontal', rtl }, index =>
      isDisabled(items[index]!),
    );
    if (next === null) return;
    event.preventDefault();
    this.#current = next;
    this.#sync();
    items[next]!.focus();
  }

  #sync(): void {
    this.#observer?.disconnect();
    const items = this.items;
    if (isDisabled(items[this.#current] ?? null)) this.#current = Math.max(0, items.findIndex(item => !isDisabled(item)));
    items.forEach((item, index) => (item.tabIndex = index === this.#current ? 0 : -1));
    this.#observer?.observe(this.host, { childList: true, subtree: true, attributeFilter: ['disabled'] });
  }
}

function isDisabled(item: HTMLElement | null): boolean {
  return !item || item.hasAttribute('disabled') || item.getAttribute('aria-disabled') === 'true';
}
