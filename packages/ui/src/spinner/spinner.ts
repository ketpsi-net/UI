import { getLocale, KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';

/**
 * `<span kp-spinner>`: an indeterminate busy indicator. It is announced as a progress bar named "Loading…"
 * (localized) unless it has its own `aria-label`, or `aria-hidden="true"` when text next to it says the same.
 *
 * - `size`: `sm`, `md` (default, 1.5rem), `lg`. It uses `currentColor`.
 *
 * ```html
 * <span kp-spinner></span>
 * <span kp-spinner size="lg" aria-label="Saving"></span>
 * ```
 */
export class KpSpinner extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-spinner';

  #labelled = false;
  #roleSet = false;

  override connected(): void {
    const host = this.host;
    if (host.getAttribute('aria-hidden') === 'true') return;
    if (!host.hasAttribute('role')) {
      host.setAttribute('role', 'progressbar');
      this.#roleSet = true;
    }
    if (!host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby')) {
      this.#labelled = true;
      host.setAttribute('aria-label', getLocale().text.loading);
      onLocaleChange(locale => host.setAttribute('aria-label', locale.text.loading), this.signal);
    }
  }

  override disconnected(): void {
    if (this.#roleSet) this.host.removeAttribute('role');
    if (this.#labelled) this.host.removeAttribute('aria-label');
  }
}
