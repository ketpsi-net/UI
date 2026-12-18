import { getIcon, KpBehavior, onIconsRegistered } from '@ketpsi-net/ui-core';

/** Icon names already reported missing, so each is warned about once. */
const warned = new Set<string>();

/**
 * `<span kp-icon="name">`: an icon from the registry (`KetPsiUI.icons({...})`), drawn in the text color at the size of
 * the text. The SVG is a CSS mask, so nothing is added inside the element.
 *
 * - Without `aria-label` (or `aria-labelledby`) the icon is decorative and gets `aria-hidden="true"`; with one it is
 *   an image (`role="img"`).
 * - `size`: `sm` (1em) or `lg` (1.5em); default 1.25em. Or set `font-size`, or `inline-size` and `block-size`.
 * - An icon registered with `mirror: true` (arrows, chevrons) is mirrored in right-to-left text.
 *
 * ```html
 * <button kp-button><span kp-icon="plus"></span> New</button>
 * <button kp-button variant="text" aria-label="Search"><span kp-icon="search"></span></button>
 * <span kp-icon="warning" aria-label="Overdue"></span>
 * ```
 */
export class KpIcon extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-icon';
  static readonly observedAttributes = ['aria-label', 'aria-labelledby'];

  #connected = false;
  /** Whether this behavior set `aria-hidden` or `role`, so it only removes what it added. */
  #setHidden = false;
  #setRole = false;

  override connected(): void {
    this.#connected = true;
    // An icon set registered after the element appeared (or replaced later) shows up without a reload.
    onIconsRegistered(() => this.#render(), this.signal);
    this.#render();
  }

  override attributeChanged(): void {
    if (this.#connected) this.#render();
  }

  override disconnected(): void {
    const host = this.host;
    host.style.removeProperty('--_icon');
    host.removeAttribute('data-mirror');
    host.removeAttribute('data-missing');
    if (this.#setHidden) host.removeAttribute('aria-hidden');
    if (this.#setRole) host.removeAttribute('role');
  }

  #render(): void {
    const host = this.host;
    const name = host.getAttribute(KpIcon.attribute) ?? '';
    const icon = getIcon(name);
    if (icon) {
      host.style.setProperty('--_icon', icon.url);
      host.toggleAttribute('data-mirror', icon.mirror);
      host.removeAttribute('data-missing');
    } else {
      host.style.removeProperty('--_icon');
      host.removeAttribute('data-mirror');
      host.setAttribute('data-missing', '');
      this.#warnIfStillMissing(name);
    }
    this.#updateRole();
  }

  #updateRole(): void {
    const host = this.host;
    const labelled = host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby');
    if (labelled) {
      if (this.#setHidden) host.removeAttribute('aria-hidden');
      this.#setHidden = false;
      if (!host.hasAttribute('role')) {
        host.setAttribute('role', 'img');
        this.#setRole = true;
      }
    } else {
      if (this.#setRole) host.removeAttribute('role');
      this.#setRole = false;
      if (!host.hasAttribute('aria-hidden')) {
        host.setAttribute('aria-hidden', 'true');
        this.#setHidden = true;
      }
    }
  }

  /** Icons are often registered right after the components; warn only if still missing after startup code ran. */
  #warnIfStillMissing(name: string): void {
    if (warned.has(name)) return;
    setTimeout(() => {
      if (getIcon(name) || warned.has(name) || this.signal.aborted) return;
      warned.add(name);
      console.warn(`KetPsi.UI: no icon is registered as "${name}". Register it with KetPsiUI.icons().`, this.host);
    });
  }
}
