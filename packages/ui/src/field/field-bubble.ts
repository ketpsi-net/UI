import { hidePopover, isPopoverOpen, placeFloating, showPopover } from '@ketpsi-net/ui-core';

const SHOW_DELAY = 300;

/** Every field bubble that is open now, to keep two of them from covering each other. */
const openBubbles = new Set<FieldBubble>();

/**
 * Two open bubbles that overlap (a bubble flipped below its field, near the top of the screen, lands on the next
 * field's bubble): the one the user is at wins (the field hovered or focused), then one in its usual place above its
 * field over one that had to flip, then the earlier field. The others are hidden while they overlap a shown one; they
 * come back as soon as they don't.
 */
function resolveOverlaps(): void {
  const bubbles = [...openBubbles].filter(bubble => bubble.element);
  const flipped = (bubble: FieldBubble) => bubble.element!.getAttribute('data-placement')?.startsWith('bottom') ?? false;
  bubbles.sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      Number(flipped(a)) - Number(flipped(b)) ||
      (a.element!.compareDocumentPosition(b.element!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1),
  );
  const shown: DOMRect[] = [];
  for (const bubble of bubbles) {
    const rect = bubble.element!.getBoundingClientRect();
    const covered = shown.some(other => rect.left < other.right && rect.right > other.left && rect.top < other.bottom && rect.bottom > other.top);
    bubble.element!.toggleAttribute('data-covered', covered);
    bubble.element!.style.visibility = covered ? 'hidden' : '';
    if (!covered) shown.push(rect);
  }
}

/** The field's message elements that show as a bubble; either may be absent (no hint, or shown inline). */
export interface FieldBubbleMessages {
  hint?: HTMLElement | null;
  error?: HTMLElement | null;
  /** Show the error only on hover and focus, like the hint, instead of for as long as it is there. */
  errorOnHover?: boolean;
}

/**
 * Shows a field's hint and error as a bubble above the control instead of lines under it, so a message appearing
 * never moves the rest of the form. An error is shown for as long as it is there (while the field is in view; Escape
 * puts it away until the field is used again or the message changes), or with `errorOnHover` only like the hint. The
 * hint is shown while the pointer is over the field and while the control (or any part of it, such as a lookup's
 * button) has focus, unless there is an error to show.
 *
 * The hint and error elements themselves become the bubble (`popover="manual"`), so they stay the control's
 * description for assistive technology, shown or not.
 */
export class FieldBubble {
  readonly #host: HTMLElement;
  readonly #control: HTMLElement;
  readonly #hint: HTMLElement | null;
  readonly #error: HTMLElement | null;
  readonly #listening = new AbortController();
  /** Listeners that only run while a message is shown (Escape, scroll, resize). */
  #shown: AbortController | undefined;
  /** The message element that is open now. */
  #open: HTMLElement | undefined;
  /** True while hover or focus asks for the bubble. */
  #wanted = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #hovered = false;
  readonly #errorOnHover: boolean;
  /** False while the field is scrolled away or hidden (another tab, a closed section): a standing error hides too. */
  #inView = true;
  /** Set by Escape: the standing error stays away until the field is used again or its message changes. */
  #dismissed = false;
  #lastError = '';

