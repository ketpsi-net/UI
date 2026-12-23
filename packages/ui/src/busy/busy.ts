import { KpBehavior } from '@ketpsi/ui-core';

const SVG = 'http://www.w3.org/2000/svg';
/** The ring runs this far outside the element's border, so it shows on filled buttons and colored borders too. */
const GAP = 3;

/**
 * `kp-busy` on any element draws a progress line around its border while the attribute is there: a card, a button,
 * an input, a select, a table. Empty runs a line around the element without end; a number from 0 to 100 fills the
 * border that far, starting at the top of the start side.
 *
 * While busy the element can't be used: a form control (button, input, select, textarea, fieldset) is `disabled`, any
 * other element `inert`, and both go back when the ring goes. Unlike `kp-loading` nothing is covered, so it stays
 * readable. `kp-busy-interactive` on the element keeps it usable (a lookup still takes typing while it searches). The
 * element gets `aria-busy="true"`.
 *
 * The ring is drawn next to the element, in its parent, so it also works on elements that can't hold children
 * (`input`, `select`, `img`). On an enhanced `kp-lookup` it goes around the visible button. `kp-lookup` and
 * `kp-autocomplete` turn it on by themselves while they load.
 *
 * ```html
 * <article kp-card kp-busy>…</article>
 * <button kp-button kp-busy="40">Uploading</button>
 * ```
 *
 * In code, `withBusy(promise, element)` sets and removes it for you.
 */
export class KpBusy extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-busy';

  #ring: HTMLElement | undefined;
  #bar: SVGRectElement | undefined;
  #track: SVGRectElement | undefined;
  #target!: HTMLElement;
  #madeRelative: HTMLElement | undefined;
  #setBusy = false;
  #blocked: 'disabled' | 'inert' | undefined;

  override connected(): void {
    const host = this.host;
    const target = visibleBox(host);
    const parent = target.parentElement;
    this.#target = target;
    if (!host.hasAttribute('aria-busy')) {
      host.setAttribute('aria-busy', 'true');
      this.#setBusy = true;
    }
    this.#block();
    if (!parent || target === document.body || target === document.documentElement) return;

    if (getComputedStyle(parent).position === 'static') {
      parent.style.position = 'relative';
      this.#madeRelative = parent;
    }
    const ring = document.createElement('span');
    ring.setAttribute('kp-busy-ring', '');
    ring.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(SVG, 'svg');
    this.#track = rect('track');
    this.#bar = rect('bar');
    svg.append(this.#track, this.#bar);
    ring.append(svg);
    target.after(ring);
    this.#ring = ring;
    this.#render();
    this.#measure();

    const measure = () => this.#measure();
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measure);
      observer.observe(target);
      observer.observe(parent);
      this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    addEventListener('resize', measure, { signal: this.signal });
  }

  override attributeChanged(): void {
    this.#render();
  }

  override disconnected(): void {
    this.#unblock();
    this.#ring?.remove();
    if (this.#madeRelative) this.#madeRelative.style.position = '';
    if (this.#setBusy) this.host.removeAttribute('aria-busy');
  }

  /** The progress from 0 to 100, or `null` while it runs without end. */
  get value(): number | null {
    const text = this.host.getAttribute(KpBusy.attribute)?.trim() ?? '';
    if (text === '') return null;
    const value = Number(text);
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
  }

  /** Disables the element meanwhile, unless it is `kp-busy-interactive` or already disabled; remembers what it did. */
  #block(): void {
    const host = this.host;
    if (host.hasAttribute('kp-busy-interactive')) return;
    if (isFormControl(host)) {
      if (host.disabled) return;
      host.disabled = true;
      this.#blocked = 'disabled';
    } else if (!host.inert) {
      host.inert = true;
      // `inert` doesn't show; the attribute gives it the disabled look (busy.css).
      host.setAttribute('data-kp-busy-blocked', '');
      this.#blocked = 'inert';
    }
  }

  #unblock(): void {
    const host = this.host;
    if (this.#blocked === 'disabled' && isFormControl(host)) host.disabled = false;
    else if (this.#blocked === 'inert') {
      host.inert = false;
      host.removeAttribute('data-kp-busy-blocked');
    }
    this.#blocked = undefined;
  }

  #render(): void {
    const ring = this.#ring;
    if (!ring) return;
    const value = this.value;
    ring.toggleAttribute('data-indeterminate', value === null);
    this.#bar!.style.strokeDasharray = value === null ? '' : `${value} 100`;
  }

  /** Puts the ring just outside the element's border box, following its rounded corners. */
  #measure(): void {
    const ring = this.#ring;
    const parent = ring?.parentElement;
    if (!ring || !parent) return;
    const box = this.#target.getBoundingClientRect();
    const frame = parent.getBoundingClientRect();
    const style = ring.style;
    const width = box.width + 2 * GAP;
    const height = box.height + 2 * GAP;
    style.left = `${box.left - frame.left - parent.clientLeft + parent.scrollLeft - GAP}px`;
    style.top = `${box.top - frame.top - parent.clientTop + parent.scrollTop - GAP}px`;
    style.width = `${width}px`;
    style.height = `${height}px`;
    const targetStyle = getComputedStyle(this.#target);
    const corner = parseFloat(targetStyle.borderStartStartRadius || targetStyle.borderTopLeftRadius) || 0;
    const radius = Math.min(corner + GAP, width / 2, height / 2);
    for (const shape of [this.#track!, this.#bar!]) {
      shape.setAttribute('width', String(width));
      shape.setAttribute('height', String(height));
      shape.setAttribute('rx', String(radius));
    }
  }
}

