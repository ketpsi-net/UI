import { openDialog, type KpDialogOptions, type KpDialogRef } from '@ketpsi/ui';
import { createContext, createElement, useContext, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

const DialogContext = createContext<KpDialogRef<unknown> | null>(null);

/**
 * Inside content opened with `openModal`, returns its dialog, to close it with a result:
 *
 * ```ts
 * const dialog = useDialogRef<CashBox>();
 * <button kp-button="" onClick={() => dialog.close(box)}>Save</button>
 * ```
 */
export function useDialogRef<R>(): KpDialogRef<R> {
  const dialog = useContext(DialogContext);
  if (!dialog) throw new Error('useDialogRef() is only available inside content opened with openModal().');
  return dialog as KpDialogRef<R>;
}

/** Options of `openModal`: those of `openDialog` but `content`, plus a wrapper for React context. */
export interface KpModalOptions<R> extends Omit<KpDialogOptions<R>, 'content'> {
  /**
   * Wraps the content, to give it the providers it needs (a router, a query client, a theme context): the content is
   * rendered in a React root of its own, so it does not see the caller's providers.
   */
  readonly wrap?: (content: ReactNode) => ReactNode;
}

/**
 * Opens React content in a modal `<dialog kp-dialog>`, the React version of `KpModal.open` in `@ketpsi/ui-angular`.
 * The content is rendered in its own React root in the dialog's body, reads its dialog with `useDialogRef()`, and is
 * unmounted when the dialog closes.
 *
 * ```ts
 * const ref = openModal<CashBox>(<CashEdit id={5} />, { title: 'Edit cash box' });
 * const saved = await ref.closed; // undefined when dismissed
 * ```
 */
export function openModal<R = unknown>(content: ReactNode, options: KpModalOptions<R> = {}): KpDialogRef<R> {
  const { wrap, ...dialogOptions } = options;
  const ref = openDialog<R>(dialogOptions);
  const host = document.createElement('div');
  host.setAttribute('kp-modal-content', '');
  ref.body.append(host);
  const root = createRoot(host);
  const provided = createElement(DialogContext.Provider, { value: ref as KpDialogRef<unknown> }, content);
  root.render(wrap ? wrap(provided) : provided);
  void ref.closed.finally(() => queueMicrotask(() => root.unmount()));
  return ref;
}
