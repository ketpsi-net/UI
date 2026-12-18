import { ensureId, getLocale, KpBehavior, onLocaleChange, renderTemplate, upgrade } from '@ketpsi-net/ui-core';
import { ensureDefined } from '../internal/ensure-defined';
import template from './dialog.html?raw';

/**
 * `<dialog kp-dialog>`: styles and completes the native modal dialog. The browser already traps focus, makes the page
 * inert, closes on Escape and gives focus back on close; open it with `dialog.showModal()`.
 *
 * - Parts (all optional): `[kp-dialog-header]`, `[kp-dialog-title]` (names the dialog), `[kp-dialog-body]` (scrolls),
 *   `[kp-dialog-footer]`.
 * - `[kp-dialog-close="value"]` on a button closes the dialog with that `returnValue`. An empty one gets a localized
 *   "Close" label and shows as ×.
 * - `size`: `sm`, `md` (default), `lg`, `full`.
 * - `drawer="start"` or `drawer="end"`: a full-height panel that slides in from that side (follows RTL).
 * - `close-on-backdrop="false"`: a click outside does not close. `persistent`: neither a click outside nor Escape closes.
 *
 * ```html
 * <dialog kp-dialog id="edit">
 *   <header kp-dialog-header><h2 kp-dialog-title>Edit</h2><button type="button" kp-dialog-close></button></header>
 *   <div kp-dialog-body>…</div>
 *   <footer kp-dialog-footer><button kp-button kp-dialog-close="ok">OK</button></footer>
 * </dialog>
 * ```
 */
export class KpDialog extends KpBehavior<HTMLDialogElement> {
  static readonly attribute = 'kp-dialog';
  static readonly hosts = ['dialog'];

  /** Close buttons this behavior labelled, so it can relabel them when the locale changes. */
  readonly #labelled = new Set<HTMLElement>();

  override connected(): void {
    const host = this.host;
    const options = { signal: this.signal };

    host.addEventListener(
      'click',
      event => {
        const closer = (event.target as Element | null)?.closest?.('[kp-dialog-close]');
        if (closer && host.contains(closer)) {
          host.close(closer.getAttribute('kp-dialog-close') ?? '');
          return;
        }
        if (event.target === host && isOutside(event, host) && this.#closesOnBackdrop()) this.#requestClose();
      },
      options,
    );
    host.addEventListener(
      'cancel',
      event => {
        if (host.hasAttribute('persistent')) event.preventDefault();
      },
      options,
    );

    const title = host.querySelector('[kp-dialog-title]');
    if (title && !host.hasAttribute('aria-labelledby') && !host.hasAttribute('aria-label')) {
      host.setAttribute('aria-labelledby', ensureId(title, 'kp-dialog-title'));
    }
    this.#labelCloseButtons();
    onLocaleChange(() => this.#labelCloseButtons(), this.signal);
  }

  #closesOnBackdrop(): boolean {
    return !this.host.hasAttribute('persistent') && this.host.getAttribute('close-on-backdrop') !== 'false';
  }

  /** Closes like Escape does (a cancelable `cancel` event first) where the browser supports it. */
  #requestClose(): void {
    const host = this.host as HTMLDialogElement & { requestClose?: () => void };
    if (typeof host.requestClose === 'function') host.requestClose();
    else host.close();
  }

  #labelCloseButtons(): void {
    const label = getLocale().text.close;
    for (const button of this.host.querySelectorAll<HTMLElement>('[kp-dialog-close]')) {
      const unnamed = !button.textContent?.trim() && !button.hasAttribute('aria-labelledby');
      if (this.#labelled.has(button) || (unnamed && !button.hasAttribute('aria-label'))) {
        button.setAttribute('aria-label', label);
        this.#labelled.add(button);
      }
    }
  }
}

function isOutside(event: MouseEvent, element: Element): boolean {
  // A click on the backdrop is reported on the dialog itself, with coordinates outside its box.
  if (event.detail === 0) return false; // a click made with the keyboard (Enter/Space), not with a pointer
  const rect = element.getBoundingClientRect();
  return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
}

export type KpColor = 'primary' | 'neutral' | 'danger' | 'success' | 'warning';

