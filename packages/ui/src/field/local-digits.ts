import { digitsFor, LOCAL_DIGITS_ATTRIBUTE, observeProperty, onFormReset, onLocaleChange, setPropertySilently, toLocalDigits } from '@ketpsi-net/ui-core';
import { submitLatinDigits } from '../internal/latin-form-data';

/** Input types whose text is shown as typed; others (email, URL, password, number) keep their digits. */
const TEXT_TYPES = ['text', 'search', 'tel'];

/** Whether `kp-field` shows the digits of this control: a plain text input or textarea, not a kp-number, kp-date, kp-mask, kp-otp or kp-time (which show their own). */
export function showsLocalDigits(control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): control is HTMLInputElement | HTMLTextAreaElement {
  if (control instanceof HTMLTextAreaElement) return true;
  if (!(control instanceof HTMLInputElement) || !TEXT_TYPES.includes(control.type)) return false;
  return !control.hasAttribute('kp-number') && !control.hasAttribute('kp-date') && !control.hasAttribute('kp-mask') && !control.hasAttribute('kp-otp') && !control.hasAttribute('kp-time') &&!control.hasAttribute('data-kp-enhanced') && !control.hasAttribute('data-kp-bare');
}

/**
 * Shows the digits of a plain text control in the digits of its place (`digitsFor`): typed, assigned by code, after a
 * form reset and when the locale changes. Its value for the form stays in Latin digits: the control is marked
 * `data-kp-local-digits` (read by `getFormValue` and the Angular adapter) and the submitted `FormData` gets the Latin
 * text. Stops when `signal` aborts.
 */
export function showLocalDigits(control: HTMLInputElement | HTMLTextAreaElement, signal: AbortSignal): void {
  control.setAttribute(LOCAL_DIGITS_ATTRIBUTE, '');
  signal.addEventListener('abort', () => control.removeAttribute(LOCAL_DIGITS_ATTRIBUTE), { once: true });

  const rewrite = () => {
    const shown = toLocalDigits(control.value, digitsFor(control));
    if (shown === control.value) return;
    // Each digit is one character in every numbering system, so the selection stays where it was.
    const { selectionStart, selectionEnd } = control;
    setPropertySilently(control, 'value', shown);
    if (document.activeElement === control && selectionStart !== null) control.setSelectionRange(selectionStart, selectionEnd ?? selectionStart);
  };
  // Capture: rewritten before other `input` listeners (a framework's) read the value.
  control.addEventListener('input', rewrite, { signal, capture: true });
  observeProperty(control, 'value', rewrite, signal);
  onLocaleChange(rewrite, signal);
  onFormReset(control, rewrite, signal);
  submitLatinDigits(control, signal);
  rewrite();
}