  constructor(host: HTMLElement, control: HTMLElement, { hint = null, error = null, errorOnHover = false }: FieldBubbleMessages) {
    this.#host = host;
    this.#errorOnHover = errorOnHover;
    this.#control = control;
    this.#hint = hint;
    this.#error = error;
    for (const message of [hint, error]) {
      if (!message) continue;
      message.setAttribute('popover', 'manual');
      message.hidden = true; // closed, also where the Popover API is missing
    }
    if (hint) host.setAttribute('data-hint-bubble', '');
    if (error) host.setAttribute('data-error-bubble', '');

    const options = { signal: this.#listening.signal };
    host.addEventListener(
      'pointerenter',
      event => {
        if (event.pointerType !== 'mouse') return;
        this.#hovered = true;
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => this.#want(true), SHOW_DELAY);
      },
      options,
    );
    host.addEventListener(
      'pointerleave',
      () => {
        this.#hovered = false;
        clearTimeout(this.#timer);
        if (!host.matches(':focus-within')) this.#want(false);
      },
      options,
    );
    host.addEventListener('focusin', () => this.#want(true), options);
    if (error && !errorOnHover && typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(entries => {
        this.#inView = entries.at(-1)!.isIntersecting;
        this.#render();
      });
      observer.observe(host);
      this.#listening.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    host.addEventListener(
      'focusout',
      event => {
        if (event.relatedTarget instanceof Node && host.contains(event.relatedTarget)) return;
        if (!this.#hovered) this.#want(false);
      },
      options,
    );
  }

  /** Call after the error text changed: the bubble shows the new error, switches back to the hint, or closes. */
  refresh(): void {
    const error = this.#error?.textContent?.trim() ?? '';
    if (error !== this.#lastError) {
      this.#lastError = error;
      this.#dismissed = false;
    }
    this.#render();
  }

  /** The message element shown now, if any (for the overlap check between bubbles). */
  get element(): HTMLElement | undefined {
    return this.#open;
  }

  /** True while the user is at this field (hovered or focused): its bubble wins over an overlapping one. */
  get active(): boolean {
    return this.#wanted;
  }

  destroy(): void {
    clearTimeout(this.#timer);
    this.#listening.abort();
    this.#wanted = false;
    this.#render();
    for (const message of [this.#hint, this.#error]) {
      if (!message) continue;
      message.removeAttribute('popover');
      message.hidden = false;
      message.removeAttribute('data-placement');
      message.removeAttribute('data-covered');
      for (const property of ['position', 'margin', 'left', 'top', 'right', 'bottom', 'visibility']) message.style.removeProperty(property);
    }
    this.#host.removeAttribute('data-hint-bubble');
    this.#host.removeAttribute('data-error-bubble');
  }

  /** The box the bubble points at: the box an enhanced control shows (a lookup's button, a file input's box), otherwise the control. (A group is placed apart.) */
  get #anchor(): HTMLElement {
    const next = this.#control.nextElementSibling;
    if (this.#control.matches('[data-kp-enhanced]') && next instanceof HTMLElement) return next;
    return this.#control;
  }

  /**
   * The message to show: the error when there is one (always, or only on hover and focus with `errorOnHover`),
   * otherwise the hint on hover and focus.
   */
  get #message(): HTMLElement | undefined {
    if (this.#error?.textContent?.trim()) {
      const standing = !this.#errorOnHover && this.#inView && !this.#dismissed;
      return this.#wanted || standing ? this.#error : undefined;
    }
    return this.#wanted && this.#hint?.textContent?.trim() ? this.#hint : undefined;
  }

  #want(wanted: boolean): void {
    clearTimeout(this.#timer);
    this.#wanted = wanted;
    if (wanted) this.#dismissed = false;
    this.#render();
  }

  /** Escape in this field (hovered or focused) puts its bubble away, a standing error included. */
  #dismiss(): void {
    if (!this.#wanted) return; // Escape elsewhere (closing another field's popup) leaves this field's error up
    clearTimeout(this.#timer);
    this.#wanted = false;
    this.#dismissed = true;
    this.#render();
  }

  #render(): void {
    const next = this.#message;
    if (next === this.#open) {
      if (next) this.#position();
      return;
    }
    if (this.#open) {
      if (isPopoverOpen(this.#open)) hidePopover(this.#open);
      this.#open.removeAttribute('data-covered');
      this.#open.style.removeProperty('visibility');
    }
    this.#open = next;
    if (!next) {
      this.#shown?.abort();
      this.#shown = undefined;
      openBubbles.delete(this);
      resolveOverlaps();
      return;
    }
    openBubbles.add(this);
    showPopover(next);
    this.#position();
    if (this.#shown) return;
    this.#shown = new AbortController();
    const options = { signal: this.#shown.signal, capture: true };
    document.addEventListener('keydown', event => event.key === 'Escape' && this.#dismiss(), options);
    addEventListener('scroll', () => this.#position(), { ...options, passive: true });
    addEventListener('resize', () => this.#position(), options);
  }

  #position(): void {
    this.#place();
    resolveOverlaps();
  }

  #place(): void {
    if (!this.#open) return;
    if (this.#host instanceof HTMLFieldSetElement) {
      // A group: over its options, so the bubble sits on the legend's line (at its end, clear of the legend) like on a
      // field's label line, and not above the legend, over the row above.
      const group = this.#host;
      const options = [...group.children].find(child => !child.matches('legend, [kp-hint], [kp-error]'));
      const box = () => {
        const rect = group.getBoundingClientRect();
        const top = options?.getBoundingClientRect().top ?? rect.top;
        return new DOMRect(rect.left, top, rect.width, rect.bottom - top);
      };
      placeFloating({ getBoundingClientRect: box }, this.#open, { placement: 'top', align: 'end', offset: 4 });
      return;
    }
    const anchor = this.#anchor;
    // At the end of the top edge, clear of a label at the start (or floated onto the border, as in Material), also
    // when the control reads the other way (an LTR code in an RTL form): placeFloating takes the direction from an
    // element anchor, and from the page for any other anchor.
    const sameWay = getComputedStyle(anchor).direction === getComputedStyle(this.#host).direction;
    const pageWay = getComputedStyle(document.documentElement).direction === getComputedStyle(this.#host).direction;
    const target = sameWay || !pageWay ? anchor : { getBoundingClientRect: () => anchor.getBoundingClientRect() };
    placeFloating(target, this.#open, { placement: 'top', align: 'end', offset: 6 });
  }
}
