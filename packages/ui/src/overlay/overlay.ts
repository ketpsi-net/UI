import { ensureId, hidePopover, isAnchorInView, isPopoverOpen, KpBehavior, placeFloating, showPopover } from '@ketpsi-net/ui-core';

const FOCUSABLE =
  'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/**
 * `[kp-overlay]`: a small panel that opens next to a button, for a few fields or a picker (PrimeNG's `p-overlayPanel`).
 *
 * - A `[kp-overlay-trigger="id"]` button anywhere on the page opens and closes the panel with that id. The trigger gets
 *   `aria-haspopup="dialog"`, `aria-controls` and `aria-expanded`.
 * - The panel opens under its trigger (above it when there's no room), lined up with its start edge, and focuses its
 *   first control (or itself). It follows the trigger while the page scrolls and closes once the trigger is out of
 *   sight.
 * - It closes on Escape (focus goes back to the trigger), on a click outside it, and when focus leaves it. A click or
 *   focus in another popup (a lookup's or date picker's list opened from inside the panel) doesn't count as outside.
 * - The panel is a `role="dialog"` popover (give it an `aria-label` or `aria-labelledby`). The native `toggle` event
 *   fires on it when it opens or closes.
 * - `open(anchor?)`, `close()`, `toggle()` and `isOpen` do the same from code.
 *
 * ```html
 * <button kp-button type="button" kp-overlay-trigger="jump">پرش به ماه</button>
 * <div kp-overlay id="jump" aria-label="پرش به ماه">…fields…</div>
 * ```
 */
export class KpOverlay extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-overlay';

  #opener: HTMLElement | null = null;
  #whileOpen: AbortController | undefined;
  #setRole = false;
  #setTabIndex = false;

  /** The buttons that open this panel. */
  get triggers(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>(`[kp-overlay-trigger="${CSS.escape(this.host.id)}"]`)];
  }

  get isOpen(): boolean {
    return isPopoverOpen(this.host);
  }

  override connected(): void {
    const host = this.host;
    ensureId(host, 'kp-overlay');
    if (!host.hasAttribute('role')) {
      host.setAttribute('role', 'dialog');
      this.#setRole = true;
    }
    if (!host.hasAttribute('popover')) host.setAttribute('popover', 'manual');
    host.hidden = true;
    this.#decorate();
    const options = { signal: this.signal };
    // Triggers anywhere on the page, also ones added later.
    document.addEventListener('click', event => this.#onDocumentClick(event), options);
    host.addEventListener(
      'keydown',
      event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        this.close();
      },
      options,
    );
  }

  override disconnected(): void {
    this.close(false);
    if (this.#setRole) this.host.removeAttribute('role');
    if (this.#setTabIndex) this.host.removeAttribute('tabindex');
    this.#setRole = this.#setTabIndex = false;
  }

  /** Opens the panel next to `anchor` (by default the trigger that opened it last, or the first trigger). */
  open(anchor: HTMLElement | null = this.#opener ?? this.triggers[0] ?? null): void {
    const host = this.host;
    this.#decorate();
    this.#opener = anchor;
    showPopover(host);
    this.#place();
    this.#expanded(true);
    const first = host.querySelector<HTMLElement>(FOCUSABLE);
    if (first) first.focus();
    else {
      if (!host.hasAttribute('tabindex')) {
        host.tabIndex = -1;
        this.#setTabIndex = true;
      }
      host.focus();
    }

    this.#whileOpen?.abort();
    this.#whileOpen = new AbortController();
    const options = { signal: this.#whileOpen.signal, capture: true };
    document.addEventListener(
      'pointerdown',
      event => {
        if (!this.#inside(event.target) && !this.#opener?.contains(event.target as Node)) this.close(false);
      },
      options,
    );
    host.addEventListener(
      'focusout',
      event => {
        const next = event.relatedTarget;
        if (next instanceof Node && !this.#inside(next) && !this.#opener?.contains(next)) this.close(false);
      },
      { signal: this.#whileOpen.signal },
    );
    // Follows its trigger while the page scrolls; closes once the trigger is out of sight.
    addEventListener(
      'scroll',
      event => {
        if (this.#inside(event.target)) return;
        if (!this.#opener || isAnchorInView(this.#opener)) this.#place();
        else this.close(false);
      },
      { ...options, passive: true },
    );
    addEventListener('resize', () => this.#place(), { signal: this.#whileOpen.signal });
  }

  close(returnFocus = true): void {
    if (!this.isOpen) return;
    this.#whileOpen?.abort();
    this.#whileOpen = undefined;
    const hadFocus = this.host.contains(document.activeElement);
    hidePopover(this.host);
    this.#expanded(false);
    if (returnFocus && hadFocus) this.#opener?.focus();
  }

  toggle(anchor?: HTMLElement): void {
    if (this.isOpen) this.close();
    else this.open(anchor);
  }

  #place(): void {
    if (this.#opener) placeFloating(this.#opener, this.host, { placement: 'bottom', align: 'start' });
  }

  /** In the panel, or in another popup (one opened from inside it, such as a lookup's list). */
  #inside(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) return false;
    if (this.host.contains(target)) return true;
    const element = target instanceof Element ? target : target.parentElement;
    const popup = element?.closest<HTMLElement>('[popover]');
    return !!popup && popup !== this.host && isPopoverOpen(popup);
  }

  #expanded(open: boolean): void {
    for (const trigger of this.triggers) trigger.setAttribute('aria-expanded', String(open && trigger === this.#opener));
  }

  #decorate(): void {
    for (const trigger of this.triggers) {
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls', this.host.id);
      if (!trigger.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded', 'false');
      if (trigger instanceof HTMLButtonElement && !trigger.hasAttribute('type')) trigger.type = 'button';
    }
  }

  #onDocumentClick(event: MouseEvent): void {
    const trigger = (event.target as Element | null)?.closest?.<HTMLElement>(`[kp-overlay-trigger="${CSS.escape(this.host.id)}"]`);
    if (!trigger || trigger.hasAttribute('disabled') || trigger.getAttribute('aria-disabled') === 'true') return;
    if (this.isOpen && this.#opener === trigger) this.close();
    else this.open(trigger);
  }
}
