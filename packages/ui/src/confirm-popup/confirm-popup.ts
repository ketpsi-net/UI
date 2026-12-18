import { ensureId, getBehavior, getLocale, upgrade } from '@ketpsi-net/ui-core';
import type { KpMessageType } from '../message-box/message-box';
import { KpOverlay } from '../overlay/overlay';

export interface KpConfirmPopupOptions {
  /** `danger` makes the Yes button red. Default `question`. */
  readonly type?: KpMessageType;
  /** Labels of the two buttons. Default: the locale's Yes and No. */
  readonly yes?: string;
  readonly no?: string;
  /** The button focused when the popup opens. Default `yes`. */
  readonly defaultButton?: 'yes' | 'no';
}

let active: { close(): void } | undefined;

/**
 * Asks a yes/no question in a small panel next to `anchor` (PrimeNG's `p-confirmPopup`) and resolves with `true` for
 * Yes. It isn't a component of its own: it puts a message and two `kp-button`s in a `kp-overlay` panel, so it opens,
 * follows the anchor and closes the way that panel does. Escape, a click outside, tabbing out or the anchor scrolling
 * away count as No. Opening another one answers No to the one already open.
 *
 * ```ts
 * if (await confirmPopup(button, 'این درگاه حذف شود؟', { type: 'danger' })) await remove(gateway);
 * ```
 */
export function confirmPopup(anchor: HTMLElement, message: string | Node, options: KpConfirmPopupOptions = {}): Promise<boolean> {
  active?.close();
  const { text } = getLocale();
  const type = options.type ?? 'question';

  const panel = document.createElement('div');
  panel.setAttribute('kp-overlay', '');
  panel.setAttribute('kp-confirm-popup', type);
  panel.setAttribute('role', 'alertdialog');
  const body = document.createElement('p');
  body.setAttribute('kp-confirm-popup-message', '');
  if (typeof message === 'string') body.textContent = message;
  else body.append(message);
  panel.setAttribute('aria-describedby', ensureId(body, 'kp-confirm'));
  panel.setAttribute('aria-labelledby', body.id);

  const footer = document.createElement('div');
  footer.setAttribute('kp-confirm-popup-actions', '');
  const button = (label: string, answer: boolean): HTMLButtonElement => {
    const element = document.createElement('button');
    element.type = 'button';
    element.setAttribute('kp-button', '');
    element.setAttribute('size', 'sm');
    if (answer) {
      if (type === 'danger') element.setAttribute('color', 'danger');
    } else {
      element.setAttribute('color', 'neutral');
      element.setAttribute('variant', 'outlined');
    }
    element.textContent = label;
    element.addEventListener('click', () => finish(answer));
    return element;
  };
  const no = button(options.no ?? text.no, false);
  const yes = button(options.yes ?? text.yes, true);
  // The main button last, at the inline end, like messageBox.
  footer.append(no, yes);
  panel.append(body, footer);

  let resolve!: (answer: boolean) => void;
  const answered = new Promise<boolean>(r => (resolve = r));
  let done = false;
  let watcher: MutationObserver | undefined;
  function finish(answer: boolean): void {
    if (done) return;
    done = true;
    watcher?.disconnect();
    if (active === handle) active = undefined;
    const overlay = getBehavior(panel, KpOverlay);
    // Focus goes back to the anchor when the panel had it, as on Escape.
    if (overlay?.isOpen) overlay.close();
    panel.remove();
    resolve(answer);
  }
  const handle = { close: () => finish(false) };
  active = handle;

  document.body.append(panel);
  upgrade(panel);
  const overlay = getBehavior(panel, KpOverlay);
  if (!overlay) {
    // kp-overlay isn't registered: nothing can show the question.
    finish(false);
    return answered;
  }
  overlay.open(anchor);
  (options.defaultButton === 'no' ? no : yes).focus();
  // The panel hides itself on Escape, a click outside, focus leaving it or the anchor scrolling away: that's No.
  watcher = new MutationObserver(() => {
    if (panel.hidden) finish(false);
  });
  watcher.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  return answered;
}
