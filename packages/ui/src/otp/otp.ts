import {
  digitsFor,
  getLocale,
  KpBehavior,
  observeProperty,
  onFormReset,
  onLocaleChange,
  setCustomError,
  setPropertySilently,
  toLatinDigits,
  toLocalDigits,
} from '@ketpsi-net/ui-core';

const ERROR_SOURCE = 'kp-otp';
const DEFAULT_LENGTH = 6;
const MAX_LENGTH = 32;

/** The characters a code accepts: `numeric` digits (the default), `alphanumeric` letters and digits, `letters` only. */
export type KpOtpKind = 'numeric' | 'alphanumeric' | 'letters';

/** Detail of `kp-otp-complete`. */
export interface KpOtpCompleteDetail {
  /** The whole code, in Latin digits. */
  value: string;
}

/**
 * `<input kp-otp length="6">`: a one-time (verification) code shown as one box per character. There is ONE real
 * `<input>`, kept visually hidden but focusable and the source of truth, so `name`, `FormData`, `required`, form
 * reset, `kp-field`'s label and Angular's built-in accessor work as for any text input; the boxes are a drawing of
 * its value (`aria-hidden`) placed right after it. The caret, selection, Backspace, arrows, Home/End and
 * the phone's SMS autofill are the browser's own; the box under the caret is highlighted.
 *
 * - `length` (default 6): how many characters. `kind="numeric|alphanumeric|letters"` (default `numeric`);
 *   `transform="upper|lower"` changes the case of typed letters.
 * - Characters that don't fit are dropped. Typing in the middle replaces the character under the caret. A pasted
 *   code (spaces, dashes and other separators are ignored) fills the boxes; a whole code replaces what was there.
 * - Sets `autocomplete="one-time-code"` and `inputmode` (`numeric` for digits, `text` otherwise) unless the input has them.
 * - The value is always in Latin digits (typed Persian or Arabic digits are converted); the boxes show the digits of
 *   the page (`digitsFor`).
 * - An unfinished code gets the locale's `maskIncomplete` error (shown by `kp-field`); an empty one is left to `required`.
 * - `kp-otp-complete` (`detail: { value }`, bubbles) fires on the input when the user fills the last box.
 *
 * ```html
 * <input type="text" name="code" kp-otp length="6">
 * <input type="text" name="serial" kp-otp length="8" kind="alphanumeric" transform="upper">
 * ```
 */
export class KpOtp extends KpBehavior<HTMLInputElement> {
  static readonly attribute = 'kp-otp';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['length', 'kind', 'transform'];

  #boxes: HTMLElement | undefined;
  /** Attributes this behavior added, taken back on disconnect. */
  readonly #added = new Set<string>();

  /** How many characters the code has. */
  get length(): number {
    const parsed = Number.parseInt(this.host.getAttribute('length') ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, MAX_LENGTH) : DEFAULT_LENGTH;
  }

  /** Which characters are accepted. */
  get kind(): KpOtpKind {
    const kind = this.host.getAttribute('kind');
    return kind === 'alphanumeric' || kind === 'letters' ? kind : 'numeric';
  }

  /** The code typed so far, in Latin digits. */
  get value(): string {
    return this.host.value;
  }

  /** Every box is filled. */
  get complete(): boolean {
    return this.host.value.length === this.length;
  }

  /** Sets the code from code (fitted like typed text); fires no event, like setting an input's value. */
  setValue(value: string | null): void {
    this.host.value = value ?? '';
  }

