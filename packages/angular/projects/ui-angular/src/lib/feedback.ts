import { Injectable } from '@angular/core';
import { confirmPopup, messageBox, toast } from '@ketpsi-net/ui';

/**
 * Injectable `toast` from `@ketpsi-net/ui`, so components depend on something they can replace in tests.
 *
 * ```ts
 * readonly #toast = inject(KpToast);
 * save() { … this.#toast.success('Saved'); }
 * ```
 */
@Injectable({ providedIn: 'root' })
export class KpToast {
  readonly show = toast.show;
  readonly info = toast.info;
  readonly success = toast.success;
  readonly warning = toast.warning;
  readonly danger = toast.danger;
  readonly dismissAll = toast.dismissAll;
  readonly configure = toast.configure;
}

/**
 * Injectable `messageBox` from `@ketpsi-net/ui`: `alert`, `confirm` (boolean), `ask` (yes/no/cancel) and `show`.
 *
 * ```ts
 * if (await inject(KpMessageBox).confirm('Delete this cash box?', { type: 'danger' })) …
 * ```
 */
@Injectable({ providedIn: 'root' })
export class KpMessageBox {
  readonly show = messageBox.show;
  readonly alert = messageBox.alert;
  readonly confirm = messageBox.confirm;
  readonly ask = messageBox.ask;
  /** Yes/No in a small panel next to a button instead of a modal: `confirmPopup` from `@ketpsi-net/ui`. */
  readonly confirmPopup = confirmPopup;
}
