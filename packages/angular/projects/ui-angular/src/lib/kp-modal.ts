import {
  ApplicationRef,
  createComponent,
  EnvironmentInjector,
  inject,
  Injectable,
  InjectionToken,
  Injector,
  type Type,
} from '@angular/core';
import { openDialog, type KpDialogOptions, type KpDialogRef } from '@ketpsi-net/ui';

/** The dialog an Angular component was opened in. Read it with `injectDialogRef()`. */
export const KP_DIALOG_REF = new InjectionToken<KpDialogRef<unknown>>('KP_DIALOG_REF');

/**
 * Inside a component opened with `KpModal.open`, returns its dialog, to close it with a result:
 *
 * ```ts
 * readonly #dialog = injectDialogRef<CashBox>();
 * save() { this.#dialog.close(this.form.getRawValue()); }
 * ```
 */
export function injectDialogRef<R>(): KpDialogRef<R> {
  return inject(KP_DIALOG_REF) as KpDialogRef<R>;
}

export interface KpModalOptions<R> extends Omit<KpDialogOptions<R>, 'content'> {
  /** Values for the component's inputs, by input name. */
  readonly inputs?: Readonly<Record<string, unknown>>;
  /**
   * Parent injector of the opened component. Default: the application's root injector. Pass the caller's
   * (`inject(Injector)` in the calling component) so the component sees providers of that component or route.
   */
  readonly injector?: Injector;
}

/**
 * Opens a standalone component in a modal `<dialog kp-dialog>`, replacing the old `ModalService.open()`. The
 * component is created under `options.injector` (default: the root injector), is destroyed when the dialog closes,
 * and can inject its dialog with `injectDialogRef()`.
 *
 * ```ts
 * const ref = inject(KpModal).open<CashEdit, CashBox>(CashEdit, { title: 'Edit cash box', inputs: { id: 5 } });
 * const saved = await ref.closed; // undefined when dismissed
 * ```
 */
@Injectable({ providedIn: 'root' })
export class KpModal {
  readonly #appRef = inject(ApplicationRef);
  readonly #environment = inject(EnvironmentInjector);
  readonly #injector = inject(Injector);

  open<C, R = unknown>(component: Type<C>, options: KpModalOptions<R> = {}): KpDialogRef<R> {
    const { inputs, injector, ...dialogOptions } = options;
    const ref = openDialog<R>(dialogOptions);

    const host = document.createElement('div');
    host.setAttribute('kp-modal-content', '');
    ref.body.append(host);

    const elementInjector = Injector.create({
      providers: [{ provide: KP_DIALOG_REF, useValue: ref }],
      parent: injector ?? this.#injector,
    });
    const componentRef = createComponent(component, {
      environmentInjector: this.#environment,
      elementInjector,
      hostElement: host,
    });
    for (const [name, value] of Object.entries(inputs ?? {})) componentRef.setInput(name, value);
    this.#appRef.attachView(componentRef.hostView);
    componentRef.changeDetectorRef.detectChanges();

    void ref.closed.finally(() => {
      this.#appRef.detachView(componentRef.hostView);
      componentRef.destroy();
    });
    return ref;
  }
}
