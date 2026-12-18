/** Rows above which components turn windowing on by themselves. */
export const VIRTUAL_THRESHOLD = 200;

export interface KpVirtualWindowOptions {
  /** The element that scrolls. It needs a bounded height (`max-block-size`), or every row fits and nothing is saved. */
  readonly scroller: HTMLElement;
  /** The element that holds the rows (the list, the `tbody`). The window owns its children. */
  readonly container: HTMLElement;
  /** How many rows there are. */
  count(): number;
  /** Makes the element of row `index`. Called when the row enters the window; the element is reused while it stays. */
  render(index: number): HTMLElement;
  /** The height used until a rendered row can be measured. Default 32. */
  readonly rowHeight?: number;
  /** Rows rendered beyond each edge of the viewport. Default 5. */
  readonly overscan?: number;
  /** A row that must stay rendered wherever the scroll is (the roving tab stop, the row being edited). */
  keep?(): number | undefined;
  /** Makes a spacer. Default: a `li` in a list, a `tr` in a table body, else a `div`. */
  readonly spacer?: () => HTMLElement;
  /** Called after the rendered rows changed. */
  readonly onUpdate?: () => void;
  /** Stops listening and detaches when it aborts. */
  readonly signal?: AbortSignal;
}

/** Used when the scroller has no layout yet (not shown, or jsdom). */
const FALLBACK_VIEWPORT = 400;
const FALLBACK_ROW_HEIGHT = 32;

/**
 * Parses a `virtual` attribute: `""`, `on`, `true` force windowing on, `off` / `false` force it off, anything else
 * (absent, `auto`) leaves it to the threshold (`undefined`).
 */
export function parseVirtual(value: string | null | undefined): boolean | undefined {
  if (value === null || value === undefined) return undefined;
  const text = value.trim().toLowerCase();
  if (text === '' || text === 'on' || text === 'true') return true;
  if (text === 'off' || text === 'false') return false;
  return undefined;
}

/** Whether to window `count` rows: the forced setting, else when there are more rows than `threshold`. */
export function shouldVirtualize(setting: boolean | undefined, count: number, threshold: number = VIRTUAL_THRESHOLD): boolean {
  return setting ?? count > threshold;
}

/**
 * Renders only the rows near the viewport of a long list. Rows have one fixed height, measured from a rendered row;
 * two spacers around the rendered rows give the container the height of all of them, so the scrollbar is the real one.
 * Rows are rendered on scroll and resize, `overscan` extra rows each side. A row that holds focus, or that `keep`
 * names, stays rendered (next to the window) so focus and the tab stop are never lost.
 *
 * It does not know what a row is: the caller keeps the data and makes the element for an index.
 */
export class KpVirtualWindow {
  readonly #options: KpVirtualWindowOptions;
  readonly #top: HTMLElement;
  readonly #bottom: HTMLElement;
  readonly #abort = new AbortController();
  #rendered = new Map<number, HTMLElement>();
  #height: number | undefined;
  #first = 0;
  #last = -1;
  #resizing: ResizeObserver | undefined;

