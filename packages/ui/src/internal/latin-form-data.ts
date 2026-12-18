import { toLatinDigits } from '@ketpsi-net/ui-core';

/**
 * A control that shows local digits (Persian in a Persian page) still submits Latin digits: when its form builds the
 * `FormData` of a native submit (or `new FormData(form)`), its entry is replaced by its text in Latin digits. The form
 * is looked up at that moment, so a control moved to another form is still covered. `text`, when given, supplies the
 * entry instead (a control that writes its value in full, such as `09:30` for a typed `930`). Stops when `signal` aborts.
 */
export function submitLatinDigits(control: HTMLInputElement | HTMLTextAreaElement, signal: AbortSignal, text?: () => string): void {
  document.addEventListener(
    'formdata',
    event => {
      if (event.target !== control.form || !control.name || control.disabled) return;
      event.formData.set(control.name, text ? text() : toLatinDigits(control.value));
    },
    { signal, capture: true },
  );
}