/** The element the user sees for `element`: the button of an enhanced lookup, the box of a file input, otherwise the element. */
function visibleBox(element: HTMLElement): HTMLElement {
  if (element.matches('[data-kp-enhanced]')) {
    const box = element.nextElementSibling;
    if (box instanceof HTMLElement && (box.hasAttribute('kp-lookup-trigger') || box.hasAttribute('kp-file-box') || box.hasAttribute('kp-list'))) return box;
  }
  return element;
}

function isFormControl(element: HTMLElement): element is HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLFieldSetElement {
  return element instanceof HTMLButtonElement || element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement || element instanceof HTMLFieldSetElement;
}

function rect(part: string): SVGRectElement {
  const shape = document.createElementNS(SVG, 'rect');
  shape.setAttribute('pathLength', '100');
  shape.setAttribute('data-part', part);
  return shape;
}

const owners = new WeakMap<Element, number>();
/** Elements `markBusy` made `kp-busy-interactive`, so it removes that again. */
const interactiveBy = new WeakMap<Element, boolean>();

/** Options of `markBusy`. */
export interface KpBusyOptions {
  /** Keep the element usable meanwhile (sets `kp-busy-interactive` while busy). Default `false`: it is disabled. */
  readonly interactive?: boolean;
}

/**
 * Shows the ring on `element` until the returned function is called, and disables it meanwhile unless `interactive`.
 * Calls may overlap; the ring stays until the last one ends. Leaves a `kp-busy` the page set itself alone.
 */
export function markBusy(element: Element, options: KpBusyOptions = {}): () => void {
  const count = owners.get(element) ?? 0;
  if (count === 0 && element.hasAttribute(KpBusy.attribute)) return () => {};
  owners.set(element, count + 1);
  if (count === 0) {
    const madeInteractive = Boolean(options.interactive) && !element.hasAttribute('kp-busy-interactive');
    if (madeInteractive) element.setAttribute('kp-busy-interactive', '');
    interactiveBy.set(element, madeInteractive);
    element.setAttribute(KpBusy.attribute, '');
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const left = (owners.get(element) ?? 1) - 1;
    if (left > 0) {
      owners.set(element, left);
      return;
    }
    owners.delete(element);
    element.removeAttribute(KpBusy.attribute);
    if (interactiveBy.get(element)) element.removeAttribute('kp-busy-interactive');
    interactiveBy.delete(element);
  };
}

/**
 * Shows the ring around `element` while `work` runs, and returns its result.
 *
 * ```ts
 * const cashBoxes = await withBusy(api.cashBoxes(), card);
 * ```
 */
export async function withBusy<T>(work: Promise<T> | (() => Promise<T>), element: Element, options?: KpBusyOptions): Promise<T> {
  const release = markBusy(element, options);
  try {
    return await (typeof work === 'function' ? work() : work);
  } finally {
    release();
  }
}