  constructor(options: KpVirtualWindowOptions) {
    this.#options = options;
    const make = options.spacer ?? (() => defaultSpacer(options.container));
    this.#top = make();
    this.#bottom = make();
    for (const spacer of [this.#top, this.#bottom]) {
      spacer.setAttribute('data-kp-virtual-spacer', '');
      spacer.setAttribute('aria-hidden', 'true');
      spacer.setAttribute('role', 'presentation');
    }
    options.container.replaceChildren(this.#top, this.#bottom);

    const signal = this.#abort.signal;
    options.scroller.addEventListener('scroll', () => this.update(), { passive: true, signal });
    if (typeof ResizeObserver === 'function') {
      this.#resizing = new ResizeObserver(() => this.update());
      this.#resizing.observe(options.scroller);
    }
    options.signal?.addEventListener('abort', () => this.destroy(), { once: true });
    this.update();
  }

  /** The first and last rendered row of the window itself (without the rows kept outside it). */
  get range(): { readonly first: number; readonly last: number } {
    return { first: this.#first, last: this.#last };
  }

  /** The number of rows rendered now, kept ones included. */
  get renderedCount(): number {
    return this.#rendered.size;
  }

  /** The row height in use (measured, else the estimate). */
  get rowHeight(): number {
    return this.#height ?? this.#options.rowHeight ?? FALLBACK_ROW_HEIGHT;
  }

  /** How many rows fit the viewport, for PageUp / PageDown. */
  get pageRows(): number {
    return Math.max(1, Math.floor(this.#viewport() / this.rowHeight) - 1);
  }

  /** The element of a row, when it is rendered. */
  elementAt(index: number): HTMLElement | undefined {
    return this.#rendered.get(index);
  }

  /** The row index of an element made by `render`, or -1. */
  indexOf(element: Element): number {
    for (const [index, candidate] of this.#rendered) if (candidate === element) return index;
    return -1;
  }

  /** Renders every row in view again through `render` (the data changed). */
  refresh(): void {
    this.#rendered.clear();
    this.#options.container.replaceChildren(this.#top, this.#bottom);
    this.#height = undefined;
    this.update();
  }

  /** Renders the rows for the current scroll position. */
  update(ensure?: number): void {
    const options = this.#options;
    const count = options.count();
    if (count <= 0) {
      this.#clear();
      return;
    }
    const height = this.rowHeight;
    const viewTop = Math.max(0, options.scroller.scrollTop - this.#offset());
    const overscan = options.overscan ?? 5;
    let first = Math.max(0, Math.floor(viewTop / height) - overscan);
    let last = Math.min(count - 1, Math.ceil((viewTop + this.#viewport()) / height) + overscan - 1);
    if (first > last) first = last = Math.min(Math.max(first, 0), count - 1);

    // Rows kept outside the window: the one the author names, the one holding focus and the one asked for (a
    // scroller that cannot scroll yet, such as one not laid out, still gets it).
    const outside = new Set<number>();
    if (ensure !== undefined && ensure >= 0 && ensure < count && (ensure < first || ensure > last)) outside.add(ensure);
    const keep = options.keep?.();
    if (keep !== undefined && keep >= 0 && keep < count) outside.add(keep);
    const active = document.activeElement;
    if (active && active !== document.body && options.container.contains(active)) {
      for (const [index, element] of this.#rendered) if (element.contains(active)) outside.add(index);
    }
    const before = [...outside].filter(index => index < first).sort((a, b) => a - b);
    const after = [...outside].filter(index => index > last).sort((a, b) => a - b);
    const wanted: number[] = [...before];
    for (let index = first; index <= last; index += 1) wanted.push(index);
    wanted.push(...after);

    const next = new Map<number, HTMLElement>();
    for (const index of wanted) next.set(index, this.#rendered.get(index) ?? options.render(index));
    for (const [index, element] of this.#rendered) if (next.get(index) !== element) element.remove();
    // Insert only what is new, so rows that stay (and the one holding focus) are never moved.
    let cursor = this.#top.nextSibling;
    for (const element of next.values()) {
      if (element === cursor) cursor = cursor.nextSibling;
      else options.container.insertBefore(element, cursor);
    }
    this.#rendered = next;
    this.#first = first;
    this.#last = last;

    this.#setHeight(this.#top, (first - before.length) * height);
    this.#setHeight(this.#bottom, (count - 1 - last - after.length) * height);

    const measured = this.#measure();
    options.onUpdate?.();
    if (measured) this.update(ensure);
  }

  /** Scrolls so that row `index` is in view and renders it. `nearest` moves only as far as needed. */
  scrollToIndex(index: number, align: 'start' | 'center' | 'end' | 'nearest' = 'nearest'): void {
    const count = this.#options.count();
    if (count <= 0) return;
    const target = Math.min(Math.max(0, Math.round(index)), count - 1);
    const scroller = this.#options.scroller;
    const height = this.rowHeight;
    const viewport = this.#viewport();
    const offset = this.#offset();
    const top = offset + target * height;
    const bottom = top + height;
    const current = scroller.scrollTop;
    // A header that sticks above the rows hides the first rows: keep them clear of it.
    let next = current;
    if (align === 'start') next = top - offset;
    else if (align === 'end') next = bottom - viewport;
    else if (align === 'center') next = top - (viewport - height) / 2;
    else if (top - offset < current) next = top - offset;
    else if (bottom > current + viewport) next = bottom - viewport;
    scroller.scrollTop = Math.max(0, next);
    this.update(target);
  }

  destroy(): void {
    this.#abort.abort();
    this.#resizing?.disconnect();
    this.#top.remove();
    this.#bottom.remove();
    for (const element of this.#rendered.values()) element.remove();
    this.#rendered.clear();
  }

  #clear(): void {
    for (const element of this.#rendered.values()) element.remove();
    this.#rendered.clear();
    this.#first = 0;
    this.#last = -1;
    this.#setHeight(this.#top, 0);
    this.#setHeight(this.#bottom, 0);
    this.#options.onUpdate?.();
  }

  #viewport(): number {
    const { clientHeight } = this.#options.scroller;
    return clientHeight > 0 ? Math.min(clientHeight, Math.max(window.innerHeight, 1)) : FALLBACK_VIEWPORT;
  }

  /** Where the rows start inside the scroller's content (a table header sits above them). */
  #offset(): number {
    const scroller = this.#options.scroller;
    return this.#top.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - scroller.clientTop;
  }

  /** Takes the height of a rendered row; `true` when it differs from the one in use, so the window needs redoing. */
  #measure(): boolean {
    for (const element of this.#rendered.values()) {
      const measured = element.getBoundingClientRect().height;
      if (measured <= 0) continue;
      const changed = this.#height === undefined || Math.abs(this.#height - measured) > 0.5;
      if (changed) this.#height = measured;
      return changed;
    }
    return false;
  }

  #setHeight(spacer: HTMLElement, pixels: number): void {
    const value = `${Math.max(0, pixels)}px`;
    spacer.style.blockSize = value;
    const cell = spacer.firstElementChild;
    if (cell instanceof HTMLElement) cell.style.blockSize = value;
  }
}

function defaultSpacer(container: HTMLElement): HTMLElement {
  const tag = container.tagName;
  if (tag === 'TBODY') {
    const tr = document.createElement('tr');
    tr.append(document.createElement('td'));
    return tr;
  }
  return document.createElement(tag === 'UL' || tag === 'OL' ? 'li' : 'div');
}
