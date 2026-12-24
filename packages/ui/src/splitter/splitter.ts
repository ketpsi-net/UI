import { formatText, getLocale, KpBehavior, onLocaleChange } from '@ketpsi/ui-core';

/** `detail` of `kp-splitter-resize`: the size of every pane in percent (they add up to 100) and which panes are collapsed. */
export interface KpSplitterResizeDetail {
  readonly sizes: number[];
  readonly collapsed: boolean[];
}

const HANDLE = 'kp-splitter-handle';
const DEFAULT_STEP = 5;
/** Shift multiplies the keyboard step by this. */
const BIG_STEP = 4;
const EPSILON = 1e-6;

let nextId = 0;

/**
 * `<div kp-splitter>`: panes side by side (or stacked with `orientation="vertical"`) with a handle between each pair
 * that resizes them. The children are the panes; the behavior inserts the handles.
 *
 * Pane attributes (on the children):
 * - `size`: the initial size in percent of the splitter (`size="30"` or `"30%"`). Panes without it share the rest.
 * - `min-size`, `max-size`: limits. A plain number or a `%` is percent of the splitter (handles excluded); a `px` value
 *   is pixels (`min-size="200px"`). Pixel limits need the splitter to be laid out and are checked when sizes change.
 * - `collapsible`: Enter on a handle collapses this pane (the neighbor takes its room) and expands it again.
 *
 * Splitter attributes: `orientation` (`horizontal`, the default, or `vertical`), `step` (keyboard step in percent, 5),
 * `storage-key` (remember the sizes in `localStorage`).
 *
 * - Handles are `role="separator"`, focusable, with `aria-valuenow` (percent size of the pane before it),
 *   `aria-valuemin`, `aria-valuemax` and `aria-controls`. Arrows move by `step` (Shift: four times), Home and End go
 *   to the limits, Enter toggles a collapsible pane. Left and Right are mirrored in right-to-left text.
 * - Drag a handle with the pointer; double-click resets the sizes to their initial values (the `size` attributes).
 * - `kp-splitter-resize` (`detail: { sizes, collapsed }`) fires after every change the user makes. Setting
 *   `sizes` from code fires nothing.
 * - Panes are grid tracks in `fr`, so proportions survive window resizes; each pane scrolls its own overflow.
 *
 * ```html
 * <div kp-splitter storage-key="main-split" style="block-size: 20rem">
 *   <nav size="25" min-size="10" collapsible>…</nav>
 *   <div kp-splitter orientation="vertical">
 *     <section size="70">…</section>
 *     <section min-size="100px">…</section>
 *   </div>
 * </div>
 * ```
 */
