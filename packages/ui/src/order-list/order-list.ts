import { formatText, getLocale, KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';

type Command = 'up' | 'down' | 'top' | 'bottom';
const COMMANDS: readonly Command[] = ['up', 'down', 'top', 'bottom'];

/** `detail` of `kp-reorder`: the item that moves, its old and new index, and the values in the new order. */
export interface KpReorderDetail {
  readonly item: HTMLElement;
  readonly from: number;
  readonly to: number;
  readonly values: string[];
}

/**
 * `<ol kp-order-list>`: a list the user puts in order, such as payment gateways by priority (PrimeNG's `p-orderList`).
 * Each `li` is an item with any content, its own buttons included; its value is `data-value`, else its label: its
 * `aria-label`, a `[kp-order-list-label]` inside it, or its text without its buttons.
 *
 * - Drag an item to its place (a line shows where it goes), or focus it and press Alt+Up / Alt+Down (Alt+Home /
 *   Alt+End for the top and bottom). Arrows, Home and End move the focus between items; one Tab stop.
 * - Up, down, top and bottom buttons after the list move the current item: the one last clicked or focused.
 * - Each move fires `kp-reorder` (`detail: { item, from, to, values }`) before the list changes. It is cancelable:
 *   a framework that renders the items from an array (Angular `@for`) cancels it and reorders its array instead.
 * - The new place is announced to screen readers ("Gateway A: 2 of 5").
 * - `name`: a form gets the values in their order. `aria-disabled="true"` on the list stops every move.
 *
 * ```html
 * <ol kp-order-list name="gateways" aria-label="Payment gateways">
 *   <li data-value="7">Mellat <button type="button">Edit</button></li>
 *   <li data-value="9">Saman</li>
 * </ol>
 * ```
 */
export class KpOrderList extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-order-list';
  static readonly hosts = ['ol', 'ul'];

  #controls: HTMLElement | undefined;
  #status: HTMLElement | undefined;
  readonly #buttons = new Map<Command, HTMLButtonElement>();
  #current: HTMLElement | null = null;
  #dragged: HTMLElement | null = null;
  #observer: MutationObserver | undefined;

  /** The items, in their order. */
  get items(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>(':scope > li')];
  }

  /** The values (`data-value`, else the text) in their order. */
  get values(): string[] {
    return this.items.map(valueOf);
  }

  override connected(): void {
    const host = this.host;
    const controls = document.createElement('div');
    controls.setAttribute('kp-order-list-controls', '');
    controls.setAttribute('role', 'group');
    for (const command of COMMANDS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('kp-button', '');
      button.setAttribute('variant', 'outlined');
      button.setAttribute('size', 'sm');
      button.setAttribute('kp-order-list-command', command);
      this.#buttons.set(command, button);
      controls.append(button);
    }
    const status = document.createElement('span');
    status.setAttribute('kp-order-list-status', '');
    status.setAttribute('role', 'status');
    host.after(controls, status);
    this.#controls = controls;
    this.#status = status;

    const options = { signal: this.signal };
    controls.addEventListener('click', event => {
      const command = (event.target as Element).closest<HTMLElement>('[kp-order-list-command]')?.getAttribute('kp-order-list-command') as Command | null;
      if (command) this.#command(command);
    }, options);
    host.addEventListener('click', event => this.#onClick(event), options);
    host.addEventListener('focusin', event => {
      const item = this.#itemOf(event.target);
      if (item) this.#setCurrent(item);
    }, options);
    host.addEventListener('keydown', event => this.#onKey(event), options);
    host.addEventListener('dragstart', event => this.#onDragStart(event), options);
    host.addEventListener('dragover', event => this.#onDragOver(event), options);
    host.addEventListener('dragleave', event => !host.contains(event.relatedTarget as Node | null) && this.#clearDropMark(), options);
    host.addEventListener('drop', event => this.#onDrop(event), options);
    host.addEventListener('dragend', () => this.#endDrag(), options);
    // `formdata` doesn't bubble, hence capture.
    document.addEventListener('formdata', event => this.#onFormData(event), { ...options, capture: true });
    onLocaleChange(() => this.#render(), this.signal);
    this.#observer = new MutationObserver(() => this.#render());
    this.#observer.observe(host, { childList: true, attributes: true, attributeFilter: ['aria-disabled'] });
    this.#render();
  }

  override disconnected(): void {
    this.#observer?.disconnect();
    this.#controls?.remove();
    this.#status?.remove();
    this.#controls = this.#status = undefined;
    this.#buttons.clear();
    for (const item of this.items) {
      item.removeAttribute('tabindex');
      item.removeAttribute('draggable');
      item.removeAttribute('data-current');
    }
  }

  /** Moves `item` to `index`; returns whether it moved (not when `kp-reorder` was canceled). */
  move(item: HTMLElement, index: number): boolean {
    const items = this.items;
    const from = items.indexOf(item);
    const to = Math.max(0, Math.min(items.length - 1, index));
    if (from < 0 || from === to || this.#locked) return false;
    const order = items.filter(other => other !== item);
    order.splice(to, 0, item);
    const detail: KpReorderDetail = { item, from, to, values: order.map(valueOf) };
    const hadFocus = item.contains(document.activeElement);
    const allowed = this.host.dispatchEvent(new CustomEvent<KpReorderDetail>('kp-reorder', { detail, bubbles: true, cancelable: true }));
    if (allowed) {
      const next = order[to + 1];
      this.host.insertBefore(item, next ?? null);
    }
    // Moving a focused element can drop its focus; a framework re-rendering the list may move it too.
    if (hadFocus) {
      item.focus();
      if (!allowed) setTimeout(() => item.isConnected && !item.contains(document.activeElement) && item.focus());
    }
    this.#current = item;
    this.#render(); // now, not when the observer runs: the buttons must be right for the next click
    const { text } = getLocale();
    this.#status!.textContent = formatText(text.movedTo, { item: labelOf(item), position: to + 1, count: items.length });
    return allowed;
  }

  get #locked(): boolean {
    return this.host.getAttribute('aria-disabled') === 'true';
  }

  #render(): void {
    const items = this.items;
    if (this.#current && !items.includes(this.#current)) this.#current = null;
    const focusable = this.#current ?? items[0] ?? null;
    for (const item of items) {
      item.tabIndex = item === focusable ? 0 : -1;
      item.draggable = !this.#locked;
      item.toggleAttribute('data-current', item === this.#current);
    }
    const { text } = getLocale();
    this.#controls?.setAttribute('aria-label', text.reorder);
    const index = this.#current ? items.indexOf(this.#current) : -1;
    const labels: Record<Command, [string, boolean]> = {
      up: [text.moveUp, index > 0],
      down: [text.moveDown, index >= 0 && index < items.length - 1],
      top: [text.moveToTop, index > 0],
      bottom: [text.moveToBottom, index >= 0 && index < items.length - 1],
    };
    for (const [command, button] of this.#buttons) {
      const [label, enabled] = labels[command];
      button.setAttribute('aria-label', label);
      button.title = label;
      button.disabled = this.#locked || !enabled;
    }
  }

  #setCurrent(item: HTMLElement): void {
    if (this.#current === item) return;
    this.#current = item;
    this.#render();
  }

  #itemOf(target: EventTarget | null): HTMLElement | null {
    const item = target instanceof Element ? target.closest('li') : null;
    return item && item.parentElement === this.host ? item : null;
  }

  #command(command: Command): void {
    const item = this.#current;
    if (!item) return;
    const index = this.items.indexOf(item);
    const to = command === 'up' ? index - 1 : command === 'down' ? index + 1 : command === 'top' ? 0 : this.items.length - 1;
    this.move(item, to);
  }

  #onClick(event: MouseEvent): void {
    const item = this.#itemOf(event.target);
    if (!item) return;
    this.#setCurrent(item);
    // A click on the item itself (not on a button or field inside it) focuses it, so the keys work next.
    const interactive = (event.target as Element).closest('button, a, input, select, textarea, [tabindex]:not(li)');
    if (!interactive || interactive === item) item.focus();
  }

  #onKey(event: KeyboardEvent): void {
    const item = event.target instanceof HTMLElement && event.target.parentElement === this.host ? event.target : null;
    if (!item) return; // keys in a field or button inside an item are theirs
    const items = this.items;
    const index = items.indexOf(item);
    const keys: Record<string, number> = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: items.length - 1 };
    const to = keys[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (event.altKey) this.move(item, to);
    else items[Math.max(0, Math.min(items.length - 1, to))]?.focus();
  }

  // ---- drag and drop -------------------------------------------------------------------------------------------

  #onDragStart(event: DragEvent): void {
    const item = this.#itemOf(event.target);
    if (!item || this.#locked) return;
    this.#dragged = item;
    this.#setCurrent(item);
    item.setAttribute('data-dragging', '');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', labelOf(item)); // Firefox starts a drag only with some data
    }
  }

  #onDragOver(event: DragEvent): void {
    const dragged = this.#dragged;
    const item = this.#itemOf(event.target);
    if (!dragged || !item) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    const rect = item.getBoundingClientRect();
    const after = event.clientY > rect.top + rect.height / 2;
    this.#clearDropMark();
    if (item !== dragged) item.setAttribute(after ? 'data-drop-after' : 'data-drop-before', '');
  }

  #onDrop(event: DragEvent): void {
    const dragged = this.#dragged;
    const item = this.#itemOf(event.target);
    if (!dragged || !item) return;
    event.preventDefault();
    const after = item.hasAttribute('data-drop-after');
    const before = item.hasAttribute('data-drop-before');
    this.#endDrag();
    if (item === dragged || (!after && !before)) return;
    const others = this.items.filter(other => other !== dragged);
    this.move(dragged, others.indexOf(item) + (after ? 1 : 0));
  }

  #clearDropMark(): void {
    for (const item of this.host.querySelectorAll('[data-drop-before], [data-drop-after]')) {
      item.removeAttribute('data-drop-before');
      item.removeAttribute('data-drop-after');
    }
  }

  #endDrag(): void {
    this.#dragged?.removeAttribute('data-dragging');
    this.#dragged = null;
    this.#clearDropMark();
  }

  #onFormData(event: FormDataEvent): void {
    const name = this.host.getAttribute('name');
    if (!name || event.target !== this.host.closest('form') || this.#locked) return;
    for (const value of this.values) event.formData.append(name, value);
  }
}

function valueOf(item: HTMLElement): string {
  return item.dataset['value'] ?? labelOf(item);
}

/**
 * The item's name for announcements and its default value: its `aria-label`, else the text of a `[kp-order-list-label]`
 * inside it, else its text without its buttons and fields (shortened).
 */
function labelOf(item: HTMLElement): string {
  const label = item.getAttribute('aria-label') ?? item.querySelector('[kp-order-list-label]')?.textContent ?? ownText(item);
  const text = label.replace(/\s+/g, ' ').trim();
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}

function ownText(element: Element): string {
  const parts: string[] = [];
  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) parts.push(node.textContent ?? '');
    else if (node instanceof Element && !node.matches('button, a, input, select, textarea, [aria-hidden="true"]')) parts.push(ownText(node));
  }
  return parts.join(' ');
}
