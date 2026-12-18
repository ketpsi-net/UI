import { KpBehavior } from '@ketpsi-net/ui-core';
import { markBusy } from '../busy/busy';

/**
 * `<button kp-button>` / `<a kp-button>`: a themed button. Appearance comes from the `variant`, `color` and `size`
 * attributes through CSS; this behavior only handles the `loading` state.
 *
 * While `loading` is set the button is disabled (a link swallows clicks) and `aria-busy`. It shows the
 * [kp-busy](../busy/busy.ts) ring running around it; `loading="spinner"` shows a spinner inside it instead.
 */
export class KpButton extends KpBehavior<HTMLButtonElement | HTMLAnchorElement> {
  static readonly attribute = 'kp-button';
  static readonly hosts = ['button', 'a'];
  static readonly observedAttributes = ['loading'];

  #spinner: HTMLSpanElement | undefined;
  #releaseRing: (() => void) | undefined;
  /** True when this behavior disabled the button, so it only re-enables what it disabled itself. */
  #disabledByLoading = false;

  override connected(): void {
    // Links can't be disabled natively; swallow clicks while loading.
    this.host.addEventListener(
      'click',
      event => {
        if (this.host.hasAttribute('loading')) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      { signal: this.signal, capture: true },
    );
  }

  override attributeChanged(name: string, _oldValue: string | null, newValue: string | null): void {
    if (name === 'loading') this.#setLoading(newValue !== null, newValue === 'spinner');
  }

  override disconnected(): void {
    this.#setLoading(false);
  }

  #setLoading(loading: boolean, spinner = false): void {
    const host = this.host;
    host.toggleAttribute('aria-busy', loading);

    if (host instanceof HTMLButtonElement) {
      if (loading && !host.disabled) {
        host.disabled = true;
        this.#disabledByLoading = true;
      } else if (!loading && this.#disabledByLoading) {
        host.disabled = false;
        this.#disabledByLoading = false;
      }
    } else if (loading) {
      host.setAttribute('aria-disabled', 'true');
    } else {
      host.removeAttribute('aria-disabled');
    }

    const ring = loading && !spinner;
    if (ring && !this.#releaseRing) this.#releaseRing = markBusy(host);
    else if (!ring && this.#releaseRing) {
      this.#releaseRing();
      this.#releaseRing = undefined;
    }

    if (loading && spinner && !this.#spinner) {
      this.#spinner = document.createElement('span');
      this.#spinner.setAttribute('kp-button-spinner', '');
      this.#spinner.setAttribute('aria-hidden', 'true');
      host.prepend(this.#spinner);
    } else if (!(loading && spinner) && this.#spinner) {
      this.#spinner.remove();
      this.#spinner = undefined;
    }
  }
}
