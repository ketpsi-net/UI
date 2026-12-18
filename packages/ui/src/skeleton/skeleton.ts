import { getLocale, KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';

/**
 * `[kp-skeleton]`: a group that shows its content as placeholder blocks while it is loading. Put it around fields,
 * buttons, headings, text and images; while `loading` is set they all keep their size and place but show a
 * shimmering block instead of their value, so the page doesn't jump when the data arrives.
 *
 * - `loading`: the group is loading. Present means loading, except `loading="false"`, so a framework can bind
 *   `loading="true"` / `"false"` directly. The `loading` property reads and sets it.
 * - While loading the group is `inert` (no focus, clicks or typing reach the controls) and `aria-busy="true"`, and a
 *   status before it announces "Loading…" (localized) to screen readers.
 * - Styled as blocks: form controls, buttons, labels, legends, headings, paragraphs, images, `kp-list`, a lookup's
 *   button, a file box, badges, and anything marked `kp-skeleton-item`. `kp-skeleton-skip` keeps an element (and
 *   what it contains) as it is. Field hints, errors, prefixes and suffixes are hidden.
 *
 * ```html
 * <form kp-form kp-skeleton loading>
 *   <div kp-field><label>Name</label><input name="name"></div>
 *   <button kp-button type="submit">Save</button>
 * </form>
 * ```
 * ```ts
 * getBehavior(form, KpSkeleton)!.loading = false; // or form.removeAttribute('loading')
 * ```
 */
export class KpSkeleton extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-skeleton';
  static readonly observedAttributes = ['loading'];

  /** Live region before the group: inside it, `inert` would hide it from assistive technology. */
  #status: HTMLElement | null = null;
  #setInert = false;
  #setBusy = false;

  /** Whether the group is loading: the `loading` attribute is present and not `"false"`. */
  get loading(): boolean {
    const value = this.host.getAttribute('loading');
    return value !== null && value !== 'false';
  }

  set loading(loading: boolean) {
    if (loading) this.host.setAttribute('loading', '');
    else this.host.removeAttribute('loading');
  }

  override connected(): void {
    onLocaleChange(locale => {
      if (this.#status?.textContent) this.#status.textContent = locale.text.loading;
    }, this.signal);
    this.#apply();
  }

  override attributeChanged(name: string): void {
    if (name === 'loading') this.#apply();
  }

  override disconnected(): void {
    this.#stop();
    this.#status?.remove();
    this.#status = null;
  }

  #apply(): void {
    if (this.loading) this.#start();
    else this.#stop();
  }

  #start(): void {
    const host = this.host;
    // The attribute, not the property: it is what the author would have set, and it works everywhere.
    if (!host.hasAttribute('inert')) {
      host.setAttribute('inert', '');
      this.#setInert = true;
    }
    if (host.getAttribute('aria-busy') !== 'true') {
      host.setAttribute('aria-busy', 'true');
      this.#setBusy = true;
    }
    if (!this.#status) {
      // Made empty, then filled: a live region announces content added after it is in the page.
      const status = document.createElement('span');
      status.setAttribute('kp-skeleton-status', '');
      status.setAttribute('role', 'status');
      host.before(status);
      this.#status = status;
    }
    const status = this.#status;
    queueMicrotask(() => {
      if (this.loading && status === this.#status) status.textContent = getLocale().text.loading;
    });
  }

  #stop(): void {
    const host = this.host;
    if (this.#setInert) host.removeAttribute('inert');
    if (this.#setBusy) host.removeAttribute('aria-busy');
    this.#setInert = false;
    this.#setBusy = false;
    if (this.#status) this.#status.textContent = '';
  }
}
