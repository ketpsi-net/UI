import {
  dateFromDay,
  dateTimeFromIso,
  dayFromDate,
  digitsFor,
  formatDay,
  formatDayForDisplay,
  formatText,
  formatTime,
  getCalendar,
  getLocale,
  isCalendarId,
  isoFromDateTime,
  isoFromDay,
  KpBehavior,
  type KpDigits,
  type KpCalendar,
  type KpDateTime,
  type KpFormValueProvider,
  type KpTimePrecision,
  observeProperty,
  onFormReset,
  onLocaleChange,
  parseDay,
  parseTime,
  setCustomError,
  setPropertySilently,
  toLatinDigits,
  toLocalDigits,
} from '@ketpsi-net/ui-core';
import { submitLatinDigits } from '../internal/latin-form-data';
import { DatePicker } from './date-picker';

const DAY_SECONDS = 86400;

/** What `kp-date-range` tells each of its dates: which end it is and the other end's value. */
export interface KpDateRangeLink {
  readonly role: 'start' | 'end';
  /** The other end, or `null` while it is empty. */
  readonly other: KpDateTime | null;
}

/**
 * `<input type="text" kp-date>`: a date typed and shown in the locale's calendar (Jalali for Persian, Gregorian for
 * English), with a calendar popup. The value is always a Gregorian ISO date, so servers and forms never see Jalali.
 *
 * - Typing: `1403/05/12`, `1403-5-12`, `۱۴۰۳/۰۵/۱۲` or `14030512`; slashes are added while typing. On leaving the
 *   field the text is written in full (`1403/05/12`).
 * - `formValue` / `value`: `YYYY-MM-DD` or `null`. `date`: a local-midnight `Date` or `null`.
 * - Assigning `input.value = '2024-08-02'` (or a `Date`) from code shows it in the calendar.
 * - `min`, `max`: ISO dates. Out-of-range days can't be picked, and typed ones get a localized message.
 * - `calendar`: `persian` or `gregory` to override the locale's calendar.
 * - Alt+ArrowDown in the input opens the calendar.
 * - `time` (or `time="seconds"`): a date and time, typed `1403/05/12 14:30` (24-hour). The value is then a local ISO
 *   date-time, `2024-08-02T14:30`, like `<input type="datetime-local">`; `min` and `max` may carry a time too, and the
 *   calendar popup gets hour and minute fields.
 * - `digits`, on the input or an ancestor: the digits of the input, the calendar and the time fields. Without it they
 *   follow the active locale (`۱۴۰۳/۰۵/۱۲` in Persian) and change with it; `latn`, `arabext` (Persian) or `arab`
 *   (Arabic) fix them, e.g. `digits="latn"` on a Gregorian date. Any digits can be typed.
 *
 * ```html
 * <input type="text" kp-date name="issueDate" min="2024-03-20" required>
 * <input type="text" kp-date time name="departure">
 * <input type="text" kp-date calendar="gregory" digits="latn" name="valueDate">
 * ```
 */
export class KpDate extends KpBehavior<HTMLInputElement> implements KpFormValueProvider {
  static readonly attribute = 'kp-date';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['min', 'max', 'calendar', 'time', 'disabled', 'readonly', 'digits'];

  #day: number | null = null;
  /** The time of day in seconds since midnight; 0 without `time`. */
  #seconds = 0;
  /** The typed time could not be read (the date part may still be valid). */
  #badTime = false;
  #picker: DatePicker | undefined;
  #link: KpDateRangeLink | null = null;

  /** The calendar the date is typed and shown in. */
  get calendar(): KpCalendar {
    const id = this.host.getAttribute('calendar');
    return getCalendar(isCalendarId(id) ? id : getLocale().calendar);
  }

  /** The digits of the input, the calendar and the time fields: the `digits` attribute here or above, else the locale's. */
  get digits(): KpDigits {
    return digitsFor(this.host);
  }

  /** With `time`: `'minutes'` or `'seconds'`; without, `null` (a date only). */
  get time(): KpTimePrecision | null {
    const value = this.host.getAttribute('time');
    if (value === null) return null;
    return value === 'seconds' ? 'seconds' : 'minutes';
  }

