import {
  digitsFor,
  formatText,
  getLocale,
  KpBehavior,
  type KpDigits,
  type KpFormValueProvider,
  observeProperty,
  onFormReset,
  onLocaleChange,
  setCustomError,
  setPropertySilently,
  toLatinDigits,
  toLocalDigits,
} from '@ketpsi-net/ui-core';
import { submitLatinDigits } from '../internal/latin-form-data';

/** How `kp-number` writes and reads numbers. Every part is optional; unset parts come from the attributes. */
export interface KpNumberOptions {
  /** Thousands grouping. `false` turns it off. */
  readonly grouping?: false | { readonly separator?: string; readonly size?: number };
  readonly decimal?: { readonly precision?: number; readonly separator?: string };
  /** Digits shown in the input; takes precedence over the `digits` attribute. `'locale'`: the active locale's. */
  readonly digits?: KpDigits | 'locale';
}

interface ResolvedFormat {
  /** Empty when grouping is off. */
  readonly groupSeparator: string;
  readonly groupSize: number;
  readonly precision: number;
  readonly decimalSeparator: string;
  /** Characters the user may type as the decimal separator. */
  readonly decimalInputs: ReadonlySet<string>;
}

const DEFAULT_GROUP_SEPARATOR = ',';
const DEFAULT_GROUP_SIZE = 3;
const DEFAULT_DECIMAL_SEPARATOR = '.';

/**
 * `<input kp-number>`: a text input that only accepts a number. Digits of any numbering system can be typed;
 * they are shown in the digits of the locale (see `digits`).
 *
 * Attributes (or the `options` property):
 * - `precision`: allowed fraction digits, default 0 (whole numbers). `decimal.precision`
 * - `decimal-separator`: the decimal mark shown, default the locale's (`number.decimalSeparator`) or `.`; a dot and
 *   the locale's `number.decimalInputs` are also accepted while typing unless one is the group separator.
 *   `decimal.separator`
 * - `group-separator`: turns on thousands grouping with this character (empty value: `,`). `grouping.separator`
 * - `group-size`: digits per group, default 3. `grouping.size`
 * - `digits`, on the input or an ancestor: the digits shown. Without it they follow the active locale's and change with
 *   it; a numbering system such as `latn`, `arabext` or `arab` fixes them (see `digitsFor`). `digits`
 * - `min`, `max`: range checks with localized messages. `negative`: allow a leading minus.
 *
 * `formValue` is the number, or `null` when empty.
 *
 * ```html
 * <input kp-number name="amount" precision="2" group-separator="," min="0">
 * <input kp-number name="rate" precision="3" group-separator="." decimal-separator=",">
 * <input kp-number name="code" digits="latn">
 * ```
 */
export class KpNumber extends KpBehavior<HTMLInputElement> implements KpFormValueProvider {
  static readonly attribute = 'kp-number';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['precision', 'decimal-separator', 'group-separator', 'group-size', 'min', 'max', 'negative', 'digits'];

  #connected = false;
  #options: KpNumberOptions = {};
  /** The number as of the last check, so a format change can rewrite it instead of re-reading old separators. */
  #lastNumber: number | null = null;

  /** Format options; they take precedence over the attributes. Setting them reformats the value. */
  get options(): KpNumberOptions {
    return this.#options;
  }

