import { addIdReference, ensureId, formatText, getLocale, KpBehavior, observeProperty, onFormReset, onLocaleChange } from '@ketpsi/ui-core';
import { FieldBubble } from './field-bubble';
import { FieldAdornments } from './adornments';
import { showLocalDigits, showsLocalDigits } from './local-digits';
import { listFormControl } from '../list/list-form-control';
import { guardReadOnly } from '../internal/read-only';

type FieldControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * `<div kp-field>`: wraps a label, one native control and optional hint/error elements.
 * It links them for assistive technology and shows a localized validation message once the user has
 * interacted with the control (or tried to submit the form).
 * It sets `data-filled` while the control shows a value, so a theme can float the label out of the box (the
 * Material theme does; `label-position="above"` on the field keeps the label above instead).
 *
 * ```html
 * <div kp-field>
 *   <label>Cash name</label>
 *   <input name="cashName" required>
 *   <small kp-hint>Up to 50 characters</small>
 * </div>
 *
 * <fieldset kp-field>            <!-- a group of radios or checkboxes; the legend names it -->
 *   <legend>Kind</legend>
 *   <label><input type="radio" name="kind" value="cash" required> Cash</label>
 *   <label><input type="radio" name="kind" value="bank"> Bank</label>
 * </fieldset>
 *
 * <div kp-field>                 <!-- a kp-list: the label names it, required and errors work as for a select -->
 *   <label>Branches</label>
 *   <ul kp-list multiple name="branches" required>…</ul>
 * </div>
 *
 * <div kp-field>                 <!-- text or buttons inside the box: kp-prefix / kp-suffix -->
 *   <label>Amount</label>
 *   <input kp-number kp-suffix="ریال">
 *   <button kp-suffix type="button" aria-label="Search"><span kp-icon="search"></span></button>
 * </div>
 * ```
 */
