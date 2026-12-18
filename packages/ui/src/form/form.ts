import { getFormValue, KpBehavior, type KpFormValueProvider } from '@ketpsi-net/ui-core';
import { guardReadOnly } from '../internal/read-only';

const SKIPPED_INPUT_TYPES = new Set(['hidden', 'submit', 'reset', 'button', 'image']);

/**
 * `<form kp-form>`: keyboard-first data entry and validation.
 *
 * - **Enter** moves focus to the next field (Shift+Enter to the previous). Enter on the last field submits the
 *   form. Enter in a `<textarea>` or on a button keeps its native meaning.
 * - **Submit** is blocked while the form is invalid: every field shows its message and the first invalid one gets focus.
 * - `formValue` (and `getFormValue(form)`) returns the values with their types: numbers, lookup values, booleans.
 * - **Read-only** controls (`readonly`, also on a select, checkbox, radio or `kp-list`, even outside a `kp-field`) are
 *   sent but can't be reached or changed.
 *
 * Add `enter-submit="false"` to stop Enter on the last field from submitting.
 */
export class KpForm extends KpBehavior<HTMLFormElement> implements KpFormValueProvider {
  static readonly attribute = 'kp-form';
  static readonly hosts = ['form'];

  #hadNoValidate = false;

  get formValue(): Record<string, unknown> {
    return getFormValue(this.host);
  }

  override connected(): void {
    // The form shows its own messages (kp-field), so the browser's bubbles are turned off.
    this.#hadNoValidate = this.host.noValidate;
    this.host.noValidate = true;

    this.host.addEventListener('keydown', event => this.#onKeydown(event), { signal: this.signal });
    this.host.addEventListener(
      'submit',
      event => {
        if (this.validate()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      { signal: this.signal, capture: true },
    );
    guardReadOnly(this.host, this.signal);
  }

  override disconnected(): void {
    this.host.noValidate = this.#hadNoValidate;
  }

  /** Checks every control, shows their messages, and focuses the first invalid one. Returns whether the form is valid. */
  validate(): boolean {
    if (this.host.checkValidity()) return true;
    const firstInvalid = [...this.host.elements].find(
      (element): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
        'validity' in element && !(element as HTMLInputElement).validity.valid,
    );
    firstInvalid?.focus();
    return false;
  }

  /** The controls Enter moves between, in document order. */
  fields(): HTMLElement[] {
    const seenRadioGroups = new Set<string>();
    return [...this.host.elements].filter((element): element is HTMLElement => {
      if (!(element instanceof HTMLElement) || !isFocusable(element)) return false;
      if (element instanceof HTMLButtonElement) return element.hasAttribute('kp-lookup-trigger');
      if (element instanceof HTMLInputElement) {
        if (SKIPPED_INPUT_TYPES.has(element.type) || element.readOnly) return false;
        if (element.type === 'radio') {
          // One stop per radio group: the checked radio, or the first one.
          const group = element.name;
          if (seenRadioGroups.has(group)) return false;
          const checked = this.host.querySelector<HTMLInputElement>(`input[type="radio"][name="${group}"]:checked`);
          if (checked && checked !== element) return false;
          seenRadioGroups.add(group);
        }
        if (element.closest('[kp-lookup-popup]')) return false;
      }
      if (element instanceof HTMLTextAreaElement && element.readOnly) return false;
      return true;
    });
  }

  #onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
    const target = event.target;
    if (!(target instanceof HTMLElement) || target instanceof HTMLTextAreaElement) return;
    if (target instanceof HTMLButtonElement || (target instanceof HTMLInputElement && SKIPPED_INPUT_TYPES.has(target.type))) return;

    const fields = this.fields();
    const index = fields.indexOf(target);
    if (index === -1) return;
    event.preventDefault();

    const next = fields[index + (event.shiftKey ? -1 : 1)];
    if (next) {
      next.focus();
      if (next instanceof HTMLInputElement && typeof next.select === 'function' && next.type !== 'radio' && next.type !== 'checkbox') next.select();
    } else if (!event.shiftKey && this.host.getAttribute('enter-submit') !== 'false') {
      this.host.requestSubmit();
    }
  }
}

function isFocusable(element: HTMLElement): boolean {
  if ((element as HTMLInputElement).disabled) return false;
  if (element.tabIndex < 0) return false;
  if (element.closest('[hidden], [inert]')) return false;
  return typeof element.checkVisibility === 'function' ? element.checkVisibility() : true;
}