  /** The day number of the value (see `@ketpsi-net/ui-core` dates), or `null`. */
  get day(): number | null {
    return this.#day;
  }

  /** The time of day in seconds since midnight (0 without `time` or when empty). */
  get seconds(): number {
    return this.#seconds;
  }

  /** `YYYY-MM-DD` (with `time`, `YYYY-MM-DDTHH:mm` or `…:ss`), or `null` when empty or not valid. */
  get value(): string | null {
    if (this.#day === null) return null;
    const time = this.time;
    return time ? isoFromDateTime({ day: this.#day, seconds: this.#seconds }, time) : isoFromDay(this.#day);
  }

  get formValue(): string | null {
    return this.value;
  }

  /** The value as a local `Date` (midnight without `time`), or `null`. */
  get date(): Date | null {
    if (this.#day === null) return null;
    const date = dateFromDay(this.#day);
    date.setHours(0, 0, this.#seconds);
    return date;
  }

  get minDay(): number | null {
    return this.#limit('min')?.day ?? null;
  }

  get maxDay(): number | null {
    return this.#limit('max')?.day ?? null;
  }

  /**
   * Sets the value from an ISO date or date-time, a `Date`, text in the shown calendar, or `null`. Without `time`
   * the time part is dropped. Fires no events.
   */
  setValue(value: string | Date | null | undefined): void {
    const parsed = this.#read(value);
    this.#day = parsed?.day ?? null;
    this.#seconds = this.time ? (parsed?.seconds ?? 0) : 0;
    this.#badTime = false;
    this.#write(this.#day === null ? (typeof value === 'string' ? value : '') : this.#format());
    this.#validate();
    this.#picker?.relabel();
  }

  /** Whether the calendar popup is open. */
  get isOpen(): boolean {
    return this.#picker?.isOpen ?? false;
  }

  /** The range this date is one end of (set by `kp-date-range`), or `null`. */
  get rangeLink(): KpDateRangeLink | null {
    return this.#link;
  }

  /**
   * Makes this date one end of a range (`kp-date-range` calls it): the start may not be after the other end and the
   * end not before it, as if `max` or `min` said so (the tighter limit wins, with its message), and the popup shows
   * the range. `null` unlinks. Fires no events.
   */
  linkRange(link: KpDateRangeLink | null): void {
    this.#link = link;
    if (!this.#picker) return;
    this.#validate();
    this.#picker.relabel();
  }

  /** Opens the calendar popup. */
  open(): void {
    this.#picker?.open();
  }

  close(): void {
    this.#picker?.close();
  }

  override connected(): void {
    const host = this.host;
    if (host.type !== 'text') console.warn('KetPsi.UI: [kp-date] needs <input type="text"> (type="date" has no Jalali calendar).', host);
    host.autocomplete ||= 'off';

    const options = { signal: this.signal };
    // Capture: parse before other `input` listeners on the input (a framework binding) read `value`.
    host.addEventListener('input', event => this.#onInput(event as InputEvent), { ...options, capture: true });
    host.addEventListener('blur', () => this.#tidy(), options);
    host.addEventListener(
      'keydown',
      event => {
        if (event.altKey && event.key === 'ArrowDown') {
          event.preventDefault();
          this.open();
        }
      },
      options,
    );
    observeProperty(host, 'value', assigned => this.setValue(assigned as string | Date | null), this.signal);
    onLocaleChange(() => this.#refresh(), this.signal);
    // A reset puts back the value attribute (ISO text) without telling us: read and show it in the calendar.
    onFormReset(host, () => this.setValue(host.defaultValue), this.signal);
    // Shown in local digits, submitted in Latin ones (`1403/05/12`).
    submitLatinDigits(host, this.signal);

    const owner = this;
    this.#picker = new DatePicker({
      host,
      get calendar() {
        return owner.calendar;
      },
      get day() {
        return owner.#day;
      },
      get minDay() {
        return owner.minDay;
      },
      get maxDay() {
        return owner.maxDay;
      },
      get time() {
        return owner.time;
      },
      get digits() {
        return owner.digits;
      },
      get calendarDigits() {
        return owner.digits;
      },
      get seconds() {
        return owner.#seconds;
      },
      get rangeStart() {
        const link = owner.#link;
        if (!link) return null;
        return link.role === 'start' ? owner.#day : (link.other?.day ?? null);
      },
      get rangeEnd() {
        const link = owner.#link;
        if (!link) return null;
        return link.role === 'end' ? owner.#day : (link.other?.day ?? null);
      },
      choose: day => this.#choose(day),
      chooseTime: seconds => this.#chooseTime(seconds),
      chooseNow: () => this.#chooseNow(),
    });

    if (host.value) this.setValue(host.value);
    else this.#validate();
  }

  override attributeChanged(name: string): void {
    if (!this.#picker) return;
    if (name === 'calendar') this.#refresh();
    else if (name === 'digits') {
      this.#write(this.host.value); // only the digits change; keep what is typed
      this.#picker.relabel();
    }
    else if (name === 'time') {
      if (!this.time) this.#seconds = 0;
      this.#picker.rebuild();
      this.#refresh();
    } else {
      this.#validate();
      this.#picker.relabel();
    }
  }

  override disconnected(): void {
    this.#picker?.destroy();
    this.#picker = undefined;
    setCustomError(this.host, 'kp-date', '');
  }

  /** A day picked in the popup. With `time` the popup stays open for the time, which is kept. */
  #choose(day: number): void {
    this.#day = day;
    this.#badTime = false;
    this.#commit();
    if (!this.time) this.#picker?.close();
  }

  /** A time set in the popup's time fields; with no day chosen yet, it applies to today. */
  #chooseTime(seconds: number): void {
    this.#day ??= dayFromDate(new Date());
    this.#seconds = seconds;
    this.#badTime = false;
    this.#commit();
  }

  /** The popup's Now button: today and the current time (to the minute, or the second with `time="seconds"`). */
  #chooseNow(): void {
    const now = new Date();
    this.#day = dayFromDate(now);
    this.#seconds = now.getHours() * 3600 + now.getMinutes() * 60 + (this.time === 'seconds' ? now.getSeconds() : 0);
    this.#badTime = false;
    this.#commit();
    this.#picker?.close();
  }

  /** Writes a value chosen in the popup and tells listeners, as typing would. */
  #commit(): void {
    this.#write(this.#format());
    this.#validate();
    this.#picker?.relabel();
    this.host.dispatchEvent(new Event('input', { bubbles: true }));
    this.host.dispatchEvent(new Event('change', { bubbles: true }));
  }

  #onInput(event: InputEvent): void {
    const host = this.host;
    let text = toLatinDigits(host.value);
    const atEnd = host.selectionStart === host.value.length;
    // Add the slash after the year and the month while typing forward; with `time` also the space after the day and
    // the colon after the hour (and after the minute, with seconds).
    if (event.inputType === 'insertText' && atEnd) {
      const time = this.time;
      if (/^\d{4}$/.test(text) || /^\d{4}\/\d{2}$/.test(text)) text += '/';
      else if (time && /^\d{4}\/\d{2}\/\d{2}$/.test(text)) text += ' ';
      else if (time && /^\d{4}\/\d{2}\/\d{2} \d{2}$/.test(text)) text += ':';
      else if (time === 'seconds' && /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}$/.test(text)) text += ':';
    }
    // Each digit is one character in every numbering system, so the caret positions hold.
    if (toLocalDigits(text, this.digits) !== host.value) {
      const caret = host.selectionStart ?? text.length;
      this.#write(text);
      const position = atEnd ? text.length : caret;
      host.setSelectionRange(position, position);
    }
    const typed = this.#parse(text);
    this.#day = typed.day;
    this.#seconds = typed.seconds;
    this.#badTime = typed.badTime;
    this.#validate();
  }

  /** On blur: write a valid value in full. */
  #tidy(): void {
    if (this.#day !== null && !this.#badTime) this.#write(this.#format());
    this.#validate();
  }

  /** The locale, calendar or time precision changed: show the same value in the (new) form. */
  #refresh(): void {
    this.#write(this.#day !== null && !this.#badTime ? this.#format() : this.host.value);
    this.#validate();
    this.#picker?.relabel();
  }

  /** Writes the text with the chosen digits. */
  #write(text: string): void {
    setPropertySilently(this.host, 'value', toLocalDigits(text, this.digits));
  }

  /** A value as typed text: `1403/05/12`, with `time` `1403/05/12 14:30`. */
  #format(day = this.#day!, seconds = this.#seconds): string {
    const time = this.time;
    const date = formatDay(day, this.calendar);
    return time ? `${date} ${formatTime(seconds, time)}` : date;
  }