  set options(options: KpNumberOptions) {
    this.#options = options;
    if (this.#connected) this.setNumber(this.#lastNumber);
  }

  /** The digits the input shows now: `options.digits`, else the `digits` attribute here or above, else the locale's. */
  get digits(): KpDigits {
    const wanted = this.#options.digits;
    if (wanted === 'locale') return getLocale().digits;
    return wanted ?? digitsFor(this.host);
  }

  /** The current number, or `null` when the input is empty or only holds a sign. */
  get number(): number | null {
    return this.#parse(this.host.value);
  }

  get formValue(): number | null {
    return this.number;
  }

  /**
   * Sets the number, formatted for display. `null` empties the input. Like a value assigned by code, it notifies
   * the input's value observers (`kp-field` updates its filled and error state) but fires no event and doesn't
   * mark the field touched.
   */
  setNumber(value: number | null): void {
    const format = this.#resolve();
    const text = value === null || !Number.isFinite(value) ? '' : toPlainString(value, format.precision).replace('.', format.decimalSeparator);
    this.#write(this.#format(text));
    this.#validate();
    // Assign the finished text through the observed setter, after the range check, so observers see the final
    // state. Our own observer receives a string that is already formatted, so it changes nothing.
    this.host.value = this.host.value;
  }

  override connected(): void {
    const host = this.host;
    if (host.type !== 'text') {
      console.warn('KetPsi.UI: [kp-number] needs <input type="text"> (type="number" rejects Persian digits and separators).', host);
    }
    if (!host.hasAttribute('inputmode')) host.inputMode = this.#resolve().precision > 0 ? 'decimal' : 'numeric';
    host.autocomplete ||= 'off';

    const options = { signal: this.signal };
    host.addEventListener('input', () => this.#reformatKeepingCaret(), options);
    host.addEventListener('blur', () => this.#tidy(), options);
    onLocaleChange(() => {
      this.#write(host.value); // digits="locale": rewrite in the new locale's digits
      this.#validate();
    }, this.signal);
    // A reset puts back the value attribute unformatted.
    onFormReset(host, () => this.setNumber(this.#parse(host.value)), this.signal);
    // Shown in local digits, submitted in Latin ones (`1,250,000`), as before digits followed the locale.
    submitLatinDigits(host, this.signal);
    // A framework writing `input.value = 1250.5` fires no event: format what it wrote.
    observeProperty(
      host,
      'value',
      assigned => (typeof assigned === 'number' ? this.setNumber(assigned) : this.#reformatKeepingCaret()),
      this.signal,
    );

    this.#connected = true;
    this.#reformatKeepingCaret();
  }

  override attributeChanged(name: string): void {
    if (!this.#connected || name === KpNumber.attribute) return;
    if (name === 'min' || name === 'max') {
      this.#validate();
      return;
    }
    if (name === 'digits') {
      this.#write(this.host.value); // only the digits change; keep what is typed, even a trailing decimal mark
      return;
    }
    // A format attribute changed: rewrite the last number, because the text still has the old separators.
    this.setNumber(this.#lastNumber);
  }

  override disconnected(): void {
    setCustomError(this.host, 'kp-number', '');
  }

  #resolve(): ResolvedFormat {
    const host = this.host;
    const grouping = this.#options.grouping;
    const decimal = this.#options.decimal;

    let groupSeparator = '';
    if (grouping !== false && (grouping !== undefined || host.hasAttribute('group-separator'))) {
      groupSeparator = (grouping?.separator ?? host.getAttribute('group-separator')) || DEFAULT_GROUP_SEPARATOR;
    }
    const groupSize = positiveInteger(grouping ? grouping.size : host.getAttribute('group-size')) || DEFAULT_GROUP_SIZE;
    const precision = positiveInteger(decimal?.precision ?? host.getAttribute('precision')) ?? 0;

    const localeNumber = getLocale().number;
    let decimalSeparator = (decimal?.separator ?? host.getAttribute('decimal-separator')) || localeNumber?.decimalSeparator || DEFAULT_DECIMAL_SEPARATOR;
    if (decimalSeparator === groupSeparator) {
      console.warn('KetPsi.UI: [kp-number] the decimal and group separators must differ; using "," and "." .', host);
      decimalSeparator = groupSeparator === '.' ? ',' : '.';
    }
    // Whole numbers: a typed decimal mark is ignored rather than cutting off the digits after it.
    // A dot always counts as the decimal mark, and so do the ones the locale lists (`/` and `٫` in Persian).
    const aliases = ['.', ...(localeNumber?.decimalInputs ?? [])];
    const decimalInputs = new Set(precision > 0 ? [decimalSeparator, ...aliases].filter(char => char !== groupSeparator) : []);
    return { groupSeparator, groupSize, precision, decimalSeparator, decimalInputs };
  }

  /** Turns any typed text into the canonical form: digits, optional `-`, optional `.` (still unformatted). */
  #canonical(text: string, format: ResolvedFormat): string {
    let canonical = '';
    for (const char of toLatinDigits(text)) {
      if (char >= '0' && char <= '9') canonical += char;
      else if (char === '-') canonical += '-';
      else if (format.decimalInputs.has(char)) canonical += '.';
      // anything else, including the group separator, is dropped
    }
    return canonical;
  }

  /** Keeps only a valid number shape, then applies the separators. Latin digits; `#write` shows the chosen ones. */
  #format(text: string): string {
    const format = this.#resolve();
    let cleaned = this.#canonical(text, format);

    const negative = this.host.hasAttribute('negative') && cleaned.startsWith('-');
    cleaned = cleaned.replace(/-/g, '');

    const dot = cleaned.indexOf('.');
    let integer = dot === -1 ? cleaned : cleaned.slice(0, dot);
    let fraction = dot === -1 ? '' : cleaned.slice(dot + 1).replace(/\./g, '').slice(0, format.precision);
    integer = integer.replace(/^0+(?=\d)/, '');
    if (format.groupSeparator) integer = groupDigits(integer, format.groupSize, format.groupSeparator);

    const keepDot = format.precision > 0 && dot !== -1;
    if (keepDot && integer === '') integer = '0';
    fraction = keepDot ? `${format.decimalSeparator}${fraction}` : '';
    return `${negative ? '-' : ''}${integer}${fraction}`;
  }

  #parse(text: string): number | null {
    const canonical = this.#canonical(text, this.#resolve());
    if (canonical === '' || canonical === '-' || canonical === '.' || canonical === '-.') return null;
    const number = Number(canonical);
    return Number.isFinite(number) ? number : null;
  }

  /** Reformats the input and puts the caret back after the same number of significant characters. */
  #reformatKeepingCaret(): void {
    const host = this.host;
    const format = this.#resolve();
    const before = host.value;
    const caret = host.selectionStart ?? before.length;
    const significantBeforeCaret = this.#canonical(before.slice(0, caret), format).length;
    const formatted = this.#format(before);
    // Each digit is one character in every numbering system, so caret positions in the Latin text hold.
    const after = toLocalDigits(formatted, this.digits);

    if (after !== before) {
      this.#write(after);
      if (document.activeElement === host) {
        const position = positionAfterSignificant(formatted, significantBeforeCaret, format);
        host.setSelectionRange(position, position);
      }
    }
    this.#validate();
  }

  /** On blur: drop a trailing decimal separator or a lone sign. */
  #tidy(): void {
    const { decimalSeparator } = this.#resolve();
    let tidy = this.host.value;
    if (tidy.endsWith(decimalSeparator)) tidy = tidy.slice(0, -decimalSeparator.length);
    if (tidy === '-') tidy = '';
    if (tidy !== this.host.value) this.#write(tidy);
    this.#validate();
  }

  /** Writes the text with the chosen digits. */
  #write(text: string): void {
    setPropertySilently(this.host, 'value', toLocalDigits(text, this.digits));
  }

  /** Range errors are custom validity, because a text input has no native min/max checks. */
  #validate(): void {
    const number = this.number;
    this.#lastNumber = number;
    const { text } = getLocale();
    const min = plainNumber(this.host.getAttribute('min'));
    const max = plainNumber(this.host.getAttribute('max'));
    let message = '';
    if (number !== null && min !== null && number < min) message = formatText(text.rangeUnderflow, { min });
    else if (number !== null && max !== null && number > max) message = formatText(text.rangeOverflow, { max });
    setCustomError(this.host, 'kp-number', message);
  }
}

function groupDigits(integer: string, size: number, separator: string): string {
  let result = '';
  for (let index = 0; index < integer.length; index += 1) {
    const fromEnd = integer.length - index;
    if (index > 0 && fromEnd % size === 0) result += separator;
    result += integer[index];
  }
  return result;
}

/** Position in `text` right after `significant` digits, signs and decimal separators. */
function positionAfterSignificant(text: string, significant: number, format: ResolvedFormat): number {
  if (significant === 0) return 0;
  let seen = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if ((char >= '0' && char <= '9') || char === '-' || char === format.decimalSeparator) seen += 1;
    if (seen === significant) return index + 1;
  }
  return text.length;
}

function positiveInteger(value: string | number | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : undefined;
}

function plainNumber(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** `1e21`-safe string with at most `precision` fraction digits. */
function toPlainString(value: number, precision: number): string {
  const fixed = value.toFixed(Math.min(precision, 20));
  return precision > 0 ? fixed.replace(/\.?0+$/, '') : fixed;
}
