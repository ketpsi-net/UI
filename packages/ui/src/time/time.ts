import {
  digitsFor,
  formatText,
  formatTime,
  getLocale,
  KpBehavior,
  type KpDigits,
  type KpFormValueProvider,
  type KpTimePrecision,
  observeProperty,
  onFormReset,
  onLocaleChange,
  parseTime,
  setCustomError,
  setPropertySilently,
  toLatinDigits,
  toLocalDigits,
} from '@ketpsi/ui-core';
import { submitLatinDigits } from '../internal/latin-form-data';

const DAY_SECONDS = 24 * 3600;

/**
 * `<input type="text" kp-time>`: a time of day without a date, typed 24-hour (`14:30`) and shown in the digits of
 * the page. The value is `HH:mm` (or `HH:mm:ss` with `seconds`) with Latin digits, like `<input type="time">`.
 *
 * - Typing: digits only; the colon is added after the hour (and the minute, with `seconds`). `930` or `9:30` become
 *   `09:30` when the field is left.
 * - ArrowUp / ArrowDown step the part under the caret (hour, minute or second), wrapping around midnight; on an empty
 *   field they start from the current time.
 * - `min` and `max` (`08:00`, `18:30`): a time outside them gets the field's error.
 * - `step` in seconds (`900` = every 15 minutes, as on `<input type="time">`): how far the arrows move the minute.
 * - `seconds`: `HH:mm:ss`.
 *
 * ```html
 * <div kp-field>
 *   <label for="opens">Opens at</label>
 *   <input type="text" kp-time id="opens" name="opens" min="07:00" max="12:00" step="900">
 * </div>
 * ```
 */
export class KpTime extends KpBehavior<HTMLInputElement> implements KpFormValueProvider {
  static readonly attribute = 'kp-time';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['min', 'max', 'step', 'seconds', 'digits'];

  /** Seconds since midnight, or `null` when empty or not a time. */
  #seconds: number | null = null;
  #connected = false;

  /** `'seconds'` with the `seconds` attribute, else `'minutes'`. */
  get precision(): KpTimePrecision {
    return this.host.hasAttribute('seconds') ? 'seconds' : 'minutes';
  }

  /** The digits of the input: the `digits` attribute here or above, else the locale's. */
  get digits(): KpDigits {
    return digitsFor(this.host);
  }

  /** Seconds since midnight, or `null` when empty or not valid. */
  get seconds(): number | null {
    return this.#seconds;
  }

  /** `HH:mm` (`HH:mm:ss` with `seconds`) with Latin digits, or `null` when empty or not valid. */
  get formValue(): string | null {
    return this.#seconds === null ? null : formatTime(this.#seconds, this.precision);
  }

  get value(): string | null {
    return this.formValue;
  }

  /**
   * Sets the time from text (`14:30`, `۱۴:۳۰`, `1430`), seconds since midnight, a `Date` (its local time), or
   * `null`. Fires no events.
   */
  setValue(value: string | number | Date | null): void {
    this.#seconds = read(value, this.precision);
    this.#write(this.#seconds === null ? (typeof value === 'string' ? toLatinDigits(value) : '') : this.#format());
    this.#validate();
  }