export interface KpDialogButton<T> {
  readonly label: string;
  /** What `closed` resolves to when this button is chosen. */
  readonly value: T;
  readonly color?: KpColor;
  readonly variant?: 'filled' | 'outlined' | 'text';
  /** Gets the focus when the dialog opens. Without one, the browser focuses the first focusable element. */
  readonly autofocus?: boolean;
}

export interface KpDialogOptions<T> {
  readonly title?: string;
  /** Text (shown as text, never as HTML) or a node to put in the body. */
  readonly content?: string | Node;
  /** Footer buttons, in order. Put the main action last: it then sits at the inline end. */
  readonly buttons?: readonly KpDialogButton<T>[];
  readonly size?: 'sm' | 'md' | 'lg' | 'full';
  /** Open as a full-height panel at the start or end side instead of in the middle. */
  readonly drawer?: 'start' | 'end';
  /** Show the × button. Default `true`. */
  readonly closeButton?: boolean;
  /** Close when the backdrop is clicked. Default `true`. */
  readonly closeOnBackdrop?: boolean;
  /** Neither a click outside nor Escape closes; only buttons and `close()`. */
  readonly persistent?: boolean;
  /** `alertdialog` for messages that need an answer. Default `dialog`. */
  readonly role?: 'dialog' | 'alertdialog';
  /** Accessible name when there is no title. */
  readonly label?: string;
}

export interface KpDialogRef<T> {
  readonly element: HTMLDialogElement;
  /** The `[kp-dialog-body]` element, to put content in. */
  readonly body: HTMLElement;
  /** Resolves when the dialog closes: with a button's value or the value given to `close`, or `undefined` (Escape, ×, backdrop). */
  readonly closed: Promise<T | undefined>;
  close(value?: T): void;
}

/**
 * Opens a modal dialog built from options and removes it from the page after it closes.
 *
 * ```ts
 * const ref = openDialog({
 *   title: 'Delete cash box',
 *   content: 'The cash box and its history will be deleted.',
 *   buttons: [
 *     { label: 'Cancel', value: false, variant: 'outlined', color: 'neutral' },
 *     { label: 'Delete', value: true, color: 'danger', autofocus: true },
 *   ],
 * });
 * if (await ref.closed) await deleteCashBox();
 * ```
 */
export function openDialog<T = unknown>(options: KpDialogOptions<T> = {}): KpDialogRef<T> {
  ensureDefined(KpDialog);
  const element = renderTemplate(template).querySelector('dialog')!;
  const header = element.querySelector<HTMLElement>('[kp-dialog-header]')!;
  const title = element.querySelector<HTMLElement>('[kp-dialog-title]')!;
  const body = element.querySelector<HTMLElement>('[kp-dialog-body]')!;
  const footer = element.querySelector<HTMLElement>('[kp-dialog-footer]')!;

  if (options.title) title.textContent = options.title;
  else title.remove();
  if (options.closeButton === false) header.querySelector('[kp-dialog-close]')!.remove();
  if (!header.children.length) header.remove();
  if (options.label) element.setAttribute('aria-label', options.label);
  if (options.role) element.setAttribute('role', options.role);
  if (options.size) element.setAttribute('size', options.size);
  if (options.drawer) element.setAttribute('drawer', options.drawer);
  if (options.persistent) element.setAttribute('persistent', '');
  if (options.closeOnBackdrop === false) element.setAttribute('close-on-backdrop', 'false');

  if (typeof options.content === 'string') body.textContent = options.content;
  else if (options.content) body.append(options.content);

  let result: T | undefined;
  const buttons = options.buttons ?? [];
  for (const choice of buttons) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('kp-button', '');
    button.textContent = choice.label;
    if (choice.color && choice.color !== 'primary') button.setAttribute('color', choice.color);
    if (choice.variant && choice.variant !== 'filled') button.setAttribute('variant', choice.variant);
    if (choice.autofocus) button.autofocus = true;
    button.addEventListener('click', () => close(choice.value));
    footer.append(button);
  }
  if (!buttons.length) footer.remove();

  function close(value?: T): void {
    result = value;
    element.close();
  }

  const closed = new Promise<T | undefined>(resolve => {
    element.addEventListener(
      'close',
      () => {
        element.remove();
        resolve(result);
      },
      { once: true },
    );
  });

  document.body.append(element);
  upgrade(element);
  element.showModal();
  return { element, body, closed, close };
}
