import { getLocale, hidePopover, isAnchorInView, isPopoverOpen, placeFloating, showPopover } from '@ketpsi-net/ui-core';
import type { ColumnLayout } from './layout';

/**
 * The column chooser of a data table: a popup with a checkbox per column (locked columns are shown checked and
 * disabled) and a button that restores the definition's layout. Changes apply at once.
 */
export class ColumnChooser<T> {
  readonly #popup: HTMLElement;
  readonly #list: HTMLElement;
  readonly #reset: HTMLButtonElement;
  readonly #layout: () => ColumnLayout<T>;
  readonly #changed: () => void;
  #opener: HTMLElement | null = null;
  #whileOpen: AbortController | undefined;

  constructor(layout: () => ColumnLayout<T>, changed: () => void) {
    this.#layout = layout;
    this.#changed = changed;
    this.#popup = document.createElement('div');
    this.#popup.setAttribute('kp-data-table-columns', '');
    this.#popup.setAttribute('role', 'dialog');
    this.#popup.setAttribute('popover', 'manual');
    this.#popup.hidden = true;
    this.#list = document.createElement('div');
    this.#list.setAttribute('kp-data-table-columns-list', '');
    this.#reset = document.createElement('button');
    this.#reset.type = 'button';
    this.#reset.setAttribute('kp-button', '');
    this.#reset.setAttribute('variant', 'text');
    this.#reset.setAttribute('size', 'sm');
    this.#popup.append(this.#list, this.#reset);
    document.body.append(this.#popup);

    this.#list.addEventListener('change', event => {
      const box = event.target as HTMLInputElement;
      this.#layout().setVisible(box.value, box.checked);
      this.#changed();
      this.#render();
    });
    this.#reset.addEventListener('click', () => {
      this.#layout().reset();
      this.#changed();
      this.#render();
    });
    this.#popup.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.close();
      }
    });
  }

  get isOpen(): boolean {
    return isPopoverOpen(this.#popup);
  }

  open(anchor: HTMLElement, opener: HTMLElement | null = anchor): void {
    this.#opener = opener;
    this.#popup.dir = getComputedStyle(anchor).direction === 'rtl' ? 'rtl' : 'ltr';
    this.#render();
    showPopover(this.#popup);
    placeFloating(anchor, this.#popup, { placement: 'bottom' });
    this.#list.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus();
    this.#whileOpen = new AbortController();
    document.addEventListener(
      'pointerdown',
      event => {
        const target = event.target as Node;
        if (!this.#popup.contains(target) && !this.#opener?.contains(target)) this.close(false);
      },
      { capture: true, signal: this.#whileOpen.signal },
    );
    this.#popup.addEventListener(
      'focusout',
      event => {
        const next = event.relatedTarget as Node | null;
        if (next && !this.#popup.contains(next)) this.close(false);
      },
      { signal: this.#whileOpen.signal },
    );
    // Follows its button while the page scrolls; closes once the button is out of sight.
    addEventListener(
      'scroll',
      event => {
        if (event.target instanceof Node && this.#popup.contains(event.target)) return;
        if (isAnchorInView(anchor)) placeFloating(anchor, this.#popup, { placement: 'bottom' });
        else this.close(false);
      },
      { capture: true, passive: true, signal: this.#whileOpen.signal },
    );
  }

  close(returnFocus = true): void {
    if (!this.isOpen) return;
    this.#whileOpen?.abort();
    hidePopover(this.#popup);
    if (returnFocus) this.#opener?.focus();
  }

  destroy(): void {
    this.close(false);
    this.#popup.remove();
  }

  #render(): void {
    const { text } = getLocale();
    this.#popup.setAttribute('aria-label', text.columns);
    this.#reset.textContent = text.resetColumns;
    this.#list.replaceChildren(
      ...this.#layout().all.map(({ id, column, visible }) => {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.setAttribute('kp-checkbox', '');
        box.value = id;
        box.checked = visible;
        box.disabled = Boolean(column.locked);
        label.append(box, ` ${column.title}`);
        return label;
      }),
    );
  }
}