export class KpField extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-field';
  static readonly hosts = ['div', 'p', 'label', 'fieldset'];

  #control: FieldControl | null = null;
  #error: HTMLElement | null = null;
  #touched = false;
  /** True when this behavior added the error element, so it only removes what it added. */
  #createdError = false;
  #adornments: FieldAdornments | undefined;
  #bubble: FieldBubble | undefined;

  /** The native control inside the field, if any (for a `kp-list`, the hidden select that stands in for it). */
  get control(): FieldControl | null {
    return this.#control;
  }

  override connected(): void {
    const found = this.#findControl();
    if (found) {
      this.#setUp(found);
      return;
    }
    // Another behavior on the field may make the control right after this one starts (`<fieldset kp-field kp-rating>`
    // makes its radios), or a framework may render it a moment later: set up once it is there.
    const observer = new MutationObserver(() => {
      const later = this.#findControl();
      if (!later || this.#control) return;
      observer.disconnect();
      this.#setUp(later);
    });
    observer.observe(this.host, { childList: true, subtree: true });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    queueMicrotask(() => {
      if (this.#control || this.signal.aborted) return;
      const later = this.#findControl();
      if (later) {
        observer.disconnect();
        this.#setUp(later);
      } else console.warn('KetPsi.UI: [kp-field] needs an <input>, <select>, <textarea> or [kp-list] inside it.', this.host);
    });
  }

  #findControl(): FieldControl | HTMLElement | null {
    return this.host.querySelector<FieldControl | HTMLElement>('input, select, textarea, [kp-list]');
  }

  #setUp(found: FieldControl | HTMLElement): void {
    // A list takes part through its stand-in select, made now if the list hasn't made it yet.
    const isControl = (element: Element): element is FieldControl =>
      element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;
    const control = isControl(found) ? found : listFormControl(found);
    const isList = control.hasAttribute('data-kp-list-control');
    this.#control = control;

    const label = this.host.querySelector(':scope > label');
    if (label instanceof HTMLLabelElement && !label.contains(control)) {
      label.htmlFor = ensureId(control, 'kp-control');
    }

    // A fieldset describes the whole group; otherwise the control itself is described.
    const described = this.host instanceof HTMLFieldSetElement ? this.host : control;
    const hint = this.host.querySelector(':scope > [kp-hint]');
    if (hint) addIdReference(described, 'aria-describedby', ensureId(hint, 'kp-hint'));
    this.#error = this.host.querySelector(':scope > [kp-error]');
    if (!this.#error) {
      this.#error = document.createElement('small');
      this.#error.setAttribute('kp-error', '');
      this.host.append(this.#error);
      this.#createdError = true;
    }
    this.#error.setAttribute('aria-live', 'polite');
    addIdReference(described, 'aria-describedby', ensureId(this.#error, 'kp-error'));

    // The hint and the error show as a bubble over the control, unless the field or an ancestor asks for lines.
    // error-display="hover" shows an error only on hover and focus, like the hint; by default it stays up while it is there.
    const display = (name: string) => this.host.closest(`[${name}]`)?.getAttribute(name);
    const bubbleHint = hint instanceof HTMLElement && display('hint-display') !== 'inline' ? hint : null;
    const bubbleError = display('error-display') === 'inline' ? null : this.#error;
    if (bubbleHint || bubbleError) {
      const errorOnHover = display('error-display') === 'hover';
      this.#bubble = new FieldBubble(this.host, control, { hint: bubbleHint, error: bubbleError, errorOnHover });
    }

    // Listen on the host so every control of a group is covered. `invalid` doesn't bubble, hence capture.
    const options = { signal: this.signal };
    this.host.addEventListener(
      'invalid',
      event => {
        // Show our localized message instead of the browser bubble.
        event.preventDefault();
        this.#touched = true;
        this.#update();
      },
      { ...options, capture: true },
    );
    this.host.addEventListener(
      'focusout',
      event => {
        // Moving between parts of one control (e.g. a lookup's button and its search box) isn't leaving the field.
        if (event.relatedTarget instanceof Node && this.host.contains(event.relatedTarget)) return;
        this.#touch();
      },
      options,
    );
    this.host.addEventListener('input', () => this.#update(), options);
    // A lookup selects its value once its items arrive.
    this.host.addEventListener('kp-lookup-load', () => this.#update(), options);
    this.host.addEventListener('change', () => this.#touch(), options);
    onFormReset(control, () => this.reset(), this.signal);
    onLocaleChange(() => this.#update(), this.signal);
    // A framework writing `control.value = …` fires no event; re-check silently (it doesn't mark the field touched).
    observeProperty(control, 'value', () => this.#update(), this.signal);
    if (!(this.host instanceof HTMLFieldSetElement) && !isList) this.#adornments = new FieldAdornments(this.host, control);
    // A plain text input shows its digits like the rest of the page (kp-number and kp-date do their own).
    if (!(this.host instanceof HTMLFieldSetElement) && showsLocalDigits(control)) showLocalDigits(control, this.signal);

    // A read-only field is shown and sent, but can't be reached or changed (`readonly` also works on selects and choices).
    guardReadOnly(this.host, this.signal);

    this.#update();
  }

  override disconnected(): void {
    this.#bubble?.destroy();
    this.#bubble = undefined;
    this.#adornments?.destroy();
    this.#adornments = undefined;
    this.#control?.removeAttribute('aria-invalid');
    this.host.removeAttribute('data-invalid');
    this.host.removeAttribute('data-filled');
    if (this.#createdError) {
      this.#error?.remove();
      this.#createdError = false;
    } else if (this.#error) {
      this.#error.textContent = '';
    }
  }

  /** Re-checks the control, e.g. after a framework set its value without firing an event. */
  validate(): boolean {
    this.#touched = true;
    return this.#update();
  }

  /**
   * Re-reads the control's state without marking it touched: after something else changed its validity (a rule that
   * reads another field). A field the user hasn't left keeps its message hidden.
   */
  refresh(): boolean {
    return this.#update();
  }

  /** Forgets that the user interacted with the control and hides the error. */
  reset(): void {
    this.#touched = false;
    this.#update();
  }

  #touch(): void {
    this.#touched = true;
    this.#update();
  }

  #update(): boolean {
    const control = this.#control;
    if (!control || !this.#error) return true;
    const valid = control.validity.valid;
    const showError = this.#touched && !valid;

    this.host.toggleAttribute('data-invalid', showError);
    this.host.toggleAttribute('data-filled', hasValue(control));
    if (showError) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
    this.#error.textContent = showError ? messageFor(control) : '';
    this.#bubble?.refresh();
    return valid;
  }
}

/** Whether the control shows a value; themes use it (as `data-filled`) to float the label out of the box. */
function hasValue(control: FieldControl): boolean {
  if (control instanceof HTMLSelectElement) {
    return [...control.selectedOptions].some(option => option.value !== '' || option.text.trim() !== '');
  }
  if (control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio')) {
    const group = control.form && control.name ? control.form.elements.namedItem(control.name) : null;
    return group instanceof RadioNodeList ? [...group].some(item => (item as HTMLInputElement).checked) : control.checked;
  }
  return control.value !== '';
}

function messageFor(control: FieldControl): string {
  const { text } = getLocale();
  const { validity } = control;
  // A component's own error is the more specific one (a refused tag in an empty required field), as in the browser.
  if (validity.customError) return control.validationMessage;
  if (validity.valueMissing) return text.required;
  if (validity.badInput) return text.badInput;
  if (validity.tooShort && 'minLength' in control) return formatText(text.tooShort, { min: control.minLength });
  if (validity.tooLong && 'maxLength' in control) return formatText(text.tooLong, { max: control.maxLength });
  if (validity.rangeUnderflow && control instanceof HTMLInputElement) return formatText(text.rangeUnderflow, { min: numberOrText(control.min) });
  if (validity.rangeOverflow && control instanceof HTMLInputElement) return formatText(text.rangeOverflow, { max: numberOrText(control.max) });
  if (validity.patternMismatch) return text.patternMismatch;
  if (validity.typeMismatch) return text.typeMismatch;
  return text.invalid;
}

function numberOrText(value: string): string | number {
  const number = Number(value);
  return value !== '' && Number.isFinite(number) ? number : value;
}
