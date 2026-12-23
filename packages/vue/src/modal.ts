import { openDialog, type KpDialogOptions, type KpDialogRef } from '@ketpsi/ui';
import { defineComponent, getCurrentInstance, h, inject, provide, render, type AppContext, type Component, type InjectionKey } from 'vue';

const DIALOG: InjectionKey<KpDialogRef<unknown>> = Symbol('kp-dialog-ref');

/**
 * Inside a component opened with `openModal`, returns its dialog, to close it with a result:
 *
 * ```ts
 * const dialog = useDialogRef<CashBox>();
 * const save = () => dialog.close(box.value);
 * ```
 */
export function useDialogRef<R>(): KpDialogRef<R> {
  const dialog = inject(DIALOG, null);
  if (!dialog) throw new Error('useDialogRef() is only available inside a component opened with openModal().');
  return dialog as KpDialogRef<R>;
}

/** Options of `openModal`: those of `openDialog` but `content`, plus the component's props and app context. */
export interface KpModalOptions<R> extends Omit<KpDialogOptions<R>, 'content'> {
  /** Props of the component. */
  readonly props?: Readonly<Record<string, unknown>>;
  /**
   * The app whose plugins, components and provides the component sees (router, store, i18n). `useModal()` passes the
   * calling component's. Without it the component runs without the app's plugins.
   */
  readonly appContext?: AppContext | null;
}

/** Provides the dialog to the component inside it. */
const DialogScope = defineComponent({
  name: 'KpDialogScope',
  props: { dialog: { type: Object, required: true } },
  setup(props, { slots }) {
    provide(DIALOG, props.dialog as KpDialogRef<unknown>);
    return () => slots['default']?.();
  },
});

/**
 * Opens a Vue component in a modal `<dialog kp-dialog>`, the Vue version of `KpModal.open` in `@ketpsi/ui-angular`.
 * The component is rendered in the dialog's body, reads its dialog with `useDialogRef()`, and is unmounted when the
 * dialog closes. In a component, prefer `useModal()`, which passes the app's context.
 *
 * ```ts
 * const ref = openModal<CashBox>(CashEdit, { title: 'Edit cash box', props: { id: 5 } });
 * const saved = await ref.closed; // undefined when dismissed
 * ```
 */
export function openModal<R = unknown>(component: Component, options: KpModalOptions<R> = {}): KpDialogRef<R> {
  const { props, appContext, ...dialogOptions } = options;
  const ref = openDialog<R>(dialogOptions);
  const host = document.createElement('div');
  host.setAttribute('kp-modal-content', '');
  ref.body.append(host);
  const vnode = h(DialogScope, { dialog: ref }, { default: () => h(component, props ?? null) });
  if (appContext) vnode.appContext = appContext;
  render(vnode, host);
  void ref.closed.finally(() => queueMicrotask(() => render(null, host)));
  return ref;
}

/**
 * Returns `openModal` bound to the calling component's app, so the opened component sees the app's plugins and
 * provides. Call it in `setup`; call the returned function whenever a dialog should open.
 */
export function useModal(): <R = unknown>(component: Component, options?: Omit<KpModalOptions<R>, 'appContext'>) => KpDialogRef<R> {
  const appContext = getCurrentInstance()?.appContext ?? null;
  return (component, options = {}) => openModal(component, { ...options, appContext });
}
