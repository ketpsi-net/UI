import {
  applyMask,
  digitsFor,
  getLocale,
  getMask,
  KpBehavior,
  observeProperty,
  onFormReset,
  onLocaleChange,
  onMaskRegistered,
  parseMaskPattern,
  setCustomError,
  setPropertySilently,
  toLocalDigits,
  typedCount,
  type KpFormValueProvider,
  type KpMaskDefinition,
  type KpMaskSlot,
} from '@ketpsi-net/ui-core';

const ERROR_SOURCE = 'kp-mask';

/**
 * `<input kp-mask>`: makes a text input follow a pattern. The library ships no masks: the value is either the name of
 * a mask registered with `KetPsiUI.mask(name, definition)` (which can also check the whole value), or a pattern
 * written in place.
 *
 * - Pattern: `9` a digit, `a` a letter, `*` a letter or digit; any other character is a literal typed for you.
 * - As you type, characters that don't fit are dropped, literals are added and the caret stays after what you typed;
 *   text set by code or a form reset is fitted the same way. Digits show in the digits of the page.
 * - The form value (`formValue`, the submitted `FormData`, Angular) is the typed characters with Latin digits, without
 *   the literals unless the mask has `keepLiterals`.
 * - An unfinished value gets the locale's `maskIncomplete` error and a finished one the mask's `validate` result;
 *   `kp-field` shows them. An empty input is left to `required`.
 * - `transform="upper|lower"` changes the case of typed letters (for a pattern written in place). A pattern of digits
 *   only sets `inputmode="numeric"` unless the input has one.
 *
 * ```html
 * <input type="text" name="code" kp-mask="aaa-9999" transform="upper">
 * <input type="text" name="card" kp-mask="card">   <!-- KetPsiUI.mask('card', { pattern: '9999 9999 9999 9999' }) -->
 * ```
 */
export class KpMask extends KpBehavior<HTMLInputElement> implements KpFormValueProvider {
  static readonly attribute = 'kp-mask';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['transform'];

  #definition: KpMaskDefinition = { pattern: '' };
  #slots: KpMaskSlot[] = [];
  #setInputMode = false;

  /** The mask in use: the registered one, or the pattern written in `kp-mask`. */
  get definition(): KpMaskDefinition {
    return this.#definition;
  }

  /** The typed characters with Latin digits (with the literals when the mask has `keepLiterals`). */
  get formValue(): string {
    const result = this.#fit(this.host.value);
    return this.#definition.keepLiterals ? result.text : result.raw;
  }

  /** Every place of the pattern is filled. */
  get complete(): boolean {
    return this.#fit(this.host.value).complete;
  }

  override connected(): void {
    const host = this.host;
    const signal = this.signal;
    this.#resolve();
    // Capture: fitted before other `input` listeners (a framework's) read the value.
    host.addEventListener('input', () => this.#update(true), { signal, capture: true });
    observeProperty(host, 'value', () => this.#update(false), signal);
    onLocaleChange(() => this.#update(false), signal);
    onFormReset(host, () => this.#update(false), signal);
    onMaskRegistered(name => {
      if (name === host.getAttribute(KpMask.attribute)) {
        this.#resolve();
        this.#update(false);
      }
    }, signal);
    document.addEventListener(
      'formdata',
      event => {
        if (event.target === host.form && host.name && !host.disabled) event.formData.set(host.name, this.formValue);
      },
      { signal, capture: true },
    );
    this.#update(false);
  }

  override disconnected(): void {
    setCustomError(this.host, ERROR_SOURCE, '');
    if (this.#setInputMode) this.host.removeAttribute('inputmode');
    this.#setInputMode = false;
  }

  override attributeChanged(): void {
    if (!this.host.isConnected) return;
    this.#resolve();
    this.#update(false);
  }

  /** Sets the value from code: typed characters (or text with literals), fitted to the mask. */
  setValue(value: string | null): void {
    this.host.value = value ?? '';
  }

  #resolve(): void {
    const host = this.host;
    const name = host.getAttribute(KpMask.attribute) ?? '';
    const transform = host.getAttribute('transform');
    const inPlace = transform === 'upper' || transform === 'lower' ? transform : undefined;
    const registered = getMask(name);
    this.#definition = registered ? { ...registered, transform: registered.transform ?? inPlace } : { pattern: name, transform: inPlace };
    this.#slots = parseMaskPattern(this.#definition.pattern);
    const digitsOnly = this.#slots.length > 0 && this.#slots.every(slot => 'literal' in slot || slot.accepts === 'digit');
    if (digitsOnly && !host.hasAttribute('inputmode')) {
      host.setAttribute('inputmode', 'numeric');
      this.#setInputMode = true;
    } else if (!digitsOnly && this.#setInputMode) {
      host.removeAttribute('inputmode');
      this.#setInputMode = false;
    }
  }

  #fit(text: string, typedBeforeCaret?: number) {
    return applyMask(text, this.#slots, this.#definition.transform, typedBeforeCaret);
  }

  #update(typing: boolean): void {
    const host = this.host;
    const focused = typing && document.activeElement === host && host.selectionStart !== null;
    const before = focused ? typedCount(host.value, host.selectionStart!, this.#slots, this.#definition.transform) : undefined;
    const result = this.#fit(host.value, before);
    const shown = toLocalDigits(result.text, digitsFor(host));
    if (shown !== host.value) {
      setPropertySilently(host, 'value', shown);
      if (focused) host.setSelectionRange(result.caret, result.caret);
    }
    setCustomError(host, ERROR_SOURCE, this.#error(result.raw, result.complete, result.text));
  }

  #error(raw: string, complete: boolean, text: string): string {
    if (raw === '') return '';
    const locale = getLocale().text;
    if (!complete) return locale.maskIncomplete;
    const verdict = this.#definition.validate?.(this.#definition.keepLiterals ? text : raw);
    if (verdict === false) return locale.invalid;
    return typeof verdict === 'string' ? verdict : '';
  }
}
