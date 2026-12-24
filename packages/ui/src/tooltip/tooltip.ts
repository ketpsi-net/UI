import {
  addIdReference,
  ensureId,
  hidePopover,
  isPopoverOpen,
  KpBehavior,
  isAnchorInView,
  placeFloating,
  showPopover,
  type KpPlacement,
} from '@ketpsi/ui-core';

const SHOW_DELAY = 400;
const HIDE_DELAY = 100;
const ARROW_OFFSET = 8;
const PLACEMENTS: readonly KpPlacement[] = ['top', 'bottom', 'start', 'end'];
const TRIGGERS = ['hover', 'focus', 'click', 'manual'] as const;
type KpTooltipTrigger = (typeof TRIGGERS)[number];
/** Attributes of the element that style the popup; copied onto it without the `tooltip-` prefix. */
const LOOKS = ['tooltip-color', 'tooltip-size', 'tooltip-arrow'] as const;

/**
 * `kp-tooltip="text"` on any element: a short text shown on hover (after a short delay) and on keyboard focus.
 *
 * - `tooltip-placement`: `top` (default), `bottom`, `start`, `end`; flips when there is no room.
 * - `tooltip-content="id"`: show a copy of that element instead of the text: a `<template>`'s content, or the
 *   element's children. For formatting (bold, lists, two lines); a tooltip holds nothing to click.
 * - `tooltip-color`: `dark` (default), `light`, `primary`, `success`, `warning`, `danger`.
 * - `tooltip-size`: `sm`, `md` (default), `lg` (wider, larger text: for rich content). `tooltip-arrow="none"` hides
 *   the arrow.
 * - `tooltip-trigger`: `hover` (default: pointer hover and keyboard focus), `focus` (focus only), `click` (a click
 *   toggles it; a click elsewhere closes it) or `manual` (only `show()`, `hide()`, `toggle()`).
 * - `tooltip-delay`: milliseconds before it shows on hover (default 400).
 * - The tooltip describes the element (`aria-describedby`). On an element with no text and no label (an icon
 *   button, where the icon is `aria-hidden="true"`) it names the element instead (`aria-labelledby`).
 * - Escape hides it, and the pointer can move onto it without it closing (WCAG 1.4.13).
 *
 * ```html
 * <button kp-button kp-tooltip="Saves and closes">Save</button>
 * <button kp-button kp-tooltip="Delete" tooltip-placement="end"><span kp-icon="delete"></span></button>
 * <span kp-tooltip tooltip-content="rate-help" tooltip-size="lg" tooltip-color="light">Rate</span>
 * <template id="rate-help"><strong>Daily rate</strong><br>Set by the central bank at 10:00.</template>
 * ```
 */
