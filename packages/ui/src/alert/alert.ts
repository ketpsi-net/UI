import { getLocale, KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';

/**
 * `<div kp-alert type="warning">`: an inline message in the page.
 *
 * - `type`: `info` (default), `success`, `warning`, `danger`.
 * - `dismissible`: adds a × button. Choosing it fires a cancelable `kp-dismiss` event on the alert, then hides
 *   the alert (`hidden`) unless the event was canceled.
 * - A static alert is just content. Add `role="alert"` (urgent) or `role="status"` yourself when you insert one
 *   while the page is in use, so screen readers announce it.
 *
 * ```html
 * <div kp-alert type="warning" dismissible><strong>Note</strong> The exchange rate is from yesterday.</div>
 * ```
 */
export class KpAlert extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-alert';
  static readonly observedAttributes = ['dismissible'];

  #close: HTMLButtonElement | undefined;

  override connected(): void {
    onLocaleChange(locale => this.#close?.setAttribute('aria-label', locale.text.close), this.signal);
  }

  override attributeChanged(name: string, _old: string | null, value: string | null): void {
    if (name !== 'dismissible') return;
    if (value !== null && !this.#close) {
      const close = document.createElement('button');
      close.type = 'button';
      close.setAttribute('kp-alert-close', '');
      close.setAttribute('aria-label', getLocale().text.close);
      close.addEventListener('click', () => this.dismiss());
      this.host.append(close);
      this.#close = close;
    } else if (value === null) {
      this.#removeClose();
    }
  }

  override disconnected(): void {
    this.#removeClose();
  }

  /** Fires `kp-dismiss` and hides the alert unless the event is canceled. */
  dismiss(): void {
    const event = new CustomEvent('kp-dismiss', { bubbles: true, cancelable: true });
    if (this.host.dispatchEvent(event)) this.host.hidden = true;
  }

  #removeClose(): void {
    this.#close?.remove();
    this.#close = undefined;
  }
}
