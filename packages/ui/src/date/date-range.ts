import {
  getBehavior,
  getLocale,
  isoFromDay,
  KpBehavior,
  type KpCalendar,
  type KpDateTime,
  observeProperty,
  onFormReset,
  onLocaleChange,
  today,
  weekday,
} from '@ketpsi-net/ui-core';
import { KpDate } from './date';

/** The quick picks `kp-date-range` can show, in the order they are shown. */
export const DATE_RANGE_PRESETS = ['today', 'week', 'month', 'last-month', 'year'] as const;
export type KpDateRangePreset = (typeof DATE_RANGE_PRESETS)[number];

/** A range of days, both ends included (day numbers, see `@ketpsi-net/ui-core` dates). */
export interface KpDayRange {
  readonly start: number;
  readonly end: number;
}

/**
 * The days of a quick pick around `day` (default today): `week` starts on the locale's first day of the week; `month`,
 * `last-month` and `year` follow `calendar`, so in Persian `month` is the Jalali month.
 */
export function presetRange(preset: KpDateRangePreset, calendar: KpCalendar, day = today()): KpDayRange {
  const { year, month } = calendar.toParts(day);
  const monthRange = (y: number, m: number): KpDayRange => ({
    start: calendar.toDay({ year: y, month: m, day: 1 })!,
    end: calendar.toDay({ year: y, month: m, day: calendar.daysInMonth(y, m) })!,
  });
  switch (preset) {
    case 'today':
      return { start: day, end: day };
    case 'week': {
      const start = day - ((weekday(day) - getLocale().firstDayOfWeek + 7) % 7);
      return { start, end: start + 6 };
    }
    case 'month':
      return monthRange(year, month);
    case 'last-month':
      return month === 1 ? monthRange(year - 1, 12) : monthRange(year, month - 1);
    case 'year':
      return { start: monthRange(year, 1).start, end: monthRange(year, 12).end };
  }
}

const PRESET_TEXT: Record<KpDateRangePreset, 'today' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'thisYear'> = {
  today: 'today',
  week: 'thisWeek',
  month: 'thisMonth',
  'last-month': 'lastMonth',
  year: 'thisYear',
};

/**
 * `kp-date-range` on any element ties the first two `kp-date` inputs inside it into a from–to pair:
 *
 * - The end may not be before the start (and the start not after the end): days outside are disabled in the
 *   calendar, and a typed one gets the localized `rangeUnderflow` / `rangeOverflow` message with the other date.
 * - Both calendars show the range: its ends and the days between are marked.
 * - Picking the start in its calendar moves on to the end's calendar while the end is empty or before the start.
 * - `presets` adds quick picks after the inputs (today, this week, this month, last month, this year), in the
 *   calendar of the start input; `presets="month last-month"` shows only those. The one matching the range is
 *   pressed.
 *
 * Each input keeps its own name and value, so forms, `getFormValue` and Angular's `formControlName` see two dates.
 *
 * ```html
 * <fieldset kp-fieldset kp-date-range presets>
 *   <legend>Issue date</legend>
 *   <div kp-field><label>From</label><input type="text" kp-date name="from"></div>
 *   <div kp-field><label>To</label><input type="text" kp-date name="to"></div>
 * </fieldset>
 * ```
 */
