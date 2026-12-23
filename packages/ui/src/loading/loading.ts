import { getLocale, KpBehavior, onLocaleChange, upgrade } from '@ketpsi/ui-core';
import { ensureDefined } from '../internal/ensure-defined';

/**
 * `kp-loading` on any element covers it with a spinner and blocks it (`inert`, `aria-busy`) until the attribute is
 * removed. The attribute's value is the text shown; empty shows "Loading…" (localized). On `<body>` it covers the
 * whole window.
 *
 * ```html
 * <section kp-loading="Saving…">…</section>
 * ```
 *
 * In code, `withLoading(promise, element)` sets and removes it for you.
 */
export class KpLoading extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-loading';

  #overlay: HTMLElement | undefined;
  #text: HTMLElement | undefined;
  #madeInert = false;
  #madeRelative = false;

  override connected(): void {
    const host = this.host;
    if (host !== document.body && getComputedStyle(host).position === 'static') {
      host.style.position = 'relative';
      this.#madeRelative = true;
    }
    if (!host.inert) {
      host.inert = true;
      this.#madeInert = true;
    }
    host.setAttribute('aria-busy', 'true');

    const overlay = document.createElement('div');
    overlay.setAttribute('kp-loading-overlay', '');
    const spinner = document.createElement('span');
    spinner.setAttribute('kp-spinner', '');
    spinner.setAttribute('size', 'lg');
    spinner.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.setAttribute('kp-loading-text', '');
    overlay.append(spinner, text);
    host.append(overlay);
    this.#overlay = overlay;
    this.#text = text;
    this.#renderText();
    onLocaleChange(() => this.#renderText(), this.signal);
  }

  override attributeChanged(): void {
    this.#renderText();
  }

  override disconnected(): void {
    const host = this.host;
    this.#overlay?.remove();
    host.removeAttribute('aria-busy');
    if (this.#madeInert) host.inert = false;
    if (this.#madeRelative) host.style.position = '';
  }

  #renderText(): void {
    if (this.#text) this.#text.textContent = this.host.getAttribute(KpLoading.attribute) || getLocale().text.loading;
  }
}

const pending = new WeakMap<Element, number>();
/** Elements whose `kp-loading` withLoading added, so only those lose it again. */
const addedBy = new WeakSet<Element>();

/**
 * Covers `target` (default: the whole window) with the loading overlay while `work` runs and returns its result.
 * Overlapping calls on the same element keep the overlay until the last one ends. A `kp-loading` the page had set
 * itself stays when the work ends.
 *
 * ```ts
 * const saved = await withLoading(api.save(cashBox), form);
 * ```
 */
export async function withLoading<T>(work: Promise<T> | (() => Promise<T>), target: HTMLElement = document.body, text = ''): Promise<T> {
  ensureDefined(KpLoading);
  pending.set(target, (pending.get(target) ?? 0) + 1);
  if (!target.hasAttribute(KpLoading.attribute)) {
    target.setAttribute(KpLoading.attribute, text);
    addedBy.add(target);
  }
  upgrade(target);
  try {
    return await (typeof work === 'function' ? work() : work);
  } finally {
    const left = (pending.get(target) ?? 1) - 1;
    pending.set(target, left);
    if (left === 0 && addedBy.has(target)) {
      addedBy.delete(target);
      target.removeAttribute(KpLoading.attribute);
    }
  }
}