  override connected(): void {
    const host = this.host;
    const signal = this.signal;
    // The input stays the control; the boxes are its look. `data-kp-bare` keeps the field's and themes' input styles
    // off it, `data-kp-enhanced` makes the field point its error bubble at the boxes and leave its digits alone.
    host.setAttribute('data-kp-bare', '');
    host.setAttribute('data-kp-enhanced', '');
    this.#setDefault('autocomplete', 'one-time-code');
    this.#setInputMode();
    const boxes = document.createElement('span');
    boxes.setAttribute('kp-otp-boxes', '');
    boxes.setAttribute('aria-hidden', 'true');
    host.after(boxes);
    this.#boxes = boxes;

    // Capture: fitted before other `input` listeners (a framework's) read the value.
    host.addEventListener('input', () => this.#update(true), { signal, capture: true });
    host.addEventListener('beforeinput', event => this.#beforeInput(event), { signal });
    host.addEventListener('paste', event => this.#paste(event), { signal });
    for (const type of ['focus', 'blur', 'keyup', 'pointerup'] as const) host.addEventListener(type, () => this.#render(), { signal });
    document.addEventListener('selectionchange', () => document.activeElement === host && this.#render(), { signal });
    boxes.addEventListener('mousedown', event => this.#pressBox(event), { signal });
    observeProperty(host, 'value', () => this.#update(false), signal);
    onLocaleChange(() => this.#update(false), signal);
    onFormReset(host, () => this.#update(false), signal);
    const observer = new MutationObserver(() => this.#render());
    observer.observe(host, { attributes: true, attributeFilter: ['disabled', 'readonly'] });
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    this.#update(false);
  }

  override disconnected(): void {
    const host = this.host;
    this.#boxes?.remove();
    this.#boxes = undefined;
    host.removeAttribute('data-kp-bare');
    host.removeAttribute('data-kp-enhanced');
    for (const name of this.#added) host.removeAttribute(name);
    this.#added.clear();
    setCustomError(host, ERROR_SOURCE, '');
  }

  override attributeChanged(name: string): void {
    if (!this.#boxes) return;
    if (name === 'kind') this.#setInputMode();
    this.#update(false);
  }

  #setDefault(name: string, value: string): void {
    if (this.host.hasAttribute(name)) return;
    this.host.setAttribute(name, value);
    this.#added.add(name);
  }

  #setInputMode(): void {
    const host = this.host;
    const wanted = this.kind === 'numeric' ? 'numeric' : 'text';
    if (this.#added.has('inputmode')) host.setAttribute('inputmode', wanted);
    else this.#setDefault('inputmode', wanted);
  }

  /** The text as the code accepts it: Latin digits, the case asked for, only the allowed characters, no separators. */
  #clean(text: string): string {
    let result = toLatinDigits(text);
    const transform = this.host.getAttribute('transform');
    if (transform === 'upper') result = result.toUpperCase();
    else if (transform === 'lower') result = result.toLowerCase();
    switch (this.kind) {
      case 'numeric':
        return result.replace(/[^0-9]/g, '');
      case 'letters':
        return result.replace(/[^\p{L}]/gu, '');
      default:
        return result.replace(/[^\p{L}0-9]/gu, '');
    }
  }

  /** A character typed in the middle replaces the one under the caret instead of pushing the rest along. */
  #beforeInput(event: InputEvent): void {
    const host = this.host;
    if (event.inputType !== 'insertText' || host.readOnly || !event.data || this.#clean(event.data) === '') return;
    const start = host.selectionStart;
    if (start !== null && start === host.selectionEnd && start < host.value.length) host.setSelectionRange(start, start + 1);
  }

  #paste(event: ClipboardEvent): void {
    const host = this.host;
    const text = event.clipboardData?.getData('text');
    if (text === undefined || host.readOnly) return;
    event.preventDefault();
    const pasted = this.#clean(text);
    if (pasted === '') return;
    const length = this.length;
    const current = host.value;
    let value: string;
    let caret: number;
    if (pasted.length >= length) {
      value = pasted.slice(0, length);
      caret = value.length;
    } else {
      const start = host.selectionStart ?? current.length;
      const end = host.selectionEnd === start ? Math.min(start + pasted.length, current.length) : (host.selectionEnd ?? start);
      value = (current.slice(0, start) + pasted + current.slice(end)).slice(0, length);
      caret = Math.min(start + pasted.length, length);
    }
    setPropertySilently(host, 'value', value);
    host.setSelectionRange(caret, caret);
    host.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /** Clicking a box puts the caret in front of its character (or at the end of the code), without losing the focus. */
  #pressBox(event: MouseEvent): void {
    const host = this.host;
    event.preventDefault();
    if (host.disabled) return;
    const index = [...(this.#boxes?.children ?? [])].indexOf(event.target as Element);
    host.focus();
    if (index < 0) return;
    const caret = Math.min(index, host.value.length);
    host.setSelectionRange(caret, caret);
    this.#render();
  }

  #update(typing: boolean): void {
    const host = this.host;
    const length = this.length;
    const raw = host.value;
    const focused = document.activeElement === host && host.selectionStart !== null;
    const caretRaw = focused ? host.selectionStart! : raw.length;
    let value = this.#clean(raw);
    let caret = this.#clean(raw.slice(0, caretRaw)).length;
    const excess = value.length - length;
    if (excess > 0) {
      // Too long (autofill, a character inserted into a full code): what was typed replaces what follows the caret.
      value = (value.slice(0, caret) + value.slice(caret + excess)).slice(0, length);
      caret = Math.min(caret, value.length);
    }
    if (value !== raw) {
      setPropertySilently(host, 'value', value);
      if (focused) host.setSelectionRange(caret, caret);
    }
    setCustomError(host, ERROR_SOURCE, value !== '' && value.length < length ? getLocale().text.maskIncomplete : '');
    this.#render();
    if (typing && value.length === length) {
      host.dispatchEvent(new CustomEvent<KpOtpCompleteDetail>('kp-otp-complete', { bubbles: true, detail: { value } }));
    }
  }

  #render(): void {
    const host = this.host;
    const boxes = this.#boxes;
    if (!boxes) return;
    const length = this.length;
    while (boxes.children.length < length) boxes.append(document.createElement('span'));
    while (boxes.children.length > length) boxes.lastElementChild?.remove();
    const value = host.value;
    const digits = digitsFor(host);
    const focused = document.activeElement === host;
    const active = Math.min(host.selectionStart ?? value.length, length - 1);
    [...boxes.children].forEach((box, index) => {
      const char = value[index] ?? '';
      const shown = toLocalDigits(char, digits);
      if (box.textContent !== shown) box.textContent = shown;
      box.toggleAttribute('data-filled', char !== '');
      box.toggleAttribute('data-active', focused && index === active);
    });
    boxes.toggleAttribute('data-disabled', host.disabled);
    boxes.toggleAttribute('data-readonly', host.readOnly);
  }
}