export class KpDateRange extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-date-range';
  static readonly observedAttributes = ['presets'];

  #inputs: readonly [HTMLInputElement, HTMLInputElement] | null = null;
  #presets: HTMLElement | undefined;

  /** The `kp-date` of the start, once attached. */
  get start(): KpDate | null {
    return this.#inputs ? (getBehavior(this.#inputs[0], KpDate) ?? null) : null;
  }

  /** The `kp-date` of the end, once attached. */
  get end(): KpDate | null {
    return this.#inputs ? (getBehavior(this.#inputs[1], KpDate) ?? null) : null;
  }

  /** Both values: ISO dates (or date-times with `time`), `null` where empty or not valid. */
  get value(): { start: string | null; end: string | null } {
    return { start: this.start?.value ?? null, end: this.end?.value ?? null };
  }

  /** The quick picks shown: from `presets`, all of them when it is empty, none without it. */
  get presets(): KpDateRangePreset[] {
    const wanted = this.host.getAttribute('presets');
    if (wanted === null) return [];
    const names = wanted.split(/\s+/).filter(Boolean);
    if (names.length === 0) return [...DATE_RANGE_PRESETS];
    return DATE_RANGE_PRESETS.filter(name => names.includes(name));
  }

  /**
   * Sets both ends (ISO dates, `Date`s or `null`) and fires `input` and `change` on both inputs, as choosing does.
   * With `time` a date alone starts the range at 00:00 and ends it at the last minute (or second) of its day.
   */
  setRange(start: string | Date | null, end: string | Date | null): void {
    const [from, to] = [this.start, this.end];
    if (!from || !to) return;
    from.setValue(withTime(start, from, '00:00:00'));
    to.setValue(withTime(end, to, '23:59:59'));
    this.#sync();
    for (const input of this.#inputs!) {
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  /** Sets the range of a quick pick, in the calendar of the start input. */
  applyPreset(preset: KpDateRangePreset): void {
    const calendar = this.start?.calendar;
    if (!calendar) return;
    const { start, end } = presetRange(preset, calendar);
    this.setRange(isoFromDay(start), isoFromDay(end));
  }

  override connected(): void {
    const inputs = [...this.host.querySelectorAll<HTMLInputElement>('input[kp-date]')];
    if (inputs.length < 2) {
      console.warn('KetPsi.UI: [kp-date-range] needs two <input kp-date> inside it.', this.host);
      return;
    }
    this.#inputs = [inputs[0]!, inputs[1]!];
    const options = { signal: this.signal };
    const [startInput, endInput] = this.#inputs;
    // Typing and choosing fire `input` after kp-date has read it (it listens in the capture phase).
    for (const input of this.#inputs) {
      input.addEventListener('input', () => this.#sync(), options);
      // Values from code and resets are read by kp-date in their own listeners: sync after them.
      observeProperty(input, 'value', () => queueMicrotask(() => this.#sync()), this.signal);
      onFormReset(input, () => queueMicrotask(() => this.#sync()), this.signal);
    }
    // A start picked in its calendar (still open while `change` fires) moves on to the end while that is still to do.
    startInput.addEventListener(
      'change',
      () => {
        const [start, end] = [this.start, this.end];
        if (!start?.isOpen || start.time || !end || start.day === null) return;
        if (end.day !== null && end.day >= start.day) return;
        queueMicrotask(() => {
          endInput.focus();
          end.open();
        });
      },
      options,
    );
    onLocaleChange(() => this.#renderPresets(), this.signal);
    this.#renderPresets();
    // The inputs' kp-date behaviors attach after this one (they come later in the document).
    queueMicrotask(() => !this.signal.aborted && this.#sync());
  }

  override attributeChanged(): void {
    if (this.#inputs) this.#renderPresets();
  }

  override disconnected(): void {
    this.start?.linkRange(null);
    this.end?.linkRange(null);
    this.#presets?.remove();
    this.#presets = undefined;
    this.#inputs = null;
  }

  /** Tells each end the other's value, and marks the quick pick that matches. */
  #sync(): void {
    const [start, end] = [this.start, this.end];
    if (!start || !end) return;
    const at = (date: KpDate): KpDateTime | null => (date.day === null ? null : { day: date.day, seconds: date.seconds });
    start.linkRange({ role: 'start', other: at(end) });
    end.linkRange({ role: 'end', other: at(start) });
    this.#markPreset();
  }

  #renderPresets(): void {
    const presets = this.presets;
    if (presets.length === 0) {
      this.#presets?.remove();
      this.#presets = undefined;
      return;
    }
    const { text } = getLocale();
    if (!this.#presets) {
      this.#presets = document.createElement('div');
      this.#presets.setAttribute('kp-date-range-presets', '');
      this.#presets.setAttribute('role', 'group');
      this.#presets.addEventListener('click', event => {
        const button = (event.target as Element).closest<HTMLButtonElement>('button[data-preset]');
        if (button) this.applyPreset(button.dataset['preset'] as KpDateRangePreset);
      });
      this.host.append(this.#presets);
    }
    this.#presets.setAttribute('aria-label', text.datePresets);
    this.#presets.replaceChildren(
      ...presets.map(preset => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('kp-button', '');
        button.setAttribute('variant', 'outlined');
        button.setAttribute('size', 'sm');
        button.dataset['preset'] = preset;
        button.textContent = text[PRESET_TEXT[preset]];
        return button;
      }),
    );
    this.#markPreset();
  }

  #markPreset(): void {
    if (!this.#presets) return;
    const [start, end] = [this.start, this.end];
    const calendar = start?.calendar;
    for (const button of this.#presets.querySelectorAll<HTMLButtonElement>('button[data-preset]')) {
      const range = calendar ? presetRange(button.dataset['preset'] as KpDateRangePreset, calendar) : null;
      const pressed = !!range && start?.day === range.start && end?.day === range.end;
      button.setAttribute('aria-pressed', String(pressed));
      button.disabled = !!(start?.host.disabled || end?.host.disabled || start?.host.readOnly || end?.host.readOnly);
    }
  }
}

/** With `time`, a date alone gets `time` of day (the start or the end of the day); anything else is passed on. */
function withTime(value: string | Date | null, date: KpDate, time: string): string | Date | null {
  if (typeof value !== 'string' || !date.time || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return value;
  return `${value.trim()}T${date.time === 'seconds' ? time : time.slice(0, 5)}`;
}
