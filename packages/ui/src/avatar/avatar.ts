import { KpBehavior } from '@ketpsi-net/ui-core';

const COLORS = ['primary', 'success', 'warning', 'danger', 'neutral'] as const;

/**
 * `[kp-avatar]`: a person's or a company's picture in a circle, with initials when there is no picture.
 *
 * - An `<img>` inside is the picture. Until it loads, when it has no `src`, or when it fails to load, the avatar shows
 *   its fallback instead (`data-fallback` on the host), so a broken logo URL never shows a broken image.
 * - The fallback is the avatar's own text when it has some, else the initials of `name` (the first letters of its
 *   first two words), else a person outline.
 * - `name` also names the avatar for screen readers (`role="img"` and `aria-label`) unless it has its own
 *   `aria-label`, and picks its color (the same name always gets the same one) unless `color` is set: `primary`,
 *   `success`, `warning`, `danger` or `neutral`.
 * - `size`: `sm`, `md` (default), `lg` or `xl`. `shape="square"`: a rounded square instead of a circle.
 *
 * ```html
 * <span kp-avatar name="مریم احمدی"></span>
 * <span kp-avatar name="بانک ملت" size="xl"><img src="/logos/mellat.png" alt=""></span>
 * ```
 */
export class KpAvatar extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-avatar';
  static readonly observedAttributes = ['name', 'color'];

  #initials: HTMLElement | undefined;
  #image: HTMLImageElement | null = null;
  #src = '';
  #loaded = false;
  #setRole = false;
  #setLabel = false;

  override connected(): void {
    const host = this.host;
    const options = { signal: this.signal };
    // `load` and `error` don't bubble.
    host.addEventListener('load', event => this.#onImage(event, true), { ...options, capture: true });
    host.addEventListener('error', event => this.#onImage(event, false), { ...options, capture: true });
    const observer = new MutationObserver(() => this.#update());
    observer.observe(host, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src'] });
    this.signal.addEventListener('abort', () => observer.disconnect());
    this.#update();
  }

  override attributeChanged(): void {
    this.#update();
  }

  override disconnected(): void {
    this.#initials?.remove();
    this.#initials = undefined;
    const host = this.host;
    host.removeAttribute('data-fallback');
    host.removeAttribute('data-text');
    host.removeAttribute('data-color');
    if (this.#setRole) host.removeAttribute('role');
    if (this.#setLabel) host.removeAttribute('aria-label');
    this.#setRole = this.#setLabel = false;
  }

  #onImage(event: Event, loaded: boolean): void {
    if (event.target !== this.#image) return;
    this.#loaded = loaded;
    this.#update();
  }

  #update(): void {
    const host = this.host;
    const image = host.querySelector('img');
    const src = image?.getAttribute('src') ?? '';
    if (image !== this.#image || src !== this.#src) {
      this.#image = image;
      this.#src = src;
      // An image that finished loading before we looked (e.g. from the cache) fires no more events.
      this.#loaded = !!image && src !== '' && image.complete && image.naturalWidth > 0;
    }

    const name = (host.getAttribute('name') ?? '').trim();
    const ownText = [...host.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== '');
    const initials = ownText ? '' : initialsOf(name);
    if (initials) {
      if (!this.#initials) {
        this.#initials = document.createElement('span');
        this.#initials.setAttribute('kp-avatar-initials', '');
        this.#initials.setAttribute('aria-hidden', 'true');
      }
      if (this.#initials.textContent !== initials) this.#initials.textContent = initials;
      if (this.#initials.parentNode !== host) host.append(this.#initials);
    } else this.#initials?.remove();

    host.toggleAttribute('data-fallback', !(image && this.#loaded));
    host.toggleAttribute('data-text', ownText);
    const color = host.getAttribute('color');
    if (!color && name) host.setAttribute('data-color', COLORS[hash(name) % COLORS.length]!);
    else host.removeAttribute('data-color');

    if (name && (this.#setLabel || !host.hasAttribute('aria-label'))) {
      host.setAttribute('aria-label', name);
      this.#setLabel = true;
      if (!host.hasAttribute('role')) {
        host.setAttribute('role', 'img');
        this.#setRole = true;
      }
    } else if (this.#setLabel) {
      host.removeAttribute('aria-label');
      this.#setLabel = false;
      if (this.#setRole) host.removeAttribute('role');
      this.#setRole = false;
    }
  }
}

/** The first letters of the first two words: "مریم احمدی" → "م‌ا" (kept apart, so Persian letters don't join). */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/u).filter(Boolean);
  const letters = words.slice(0, 2).map(word => [...word][0]!.toLocaleUpperCase());
  return letters.join('‌');
}

function hash(text: string): number {
  let value = 0;
  for (const char of text) value = (value * 31 + char.codePointAt(0)!) >>> 0;
  return value;
}