export class KpSplitter extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-splitter';
  static readonly hosts = ['div', 'section', 'article', 'main', 'aside'];
  static readonly observedAttributes = ['orientation'];

  #panes: HTMLElement[] = [];
  #sizes: number[] = [];
  #collapsed: boolean[] = [];
  /** The size a collapsed pane gets back. */
  #restore: number[] = [];
  #initial: number[] = [];
  #observer: MutationObserver | undefined;
  #drag: { handle: HTMLElement; index: number; start: number; startSize: number; available: number; rtl: boolean } | undefined;
  #connected = false;

  /** The size of every pane in percent (a copy). Setting it (the same number of panes) resizes without firing an event. */
  get sizes(): number[] {
    return [...this.#sizes];
  }

  set sizes(value: readonly number[]) {
    if (value.length !== this.#panes.length || value.some(size => !Number.isFinite(size) || size < 0)) return;
    this.#collapsed = this.#collapsed.map(() => false);
    this.#sizes = this.#fit(normalize([...value]));
    this.#render();
  }

  /** Whether each pane is collapsed (a copy). */
  get collapsed(): boolean[] {
    return [...this.#collapsed];
  }

  get #vertical(): boolean {
    return this.host.getAttribute('orientation') === 'vertical';
  }

  override connected(): void {
    const options = { signal: this.signal };
    const host = this.host;
    host.addEventListener('pointerdown', event => this.#onPointerDown(event), options);
    host.addEventListener('pointermove', event => this.#onPointerMove(event), options);
    host.addEventListener('pointerup', event => this.#endDrag(event), options);
    host.addEventListener('pointercancel', event => this.#endDrag(event), options);
    host.addEventListener('dblclick', event => this.#onDoubleClick(event), options);
    host.addEventListener('keydown', event => this.#onKey(event), options);
    onLocaleChange(() => this.#renderHandles(), this.signal);
    if (typeof ResizeObserver === 'function') {
      // Pixel limits change with the splitter's size, and so do the handles' values.
      const observer = new ResizeObserver(() => this.#renderHandles());
      observer.observe(host);
      this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    this.#observer = new MutationObserver(records => {
      if (records.some(record => record.type === 'childList' ? this.#changedPanes(record) : true)) this.#sync(false);
    });
    this.#observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['min-size', 'max-size', 'collapsible'] });
    this.#connected = true;
    this.#sync(true);
  }

  override attributeChanged(): void {
    if (this.#connected) this.#render();
  }

  override disconnected(): void {
    this.#observer?.disconnect();
    this.#drag = undefined;
    for (const handle of this.#handles()) handle.remove();
    for (const pane of this.#panes) {
      pane.removeAttribute('data-collapsed');
      pane.removeAttribute('data-kp-splitter-pane');
    }
    this.host.style.removeProperty('--_splitter-template');
    this.host.removeAttribute('data-dragging');
    this.#panes = [];
  }

  /** Goes back to the sizes the `size` attributes describe and expands every pane. Fires `kp-splitter-resize`. */
  reset(): void {
    this.#collapsed = this.#collapsed.map(() => false);
    this.#sizes = this.#fit([...this.#initial]);
    this.#commit();
  }

  #handles(): HTMLElement[] {
    return [...this.host.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.hasAttribute(HANDLE));
  }

  #paneChildren(): HTMLElement[] {
    return [...this.host.children].filter((child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute(HANDLE));
  }

  /** A child list change that is only about our own handles is not a change of the panes. */
  #changedPanes(record: MutationRecord): boolean {
    if (record.target !== this.host) return false;
    const nodes = [...record.addedNodes, ...record.removedNodes];
    return nodes.some(node => !(node instanceof HTMLElement && node.hasAttribute(HANDLE)));
  }

  /** Reads the panes and builds the handles; keeps the sizes when only the panes' limits changed. */
  #sync(first: boolean): void {
    const panes = this.#paneChildren();
    const same = panes.length === this.#panes.length && panes.every((pane, index) => pane === this.#panes[index]);
    if (!first && same) {
      this.#renderHandles();
      return;
    }
    for (const pane of this.#panes) if (!panes.includes(pane)) pane.removeAttribute('data-collapsed');
    this.#panes = panes;
    for (const handle of this.#handles()) handle.remove();
    panes.forEach((pane, index) => {
      pane.setAttribute('data-kp-splitter-pane', '');
      if (!pane.id) pane.id = `kp-splitter-pane-${++nextId}`;
      if (index === 0) return;
      const handle = document.createElement('div');
      handle.setAttribute(HANDLE, '');
      handle.setAttribute('role', 'separator');
      handle.tabIndex = 0;
      pane.before(handle);
    });
    this.#initial = this.#initialSizes();
    this.#collapsed = panes.map(() => false);
    this.#restore = [...this.#initial];
    this.#sizes = this.#fit([...this.#initial]);
    this.#load();
    this.#render();
  }

  /** The sizes the `size` (or `kp-size`) attributes describe: the given ones as they are, the others share what is left. */
  #initialSizes(): number[] {
    const count = this.#panes.length;
    if (count === 0) return [];
    const given = this.#panes.map(pane => {
      const size = parsePercent(pane.getAttribute('kp-size') ?? pane.getAttribute('size'));
      return size === undefined || size < 0 ? undefined : size;
    });
    const used = given.reduce<number>((sum, size) => sum + (size ?? 0), 0);
    const open = given.filter(size => size === undefined).length;
    const share = open > 0 ? (used < 100 ? (100 - used) / open : 100 / count) : 0;
    return normalize(given.map(size => size ?? share));
  }

  // ---- limits, constraints ------------------------------------------------------------------------------------

  /** Main-axis pixels the panes share: the splitter's size without its handles. 0 when not laid out. */
  #availablePixels(): number {
    const axis = (box: DOMRect): number => (this.#vertical ? box.height : box.width);
    const total = axis(this.host.getBoundingClientRect());
    const handles = this.#handles().reduce((sum, handle) => sum + axis(handle.getBoundingClientRect()), 0);
    return Math.max(0, total - handles);
  }

  #limits(): { min: number[]; max: number[] } {
    const available = this.#availablePixels();
    const min: number[] = [];
    const max: number[] = [];
    for (const pane of this.#panes) {
      const low = Math.min(100, Math.max(0, parseLimit(pane.getAttribute('min-size'), available) ?? 0));
      const high = Math.min(100, Math.max(low, parseLimit(pane.getAttribute('max-size'), available) ?? 100));
      min.push(low);
      max.push(high);
    }
    return { min, max };
  }

  /** Brings `raw` (adding up to 100) inside the panes' limits; collapsed panes stay at 0 and the others take the difference. */
  #fit(raw: number[]): number[] {
    const { min, max } = this.#limits();
    const out = raw.map((size, index) => (this.#collapsed[index] ? 0 : Math.min(max[index]!, Math.max(min[index]!, size))));
    for (let round = 0; round <= out.length; round++) {
      const diff = 100 - out.reduce((sum, size) => sum + size, 0);
      if (Math.abs(diff) < EPSILON) break;
      const free = out.map((_, index) => index).filter(index => !this.#collapsed[index] && (diff > 0 ? out[index]! < max[index]! - EPSILON : out[index]! > min[index]! + EPSILON));
      if (free.length === 0) break;
      const weight = free.reduce((sum, index) => sum + out[index]!, 0);
      for (const index of free) {
        const part = weight > 0 ? out[index]! / weight : 1 / free.length;
        out[index] = Math.min(max[index]!, Math.max(min[index]!, out[index]! + diff * part));
      }
    }
    return out;
  }

  /** The smallest and largest size of the pane before handle `index` (the handle's `aria-valuemin` / `aria-valuemax`). */
  #range(index: number): { low: number; high: number } {
    const { min, max } = this.#limits();
    const total = this.#sizes[index]! + this.#sizes[index + 1]!;
    const low = Math.max(min[index]!, total - max[index + 1]!);
    const high = Math.min(max[index]!, total - min[index + 1]!);
    return low <= high ? { low, high } : { low: this.#sizes[index]!, high: this.#sizes[index]! };
  }

  /** Moves the boundary of handle `index` so the pane before it is `wanted` percent (within the limits). Expands collapsed neighbors. */
  #setBoundary(index: number, wanted: number): boolean {
    const before = this.#sizes[index]!;
    const wasCollapsed = this.#collapsed[index] || this.#collapsed[index + 1];
    this.#collapsed[index] = this.#collapsed[index + 1] = false;
    const { low, high } = this.#range(index);
    const size = Math.min(high, Math.max(low, wanted));
    const total = this.#sizes[index]! + this.#sizes[index + 1]!;
    this.#sizes[index] = size;
    this.#sizes[index + 1] = total - size;
    return wasCollapsed || Math.abs(size - before) > EPSILON;
  }

  // ---- collapse ------------------------------------------------------------------------------------------------

  /** The pane Enter on handle `index` collapses: the one before it if collapsible, else the one after. */
  #collapsePane(index: number): number | undefined {
    if (this.#panes[index]?.hasAttribute('collapsible')) return index;
    if (this.#panes[index + 1]?.hasAttribute('collapsible')) return index + 1;
    return undefined;
  }

  #toggleCollapse(index: number): boolean {
    const pane = this.#collapsePane(index);
    if (pane === undefined) return false;
    const other = pane === index ? index + 1 : index;
    if (this.#collapsed[pane]) {
      const { min } = this.#limits();
      const room = Math.max(0, this.#sizes[other]! - min[other]!);
      const size = Math.min(this.#restore[pane] || this.#initial[pane] || 0, room);
      this.#sizes[pane] = size;
      this.#sizes[other] = this.#sizes[other]! - size;
      this.#collapsed[pane] = false;
    } else {
      this.#restore[pane] = this.#sizes[pane]!;
      this.#sizes[other] = this.#sizes[other]! + this.#sizes[pane]!;
      this.#sizes[pane] = 0;
      this.#collapsed[pane] = true;
    }
    return true;
  }

  // ---- render, events, storage ---------------------------------------------------------------------------------

  #render(): void {
    const parts: string[] = [];
    this.#panes.forEach((pane, index) => {
      if (index > 0) parts.push('auto');
      parts.push(`minmax(0, ${this.#sizes[index]!.toFixed(4)}fr)`);
      pane.toggleAttribute('data-collapsed', this.#collapsed[index] === true);
    });
    this.host.style.setProperty('--_splitter-template', parts.join(' '));
    this.#renderHandles();
  }

  #renderHandles(): void {
    const { text } = getLocale();
    this.#handles().forEach((handle, index) => {
      const before = this.#panes[index];
      const after = this.#panes[index + 1];
      if (!before || !after || this.#sizes.length !== this.#panes.length) return;
      const { low, high } = this.#range(index);
      handle.setAttribute('aria-orientation', this.#vertical ? 'horizontal' : 'vertical');
      handle.setAttribute('aria-valuenow', String(Math.round(this.#sizes[index]!)));
      handle.setAttribute('aria-valuemin', String(Math.round(low)));
      handle.setAttribute('aria-valuemax', String(Math.round(high)));
      handle.setAttribute('aria-controls', before.id);
      handle.setAttribute('aria-label', formatText(text.resizePane, { position: index + 1 }));
    });
  }

  /** After a change by the user: draw, tell the app, remember. */
  #commit(): void {
    this.#render();
    this.host.dispatchEvent(
      new CustomEvent<KpSplitterResizeDetail>('kp-splitter-resize', {
        detail: { sizes: [...this.#sizes], collapsed: [...this.#collapsed] },
        bubbles: true,
      }),
    );
    this.#save();
  }

  #save(): void {
    const key = this.host.getAttribute('storage-key');
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({ sizes: this.#sizes, collapsed: this.#collapsed }));
    } catch {
      // storage full or blocked: the sizes just are not remembered
    }
  }

  #load(): void {
    const key = this.host.getAttribute('storage-key');
    if (!key) return;
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (typeof data !== 'object' || data === null) return;
      const { sizes, collapsed } = data as { sizes?: unknown; collapsed?: unknown };
      if (!Array.isArray(sizes) || sizes.length !== this.#panes.length) return;
      if (!sizes.every((size): size is number => typeof size === 'number' && Number.isFinite(size) && size >= 0)) return;
      if (Array.isArray(collapsed)) this.#collapsed = this.#panes.map((pane, index) => collapsed[index] === true && pane.hasAttribute('collapsible'));
      this.#sizes = this.#fit(normalize([...sizes]));
    } catch {
      // unreadable value: keep the initial sizes
    }
  }

  // ---- input ---------------------------------------------------------------------------------------------------

  #handleOf(target: EventTarget | null): { handle: HTMLElement; index: number } | undefined {
    const handle = target instanceof Element ? target.closest<HTMLElement>(`[${HANDLE}]`) : null;
    if (!handle || handle.parentElement !== this.host) return undefined;
    const index = this.#handles().indexOf(handle);
    return index < 0 ? undefined : { handle, index };
  }

  #isRtl(): boolean {
    return getComputedStyle(this.host).direction === 'rtl';
  }

  #onPointerDown(event: PointerEvent): void {
    const found = this.#handleOf(event.target);
    if (!found || event.button !== 0) return;
    const available = this.#availablePixels();
    if (available <= 0) return;
    event.preventDefault();
    // Focused so the keys work next, but without the focus ring: Chrome shows it for a focus set by script after
    // the pointer's own focusing was prevented, and it then stays until the next click elsewhere.
    found.handle.focus({ focusVisible: false } as FocusOptions);
    found.handle.setPointerCapture?.(event.pointerId);
    this.#drag = {
      handle: found.handle,
      index: found.index,
      start: this.#vertical ? event.clientY : event.clientX,
      startSize: this.#sizes[found.index]!,
      available,
      rtl: !this.#vertical && this.#isRtl(),
    };
    this.host.setAttribute('data-dragging', '');
  }

  #onPointerMove(event: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || event.target !== drag.handle) return;
    const delta = (this.#vertical ? event.clientY : event.clientX) - drag.start;
    const percent = ((drag.rtl ? -delta : delta) / drag.available) * 100;
    if (this.#setBoundary(drag.index, drag.startSize + percent)) this.#commit();
  }

  #endDrag(event: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || event.target !== drag.handle) return;
    this.#drag = undefined;
    this.host.removeAttribute('data-dragging');
    if (drag.handle.hasPointerCapture?.(event.pointerId)) drag.handle.releasePointerCapture(event.pointerId);
  }

  #onDoubleClick(event: MouseEvent): void {
    if (this.#handleOf(event.target)) this.reset();
  }

  #onKey(event: KeyboardEvent): void {
    const found = this.#handleOf(event.target);
    if (!found || event.altKey || event.ctrlKey || event.metaKey) return;
    const { index } = found;
    const step = (Number(this.host.getAttribute('step')) > 0 ? Number(this.host.getAttribute('step')) : DEFAULT_STEP) * (event.shiftKey ? BIG_STEP : 1);
    const current = this.#sizes[index]!;
    let changed: boolean;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        if (this.#vertical) return;
        const grow = (event.key === 'ArrowRight') !== this.#isRtl();
        changed = this.#setBoundary(index, current + (grow ? step : -step));
        break;
      }
      case 'ArrowUp':
      case 'ArrowDown':
        if (!this.#vertical) return;
        changed = this.#setBoundary(index, current + (event.key === 'ArrowDown' ? step : -step));
        break;
      case 'Home':
        changed = this.#setBoundary(index, 0);
        break;
      case 'End':
        changed = this.#setBoundary(index, 100);
        break;
      case 'Enter':
        changed = this.#toggleCollapse(index);
        break;
      default:
        return;
    }
    event.preventDefault();
    if (changed) this.#commit();
  }
}

/** Scales sizes so they add up to 100 (equal shares when they add up to 0). */
function normalize(sizes: number[]): number[] {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  if (sizes.length === 0) return sizes;
  return total > 0 ? sizes.map(size => (size / total) * 100) : sizes.map(() => 100 / sizes.length);
}

/** `"30"` or `"30%"` to 30; `undefined` for anything else. */
function parsePercent(value: string | null): number | undefined {
  if (value === null) return undefined;
  const match = /^\s*(\d+(?:\.\d+)?)\s*%?\s*$/.exec(value);
  return match ? Number(match[1]) : undefined;
}

/** A limit attribute in percent: `"20"`, `"20%"` or `"200px"` (converted with the available pixels; `undefined` when unknown). */
function parseLimit(value: string | null, availablePixels: number): number | undefined {
  if (value === null) return undefined;
  const pixels = /^\s*(\d+(?:\.\d+)?)\s*px\s*$/.exec(value);
  if (pixels) return availablePixels > 0 ? (Number(pixels[1]) / availablePixels) * 100 : undefined;
  return parsePercent(value);
}