  /** Reads typed text: a date in the shown calendar, and with `time` an optional time after a space (midnight when left out). */
  #parse(text: string): { day: number | null; seconds: number; badTime: boolean } {
    if (!this.time) return { day: parseDay(text, this.calendar), seconds: 0, badTime: false };
    const [datePart = '', ...rest] = toLatinDigits(text).trim().split(/\s+|T/);
    const day = parseDay(datePart, this.calendar);
    if (rest.length === 0 || rest.join('') === '') return { day, seconds: 0, badTime: false };
    const seconds = parseTime(rest.join(''));
    return seconds === null ? { day, seconds: 0, badTime: true } : { day, seconds, badTime: false };
  }

  /** A value set from code: an ISO date or date-time, a `Date`, or typed text. */
  #read(value: unknown): KpDateTime | null {
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) return null;
      return { day: dayFromDate(value), seconds: value.getHours() * 3600 + value.getMinutes() * 60 + value.getSeconds() };
    }
    if (typeof value !== 'string' || value.trim() === '') return null;
    const iso = dateTimeFromIso(value);
    if (iso) return iso;
    const typed = this.#parse(value);
    return typed.day === null || typed.badTime ? null : { day: typed.day, seconds: typed.seconds };
  }

  /**
   * `min` or `max`: an ISO date or date-time (a date alone is the start of its day for `min` and the end for `max`),
   * or the other end of a range when that is tighter.
   */
  #limit(name: 'min' | 'max'): KpDateTime | null {
    const own = this.#ownLimit(name);
    const link = this.#link;
    const linked = link?.other && (link.role === 'end') === (name === 'min') ? this.#asLimit(link.other, name) : null;
    if (!own || !linked) return own ?? linked;
    const stamp = (value: KpDateTime) => value.day * DAY_SECONDS + value.seconds;
    return (name === 'min') === stamp(linked) > stamp(own) ? linked : own;
  }

  #ownLimit(name: 'min' | 'max'): KpDateTime | null {
    const text = this.host.getAttribute(name);
    const limit = dateTimeFromIso(text);
    if (!limit) return null;
    const dateOnly = !/[T ]/.test(text!.trim());
    return name === 'max' && dateOnly ? { day: limit.day, seconds: DAY_SECONDS - 1 } : limit;
  }

  /** The other end of a range as a limit: without `time` only its day counts, so the whole day stays allowed. */
  #asLimit(other: KpDateTime, name: 'min' | 'max'): KpDateTime {
    if (this.time) return other;
    return { day: other.day, seconds: name === 'max' ? DAY_SECONDS - 1 : 0 };
  }

  #validate(): void {
    const { text } = getLocale();
    const typed = this.host.value.trim() !== '';
    const min = this.#limit('min');
    const max = this.#limit('max');
    const stamp = (value: KpDateTime) => value.day * DAY_SECONDS + (this.time ? value.seconds : 0);
    const current = this.#day === null ? null : stamp({ day: this.#day, seconds: this.#seconds });
    let message = '';
    if (typed && this.#day === null) message = text.invalidDate;
    else if (this.#badTime) message = text.invalidTime;
    else if (current !== null && min && current < stamp(min)) message = formatText(text.rangeUnderflow, { min: this.#display(min) });
    else if (current !== null && max && current > stamp(max)) message = formatText(text.rangeOverflow, { max: this.#display(max) });
    setCustomError(this.host, 'kp-date', message);
  }

  /** A limit for a message, in the shown calendar and the locale's digits; with `time`, with its time. */
  #display(value: KpDateTime): string {
    const locale = getLocale();
    if (!this.time) return formatDayForDisplay(value.day, locale, this.calendar);
    return toLocalDigits(this.#format(value.day, value.seconds), locale.digits);
  }
}
