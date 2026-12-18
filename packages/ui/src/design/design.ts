import { formatDate, formatTime, getLocale, KpBehavior, toLocalDigits } from '@ketpsi-net/ui-core';

/** Detail of `kp-design-select`: the element the user clicked or tabbed to on the surface (the deepest one). */
export interface KpDesignSelectDetail {
  readonly element: Element;
}

/** Sample text shown in empty fields, so a form being designed reads like a filled one. */
const SAMPLES: Readonly<Record<string, string>> = {
  text: 'Text',
  search: 'Search',
  email: 'name@example.com',
  tel: '0912 000 0000',
  url: 'https://',
  password: '••••••',
  number: '0',
};

const PLACEHOLDER = 'data-kp-design-placeholder';
const SELECTED = 'data-kp-design-selected';

/**
 * `<div kp-design>`: design mode for what it holds, the canvas of a form builder. The real components are drawn, so the
 * canvas looks like the form, but nothing is used:
 * - Clicks, double clicks, typing, pasting, dropping and submitting don't reach the controls: a checkbox doesn't toggle,
 *   a link doesn't go, a lookup doesn't open, a form isn't sent. A `kp-form-module` inside doesn't run either.
 * - A click (or Tab, for keyboard users) fires `kp-design-select` (cancelable) on the surface with the deepest element.
 *   Its default action selects it: `selected` is set, and the element gets `data-kp-design-selected`, which draws the
 *   selection outline. Map the element to the form's tree with `treeNodeAt` and `describeElement` (ui-forms/authoring).
 * - Empty text fields show a sample in place of their placeholder (`placeholder` wins when the form sets one).
 * Removing the attribute (or the element) ends design mode and takes the samples away.
 */
export class KpDesign extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-design';

  #selected: Element | null = null;
  #observer: MutationObserver | undefined;

  /** The selected element, or `null`. Setting it moves the outline; it fires no event. */
  get selected(): Element | null {
    return this.#selected;
  }

  set selected(element: Element | null) {
    this.#selected?.removeAttribute(SELECTED);
    this.#selected = element && this.host.contains(element) && element !== this.host ? element : null;
    this.#selected?.setAttribute(SELECTED, '');
  }

  override connected(): void {
    const options = { capture: true, signal: this.signal };
    // Seen first (capture on the surface), and stopped there: the controls' own listeners never run.
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'dblclick', 'contextmenu', 'auxclick', 'input', 'beforeinput', 'paste', 'cut', 'drop', 'dragstart', 'wheel']) {
      this.host.addEventListener(type, event => this.#block(event), type === 'wheel' ? { ...options, passive: true } : options);
    }
    this.host.addEventListener('click', event => {
      this.#block(event);
      if (event.target instanceof Element && event.target !== this.host) this.#choose(event.target);
    }, options);
    this.host.addEventListener('keydown', event => {
      if (event.key === 'Tab' || event.target === this.host) return; // moving between controls selects them (focusin)
      this.#block(event);
    }, options);
    this.host.addEventListener('submit', event => this.#block(event), options);
    this.host.addEventListener('focusin', event => {
      if (event.target instanceof Element && event.target !== this.host && event.target !== this.#selected) this.#choose(event.target);
    }, { signal: this.signal });

    this.host.setAttribute('aria-roledescription', 'design surface');
    this.#placeSamples();
    this.#observer = new MutationObserver(() => this.#placeSamples());
    this.#observer.observe(this.host, { subtree: true, childList: true, attributes: true, attributeFilter: ['placeholder', 'type'] });
  }

  override disconnected(): void {
    this.#observer?.disconnect();
    this.host.removeAttribute('aria-roledescription');
    for (const field of this.host.querySelectorAll(`[${PLACEHOLDER}]`)) {
      field.removeAttribute('placeholder');
      field.removeAttribute(PLACEHOLDER);
    }
    this.selected = null;
  }

  #block(event: Event): void {
    // Default actions (toggling, following a link, focusing on press, submitting) are cancelled; Tab is let through above.
    if (event.cancelable && event.type !== 'wheel') event.preventDefault();
    event.stopPropagation();
  }

  #choose(element: Element): void {
    const allowed = this.host.dispatchEvent(new CustomEvent<KpDesignSelectDetail>('kp-design-select', { bubbles: true, cancelable: true, detail: { element } }));
    if (allowed) this.selected = element;
  }

  #placeSamples(): void {
    for (const field of this.host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')) {
      const own = field.hasAttribute('placeholder') && !field.hasAttribute(PLACEHOLDER);
      if (own) continue;
      const sample = sampleFor(field);
      if (sample === undefined) continue;
      if (field.getAttribute('placeholder') !== sample) {
        field.setAttribute(PLACEHOLDER, '');
        field.setAttribute('placeholder', sample);
      }
    }
  }
}

/** A sample for an empty field: a number, a date or a time in the page's digits for those components, else by type. */
function sampleFor(field: HTMLInputElement | HTMLTextAreaElement): string | undefined {
  if (field instanceof HTMLTextAreaElement) return 'Text';
  if (field.hasAttribute('kp-number')) return toLocalDigits('0', getLocale().digits);
  if (field.hasAttribute('kp-date')) return formatDate(new Date(), field.hasAttribute('time') ? { time: true } : {});
  if (field.hasAttribute('kp-time')) return toLocalDigits(formatTime(9 * 3600), getLocale().digits);
  return SAMPLES[field.type];
}
