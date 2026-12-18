/** A form-associated control: anything with a `form` property. */
type FormControl = { readonly form: HTMLFormElement | null };

/**
 * Calls `callback` after the control's form has been reset, once the browser has put the default values back.
 *
 * The `reset` event fires before the values change, and after a click the browser runs microtasks between the event's
 * listeners and the reset itself, so a microtask would still see the old values; a task runs after it. The control's
 * form is looked up when the reset happens, so a control that is moved into a form later is covered too.
 */
export function onFormReset(control: FormControl, callback: () => void, signal: AbortSignal): void {
  document.addEventListener(
    'reset',
    event => {
      if (event.target === control.form) setTimeout(() => !signal.aborted && callback());
    },
    { capture: true, signal },
  );
}
