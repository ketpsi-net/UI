import { ensureId, getLocale } from '@ketpsi-net/ui-core';
import { openDialog, type KpDialogButton } from '../dialog/dialog';

export type KpMessageType = 'info' | 'success' | 'warning' | 'danger' | 'question';
export type KpMessageBoxButtons = 'ok' | 'ok-cancel' | 'yes-no' | 'yes-no-cancel';
export type KpMessageBoxResult = 'ok' | 'cancel' | 'yes' | 'no';

export interface KpMessageBoxOptions {
  readonly message: string | Node;
  readonly title?: string;
  /** Picks the icon and color. Default `info`. */
  readonly type?: KpMessageType;
  /** Default `ok`. */
  readonly buttons?: KpMessageBoxButtons;
  /** The button focused when the box opens. Default: the main one (OK or Yes). */
  readonly defaultButton?: KpMessageBoxResult;
}

export type KpMessageOptions = Omit<KpMessageBoxOptions, 'message' | 'buttons'>;

/** Buttons in display order; the main one is last, so it sits at the inline end. */
const RESULTS: Record<KpMessageBoxButtons, readonly KpMessageBoxResult[]> = {
  ok: ['ok'],
  'ok-cancel': ['cancel', 'ok'],
  'yes-no': ['no', 'yes'],
  'yes-no-cancel': ['cancel', 'no', 'yes'],
};

/** What Escape means: Cancel when there is one, otherwise No, otherwise OK. */
function escapeResult(results: readonly KpMessageBoxResult[]): KpMessageBoxResult {
  if (results.includes('cancel')) return 'cancel';
  return results.includes('no') ? 'no' : 'ok';
}

/** Shows a modal message and resolves with the button chosen. Escape counts as Cancel, else No, else OK. */
function show(options: KpMessageBoxOptions): Promise<KpMessageBoxResult> {
  const { text } = getLocale();
  const type = options.type ?? 'info';
  const results = RESULTS[options.buttons ?? 'ok'];
  const main = results.at(-1)!;
  const focused = options.defaultButton ?? main;

  const message = document.createElement('p');
  message.setAttribute('kp-message-box-message', '');
  if (typeof options.message === 'string') message.textContent = options.message;
  else message.append(options.message);

  const buttons: KpDialogButton<KpMessageBoxResult>[] = results.map(result => ({
    label: text[result],
    value: result,
    ...(result === main ? (type === 'danger' ? { color: 'danger' as const } : {}) : { color: 'neutral' as const, variant: 'outlined' as const }),
    autofocus: result === focused,
  }));

  const ref = openDialog<KpMessageBoxResult>({
    content: message,
    buttons,
    size: 'sm',
    role: 'alertdialog',
    closeButton: false,
    closeOnBackdrop: false,
    ...(options.title ? { title: options.title } : {}),
  });
  ref.element.setAttribute('kp-message-box', type);
  const messageId = ensureId(message, 'kp-message');
  ref.element.setAttribute('aria-describedby', messageId);
  if (!options.title) ref.element.setAttribute('aria-labelledby', messageId);

  return ref.closed.then(result => result ?? escapeResult(results));
}

/**
 * Modal message boxes that return promises, replacing the old `MessageBoxService`.
 *
 * ```ts
 * await messageBox.alert('Saved.', { type: 'success' });
 * if (await messageBox.confirm('Delete this cash box?', { type: 'danger' })) await remove();
 * const answer = await messageBox.ask('Save changes before closing?'); // 'yes' | 'no' | 'cancel'
 * ```
 */
export const messageBox = {
  show,

  /** One OK button. */
  alert(message: string | Node, options: KpMessageOptions = {}): Promise<void> {
    return show({ ...options, message, buttons: 'ok' }).then(() => undefined);
  },

  /** Yes and No; `true` for Yes. Escape is No. */
  confirm(message: string | Node, options: KpMessageOptions = {}): Promise<boolean> {
    return show({ type: 'question', ...options, message, buttons: 'yes-no' }).then(result => result === 'yes');
  },

  /** Yes, No and Cancel. Escape is Cancel. */
  ask(message: string | Node, options: KpMessageOptions = {}): Promise<'yes' | 'no' | 'cancel'> {
    return show({ type: 'question', ...options, message, buttons: 'yes-no-cancel' }) as Promise<'yes' | 'no' | 'cancel'>;
  },
};