  override connected(): void {
    const host = this.host;
    const options = { signal: this.signal };
    if (!host.hasAttribute('inputmode')) host.setAttribute('inputmode', 'numeric');
    if (!host.hasAttribute('autocomplete')) host.setAttribute('autocomplete', 'off');
    host.addEventListener('input', event => this.#onInput(event as InputEvent), options);
    host.addEventListener('blur', () => this.#tidy(), options);
    host.addEventListener('keydown', event => this.#onKeyDown(event), options);
    observeProperty(host, 'value', assigned => this.setValue(assigned as string | null), this.signal);
    onLocaleChange(() => this.#refresh(), this.signal);
    // A reset puts back the value attribute without telling us.
    onFormReset(host, () => this.setValue(host.defaultValue), this.signal);
    // Shown in local digits, submitted in Latin ones, and in full even before the field is left (`930` → `09:30`).
    submitLatinDigits(host, this.signal, () => this.formValue ?? toLatinDigits(host.value));
    this.#connected = true;
    this.setValue(host.value);
  }

  override attributeChanged(): void {
    if (this.#connected) this.#refresh();
  }

  override disconnected(): void {
    setCustomError(this.host, 'kp-time', '');
  }

  #onInput(event: InputEvent): void {
    const host = this.host;
    let text = toLatinDigits(host.value);
    const atEnd = host.selectionStart === host.value.length;
    // Only digits and colons; the colon after the hour (and the minute, with seconds) while typing forward.
    const cleaned = text.replace(/[^\d:]/g, '');
    if (event.inputType === 'insertText' && atEnd) {
      // Two digits that can't be an hour (or minute) mean the first one was it: 9 then 3 is 09:3, not 93:.
      if (/^\d{2}$/.test(cleaned)) text = Number(cleaned) > 23 ? `0${cleaned[0]}:${cleaned[1]}` : `${cleaned}:`;
      else if (this.precision === 'seconds' && /^\d{2}:\d{2}$/.test(cleaned)) {
        text = Number(cleaned.slice(3)) > 59 ? `${cleaned.slice(0, 3)}0${cleaned[3]}:${cleaned[4]}` : `${cleaned}:`;
      } else text = cleaned;
    } else text = cleaned;
    if (toLocalDigits(text, this.digits) !== host.value) {
      const caret = host.selectionStart ?? text.length;
      this.#write(text);
      const position = atEnd ? text.length : Math.min(caret, text.length);
      host.setSelectionRange(position, position);
    }
    this.#seconds = read(text, this.precision);
    this.#validate();
  }

  /** On blur: a valid time is written in full (`930` → `09:30`). */
  #tidy(): void {
    if (this.#seconds !== null) this.#write(this.#format());
    this.#validate();
  }

  #refresh(): void {
    if (this.#seconds !== null) this.#seconds = read(this.#seconds, this.precision);
    this.#write(this.#seconds !== null ? this.#format() : toLatinDigits(this.host.value));
    this.#validate();
  }

  /** ArrowUp / ArrowDown: step the part under the caret, by `step` where it applies, wrapping around midnight. */
  #onKeyDown(event: KeyboardEvent): void {
    if ((event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || event.altKey || event.ctrlKey || event.metaKey) return;
    const host = this.host;
    if (host.readOnly || host.disabled) return;
    event.preventDefault();
    const direction = event.key === 'ArrowUp' ? 1 : -1;
    const caret = host.selectionStart ?? 0;
    const part = caret <= 2 ? 0 : caret <= 5 ? 1 : 2;
    const step = this.#step();
    let seconds: number;
    if (this.#seconds === null) {
      // Empty (or not a time): start from now, on the step.
      const now = new Date();
      const current = now.getHours() * 3600 + now.getMinutes() * 60 + (this.precision === 'seconds' ? now.getSeconds() : 0);
      seconds = Math.floor(current / step) * step;
    } else {
      const amount = part === 0 ? Math.max(3600, step) : part === 1 ? Math.max(60, step) : Math.max(1, step);
      seconds = (((this.#seconds + direction * amount) % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS;
    }
    this.#seconds = read(seconds, this.precision);
    this.#write(this.#format());
    // Keep the caret in the part that was stepped.
    const position = [2, 5, 8][part]!;
    host.setSelectionRange(position, position);
    this.#validate();
    host.dispatchEvent(new Event('input', { bubbles: true }));
    host.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /** `step` in seconds: 60 by default, at least 1 (seconds precision) or 60 (minutes). */
  #step(): number {
    const step = Number(this.host.getAttribute('step'));
    const least = this.precision === 'seconds' ? 1 : 60;
    return Number.isFinite(step) && step > 0 ? Math.max(least, Math.round(step)) : 60;
  }

  #limit(name: 'min' | 'max'): number | null {
    const text = this.host.getAttribute(name);
    return text ? parseTime(text) : null;
  }

  #validate(): void {
    const { text } = getLocale();
    const typed = this.host.value.trim() !== '';
    const min = this.#limit('min');
    const max = this.#limit('max');
    const value = this.#seconds;
    let message = '';
    if (typed && value === null) message = text.invalidTime;
    else if (value !== null && min !== null && value < min) message = formatText(text.rangeUnderflow, { min: this.#display(min) });
    else if (value !== null && max !== null && value > max) message = formatText(text.rangeOverflow, { max: this.#display(max) });
    setCustomError(this.host, 'kp-time', message);
  }

  #display(seconds: number): string {
    return toLocalDigits(formatTime(seconds, this.precision), this.digits);
  }

  #format(): string {
    return formatTime(this.#seconds!, this.precision);
  }

  #write(text: string): void {
    setPropertySilently(this.host, 'value', toLocalDigits(text, this.digits));
  }
}

/** A time from text, seconds or a `Date`; without `seconds` precision the seconds are dropped. */
function read(value: unknown, precision: KpTimePrecision): number | null {
  let seconds: number | null = null;
  if (value instanceof Date) seconds = Number.isNaN(value.getTime()) ? null : value.getHours() * 3600 + value.getMinutes() * 60 + value.getSeconds();
  else if (typeof value === 'number') seconds = Number.isFinite(value) && value >= 0 && value < DAY_SECONDS ? Math.floor(value) : null;
  else if (typeof value === 'string' && value.trim() !== '') seconds = parseTime(value);
  if (seconds === null) return null;
  return precision === 'seconds' ? seconds : seconds - (seconds % 60);
}