export class KpTooltip extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-tooltip';
  static readonly observedAttributes = ['tooltip-placement', 'tooltip-content', ...LOOKS];

  #popup: HTMLElement | undefined;
  #showTimer: ReturnType<typeof setTimeout> | undefined;
  #hideTimer: ReturnType<typeof setTimeout> | undefined;
  #reference: 'aria-describedby' | 'aria-labelledby' = 'aria-describedby';
  #shown: AbortController | undefined;

  override connected(): void {
    const host = this.host;
    const popup = document.createElement('div');
    popup.setAttribute('kp-tooltip-popup', '');
    popup.setAttribute('role', 'tooltip');
    popup.setAttribute('popover', 'manual');
    popup.hidden = true;
    document.body.append(popup);
    this.#popup = popup;
    this.#renderContent();
    this.#renderLook();

    const unnamed = !readableText(host) && !host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby');
    this.#reference = unnamed ? 'aria-labelledby' : 'aria-describedby';
    addIdReference(host, this.#reference, ensureId(popup, 'kp-tooltip'));

    const options = { signal: this.signal };
    host.addEventListener(
      'pointerenter',
      event => event.pointerType === 'mouse' && this.trigger === 'hover' && this.#schedule(true, this.#delay()),
      options,
    );
    host.addEventListener('pointerleave', () => this.trigger === 'hover' && this.#schedule(false, HIDE_DELAY), options);
    host.addEventListener('pointerdown', () => this.trigger === 'hover' && this.hide(), options);
    host.addEventListener('click', () => this.trigger === 'click' && this.toggle(), options);
    host.addEventListener(
      'focusin',
      () => (this.trigger === 'hover' || this.trigger === 'focus') && isKeyboardFocus(host) && this.show(),
      options,
    );
    host.addEventListener('focusout', () => (this.trigger === 'hover' || this.trigger === 'focus') && this.hide(), options);
    popup.addEventListener('pointerenter', () => this.trigger === 'hover' && this.#cancelTimers(), options);
    popup.addEventListener('pointerleave', () => this.trigger === 'hover' && this.#schedule(false, HIDE_DELAY), options);
  }

  override attributeChanged(name: string): void {
    if (name === KpTooltip.attribute || name === 'tooltip-content') this.#renderContent();
    if ((LOOKS as readonly string[]).includes(name)) this.#renderLook();
    if (this.isOpen) this.#position();
  }

  override disconnected(): void {
    this.hide();
    const popup = this.#popup;
    if (!popup) return;
    const ids = (this.host.getAttribute(this.#reference) ?? '').split(/\s+/).filter(id => id && id !== popup.id);
    if (ids.length) this.host.setAttribute(this.#reference, ids.join(' '));
    else this.host.removeAttribute(this.#reference);
    popup.remove();
  }

  get isOpen(): boolean {
    return this.#popup !== undefined && isPopoverOpen(this.#popup);
  }

  /** What opens the tooltip: the `tooltip-trigger` attribute, `hover` when missing or unknown. */
  get trigger(): KpTooltipTrigger {
    const value = this.host.getAttribute('tooltip-trigger') as KpTooltipTrigger | null;
    return value && TRIGGERS.includes(value) ? value : 'hover';
  }

  show(): void {
    this.#cancelTimers();
    const popup = this.#popup;
    if (!popup || this.isOpen || !hasContent(popup)) return;
    showPopover(popup);
    this.#position();

    this.#shown = new AbortController();
    const options = { signal: this.#shown.signal, capture: true };
    document.addEventListener('keydown', event => event.key === 'Escape' && this.hide(), options);
    addEventListener('scroll', () => (isAnchorInView(this.host) ? this.#position() : this.hide()), { ...options, passive: true });
    addEventListener('resize', () => this.#position(), options);
    if (this.trigger === 'click') {
      document.addEventListener(
        'pointerdown',
        event => {
          const target = event.target as Node;
          if (!this.host.contains(target) && !popup.contains(target)) this.hide();
        },
        options,
      );
    }
  }

  hide(): void {
    this.#cancelTimers();
    this.#shown?.abort();
    this.#shown = undefined;
    if (this.#popup) hidePopover(this.#popup);
  }

  toggle(): void {
    if (this.isOpen) this.hide();
    else this.show();
  }

  #delay(): number {
    const value = Number(this.host.getAttribute('tooltip-delay'));
    return this.host.hasAttribute('tooltip-delay') && Number.isFinite(value) && value >= 0 ? value : SHOW_DELAY;
  }

  /** The text, or a copy of the `tooltip-content` element when it exists. */
  #renderContent(): void {
    const popup = this.#popup;
    if (!popup) return;
    const id = this.host.getAttribute('tooltip-content');
    const source = id ? document.getElementById(id) : null;
    popup.toggleAttribute('data-rich', source !== null);
    // React and Vue put a <template>'s children in the element itself and leave its `content` empty.
    if (source instanceof HTMLTemplateElement && source.content.hasChildNodes()) popup.replaceChildren(source.content.cloneNode(true));
    else if (source) popup.replaceChildren(...[...source.childNodes].map(node => node.cloneNode(true)));
    else popup.textContent = this.host.getAttribute(KpTooltip.attribute) ?? '';
  }

  #renderLook(): void {
    const popup = this.#popup;
    if (!popup) return;
    for (const name of LOOKS) {
      const value = this.host.getAttribute(name);
      const own = name.slice('tooltip-'.length);
      if (value === null) popup.removeAttribute(own);
      else popup.setAttribute(own, value);
    }
  }

  #schedule(show: boolean, delay: number): void {
    this.#cancelTimers();
    const timer = setTimeout(() => (show ? this.show() : this.hide()), delay);
    if (show) this.#showTimer = timer;
    else this.#hideTimer = timer;
  }

  #cancelTimers(): void {
    clearTimeout(this.#showTimer);
    clearTimeout(this.#hideTimer);
  }

  #position(): void {
    const popup = this.#popup!;
    const requested = this.host.getAttribute('tooltip-placement') as KpPlacement | null;
    const placement = requested && PLACEMENTS.includes(requested) ? requested : 'top';
    const arrow = popup.getAttribute('arrow') !== 'none';
    placeFloating(this.host, popup, { placement, align: 'center', offset: arrow ? ARROW_OFFSET : 6 });
    // Point the arrow at the element's middle, also when the popup was pushed back into the viewport.
    const anchor = this.host.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    const side = popup.dataset['placement'];
    const vertical = side === 'top' || side === 'bottom';
    const position = vertical ? anchor.left + anchor.width / 2 - box.left : anchor.top + anchor.height / 2 - box.top;
    const length = vertical ? box.width : box.height;
    popup.style.setProperty('--_tooltip-arrow', `${Math.round(Math.min(Math.max(position, 10), length - 10))}px`);
  }
}

function hasContent(popup: HTMLElement): boolean {
  return popup.hasAttribute('data-rich') ? popup.childNodes.length > 0 : (popup.textContent?.trim() ?? '') !== '';
}

function isKeyboardFocus(element: Element): boolean {
  try {
    return element.matches(':focus-visible') || element.querySelector(':focus-visible') !== null;
  } catch {
    return true; // `:focus-visible` unknown: show on every focus
  }
}

/** Text a screen reader would read inside `element`: text outside `aria-hidden="true"` parts. */
function readableText(element: Element): string {
  let text = '';
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement?.closest('[aria-hidden="true"]')) text += node.textContent ?? '';
  }
  return text.trim();
}
