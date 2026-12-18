import {
  addMonths,
  ensureId,
  getLocale,
  hidePopover,
  isPopoverOpen,
  monthName,
  isAnchorInView,
  placeFloating,
  renderTemplate,
  showPopover,
  today,
  toLocalDigits,
  type KpDigits,
  weekday,
  weekdayNames,
  type KpCalendar,
  type KpTimePrecision,
  toLatinDigits,
} from '@ketpsi-net/ui-core';
import template from './date.html?raw';

/** What the picker needs from its `kp-date` input. */
export interface DatePickerOwner {
  readonly host: HTMLInputElement;
  readonly calendar: KpCalendar;
  readonly day: number | null;
  readonly minDay: number | null;
  readonly maxDay: number | null;
  /** With `time`, the popup also shows hour and minute (and second) fields. */
  readonly time: KpTimePrecision | null;
  /** The time of day of the value, in seconds since midnight. */
  readonly seconds: number;
  /** The digits of the time fields: inputs, so the same as the date input's. */
  readonly digits: KpDigits;
  /** The digits of the day numbers and the year. */
  readonly calendarDigits: KpDigits;
  /** The ends of the range this date belongs to (`kp-date-range`), highlighted in the grid; `null` when not linked or empty. */
  readonly rangeStart?: number | null;
  readonly rangeEnd?: number | null;
  /** The user picked a day. */
  choose(day: number): void;
  /** The user changed the time fields. */
  chooseTime(seconds: number): void;
  /** The user pressed Now (shown instead of Today with `time`). */
  chooseNow(): void;
}

type TimePart = 'hour' | 'minute' | 'second';
const PART_MAX: Record<TimePart, number> = { hour: 23, minute: 59, second: 59 };

/**
 * The calendar popup of a `kp-date` input: a button placed after the input, and a dialog with a month grid
 * (`role="grid"`) that is moved with the keyboard as the ARIA date-picker pattern describes.
 */
export class DatePicker {
  readonly #owner: DatePickerOwner;
  readonly #abort = new AbortController();
  readonly #trigger: HTMLButtonElement;
  readonly #popup: HTMLElement;
  readonly #title: HTMLElement;
  readonly #headRow: HTMLTableRowElement;
  readonly #body: HTMLTableSectionElement;
  readonly #todayButton: HTMLButtonElement;
  readonly #doneButton: HTMLButtonElement;
  readonly #timeRow: HTMLElement;
  readonly #timeLabel: HTMLElement;
  readonly #timeParts: Record<TimePart, HTMLInputElement>;
  /** The day that has (or will get) keyboard focus in the grid; its month is the one shown. */
  #focus = today();
  #whileOpen: AbortController | undefined;

  constructor(owner: DatePickerOwner) {
    this.#owner = owner;
    const fragment = renderTemplate(template);
    this.#trigger = fragment.querySelector('[kp-date-trigger]')!;
    this.#popup = fragment.querySelector('[kp-date-popup]')!;
    this.#title = this.#popup.querySelector('[kp-date-title]')!;
    this.#headRow = this.#popup.querySelector('thead tr')!;
    this.#body = this.#popup.querySelector('tbody')!;
    this.#todayButton = this.#popup.querySelector('[kp-date-today]')!;
    this.#doneButton = this.#popup.querySelector('[kp-date-done]')!;
    this.#timeRow = this.#popup.querySelector('[kp-date-time]')!;
    this.#timeLabel = this.#popup.querySelector('[kp-date-time-label]')!;
    const part = (name: TimePart) => this.#popup.querySelector<HTMLInputElement>(`[kp-date-time-part="${name}"]`)!;
    this.#timeParts = { hour: part('hour'), minute: part('minute'), second: part('second') };
    this.#timeRow.setAttribute('aria-labelledby', ensureId(this.#timeLabel, 'kp-date-time-label'));

    const grid = this.#popup.querySelector('[kp-date-grid]')!;
    grid.setAttribute('aria-labelledby', ensureId(this.#title, 'kp-date-title'));
    this.#trigger.setAttribute('aria-controls', ensureId(this.#popup, 'kp-date-popup'));

    owner.host.after(this.#trigger);
    document.body.append(this.#popup);
    this.#listen();
    this.rebuild();
  }

  get isOpen(): boolean {
    return isPopoverOpen(this.#popup);
  }

  open(): void {
    if (this.isOpen || this.#owner.host.disabled || this.#owner.host.readOnly) return;
    this.#focus = this.#clamp(this.#owner.day ?? today());
    this.#trigger.setAttribute('aria-expanded', 'true');
    // The popup sits in <body>: give it the direction around the input, which may differ from the page's. Not the
    // input's own: kp-date's CSS makes the input LTR so the digits read in order.
    const context = this.#owner.host.parentElement ?? this.#owner.host;
    this.#popup.dir = getComputedStyle(context).direction === 'rtl' ? 'rtl' : 'ltr';
    showPopover(this.#popup);
    this.#render();
    placeFloating(this.#owner.host, this.#popup, { placement: 'bottom' });
    this.#focusDay();

    this.#whileOpen = new AbortController();
    const options = { signal: this.#whileOpen.signal, capture: true };
    document.addEventListener(
      'pointerdown',
      event => {
        const target = event.target as Node;
        if (!this.#popup.contains(target) && !this.#trigger.contains(target) && target !== this.#owner.host) this.close(false);
      },
      options,
    );
    // Follows the input while it scrolls (in the page or in a scrolling panel); closes once it is out of sight.
    addEventListener('scroll', event => {
      if (!this.isOpen || (event.target instanceof Node && this.#popup.contains(event.target))) return;
      if (isAnchorInView(this.#owner.host)) placeFloating(this.#owner.host, this.#popup, { placement: 'bottom' });
      else this.close(false);
    }, { ...options, capture: true, passive: true });
    addEventListener('resize', () => placeFloating(this.#owner.host, this.#popup, { placement: 'bottom' }), options);
  }

  close(returnFocus = true): void {
    if (!this.isOpen) return;
    this.#whileOpen?.abort();
    this.#trigger.setAttribute('aria-expanded', 'false');
    hidePopover(this.#popup);
    if (returnFocus) this.#owner.host.focus();
  }

  /** Shows or hides the time row after `time` changes, then relabels. */
  rebuild(): void {
    const time = this.#owner.time;
    this.#timeRow.hidden = !time;
    this.#doneButton.hidden = !time;
    const seconds = time === 'seconds';
    this.#timeParts.second.hidden = !seconds;
    this.#popup.querySelector<HTMLElement>('[kp-date-time-seconds]')!.hidden = !seconds;
    this.relabel();
  }

  /** Re-reads texts, the time fields and the shown month after a value, locale, calendar or range change. */
  relabel(): void {
    const { text } = getLocale();
    const time = this.#owner.time;
    this.#trigger.setAttribute('aria-label', text.chooseDate);
    this.#popup.setAttribute('aria-label', text.chooseDate);
    this.#todayButton.textContent = time ? text.now : text.today;
    this.#doneButton.textContent = text.ok;
    this.#timeLabel.textContent = text.time;
    const partLabels: Record<TimePart, string> = { hour: text.hour, minute: text.minute, second: text.second };
    const seconds = this.#owner.seconds;
    const values: Record<TimePart, number> = { hour: Math.floor(seconds / 3600), minute: Math.floor(seconds / 60) % 60, second: seconds % 60 };
    for (const name of ['hour', 'minute', 'second'] as const) {
      const input = this.#timeParts[name];
      input.setAttribute('aria-label', partLabels[name]);
      input.value = toLocalDigits(String(values[name]).padStart(2, '0'), this.#owner.digits);
      input.setAttribute('aria-valuenow', String(values[name]));
      input.disabled = !time;
    }
    const labels: Record<string, string> = { '-12': text.previousYear, '-1': text.previousMonth, '1': text.nextMonth, '12': text.nextYear };
    for (const button of this.#popup.querySelectorAll<HTMLButtonElement>('[kp-date-nav]')) {
      button.setAttribute('aria-label', labels[button.getAttribute('kp-date-nav')!]!);
    }
    this.#trigger.disabled = this.#owner.host.disabled || this.#owner.host.readOnly;
    if (this.isOpen) {
      const gridHadFocus = this.#body.contains(document.activeElement);
      this.#render();
      if (gridHadFocus) this.#focusDay();
    }
  }

  destroy(): void {
    this.close(false);
    this.#abort.abort();
    this.#trigger.remove();
    this.#popup.remove();
  }

  #listen(): void {
    const options = { signal: this.#abort.signal };
    this.#trigger.addEventListener('click', () => (this.isOpen ? this.close() : this.open()), options);
    this.#todayButton.addEventListener(
      'click',
      () => {
        if (this.#owner.time) {
          this.#owner.chooseNow();
          return;
        }
        const day = today();
        if (this.#selectable(day)) this.#owner.choose(day);
        else this.#moveFocus(this.#clamp(day));
      },
      options,
    );
    this.#popup.addEventListener(
      'click',
      event => {
        const nav = (event.target as Element).closest<HTMLElement>('[kp-date-nav]');
        if (nav) {
          this.#focus = this.#clamp(addMonths(this.#focus, Number(nav.getAttribute('kp-date-nav')), this.#owner.calendar));
          this.#render();
          return;
        }
        const cell = (event.target as Element).closest<HTMLElement>('[data-day]');
        if (cell && cell.getAttribute('aria-disabled') !== 'true') {
          this.#focus = Number(cell.dataset['day']);
          this.#owner.choose(this.#focus);
        }
      },
      options,
    );
    this.#popup.addEventListener(
      'keydown',
      event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation(); // don't also close a dialog the input is in
          this.close();
        }
      },
      options,
    );
    this.#body.addEventListener('keydown', event => this.#onGridKey(event), options);
    this.#doneButton.addEventListener('click', () => this.close(), options);
    for (const name of ['hour', 'minute', 'second'] as const) this.#listenTimePart(name, options);
    this.#popup.addEventListener(
      'focusout',
      event => {
        const next = event.relatedTarget as Node | null;
        if (next && !this.#popup.contains(next) && next !== this.#trigger && next !== this.#owner.host) this.close(false);
      },
      options,
    );
  }

  /** The control after a time field: the next field (minute, then second with seconds), after the last one the OK button. */
  #afterTimePart(name: TimePart): HTMLElement {
    if (name === 'hour') return this.#timeParts.minute;
    if (name === 'minute' && this.#owner.time === 'seconds') return this.#timeParts.second;
    return this.#doneButton;
  }

  /**
   * A time field: digits only. A complete entry (two digits, or one that can't start a two-digit value, such as an
   * hour of 3 to 9 or a minute of 6 to 9) is set and focus moves on to the next control. ArrowUp/ArrowDown (and the
   * wheel) step by one and wrap, PageUp/PageDown by ten, Home/End go to 0 and the largest value. Enter closes the popup.
   */
  #listenTimePart(name: TimePart, options: AddEventListenerOptions): void {
    const input = this.#timeParts[name];
    const max = PART_MAX[name];
    const set = (value: number) => {
      const seconds = this.#owner.seconds;
      const parts = { hour: Math.floor(seconds / 3600), minute: Math.floor(seconds / 60) % 60, second: seconds % 60 };
      parts[name] = value;
      this.#owner.chooseTime(parts.hour * 3600 + parts.minute * 60 + parts.second);
      if (document.activeElement === input) input.select();
    };
    input.addEventListener('focus', () => input.select(), options);
    input.addEventListener(
      'input',
      () => {
        const digits = toLatinDigits(input.value).replace(/\D/g, '').slice(0, 2);
        input.value = toLocalDigits(digits, this.#owner.digits);
        const complete = digits.length === 2 || (digits.length === 1 && Number(digits) > Math.floor(max / 10));
        if (!complete) return;
        set(Math.min(Number(digits), max));
        // After the keystroke has finished: moving focus while the browser still handles it puts focus back here.
        const next = this.#afterTimePart(name);
        setTimeout(() => {
          if (document.activeElement === input && this.isOpen) next.focus();
        });
      },
      options,
    );
    input.addEventListener(
      'change',
      () => {
        const digits = toLatinDigits(input.value).replace(/\D/g, '');
        if (digits !== '') set(Math.min(Number(digits), max));
        else this.relabel();
      },
      options,
    );
    input.addEventListener(
      'keydown',
      event => {
        const current = Number(input.getAttribute('aria-valuenow'));
        const wrap = (value: number) => ((value % (max + 1)) + max + 1) % (max + 1);
        let value: number;
        switch (event.key) {
          case 'ArrowUp':
            value = wrap(current + 1);
            break;
          case 'ArrowDown':
            value = wrap(current - 1);
            break;
          case 'PageUp':
            value = wrap(current + 10);
            break;
          case 'PageDown':
            value = wrap(current - 10);
            break;
          case 'Home':
            value = 0;
            break;
          case 'End':
            value = max;
            break;
          case 'Enter': {
            event.preventDefault();
            const digits = toLatinDigits(input.value).replace(/\D/g, '');
            if (digits !== '' && Number(digits) !== current) set(Math.min(Number(digits), max));
            this.close();
            return;
          }
          default:
            return;
        }
        event.preventDefault();
        set(value);
      },
      options,
    );
    input.addEventListener(
      'wheel',
      event => {
        if (document.activeElement !== input) return;
        event.preventDefault();
        const current = Number(input.getAttribute('aria-valuenow'));
        set((((current + (event.deltaY < 0 ? 1 : -1)) % (max + 1)) + max + 1) % (max + 1));
      },
      { ...options, passive: false },
    );
  }

  #onGridKey(event: KeyboardEvent): void {
    const calendar = this.#owner.calendar;
    const rtl = getComputedStyle(this.#popup).direction === 'rtl';
    const firstDay = getLocale().firstDayOfWeek;
    const column = (weekday(this.#focus) - firstDay + 7) % 7;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = this.#focus + (rtl ? -1 : 1);
        break;
      case 'ArrowLeft':
        next = this.#focus + (rtl ? 1 : -1);
        break;
      case 'ArrowUp':
        next = this.#focus - 7;
        break;
      case 'ArrowDown':
        next = this.#focus + 7;
        break;
      case 'Home':
        next = this.#focus - column;
        break;
      case 'End':
        next = this.#focus + (6 - column);
        break;
      case 'PageUp':
        next = addMonths(this.#focus, event.shiftKey ? -12 : -1, calendar);
        break;
      case 'PageDown':
        next = addMonths(this.#focus, event.shiftKey ? 12 : 1, calendar);
        break;
      default:
        return;
    }
    event.preventDefault();
    this.#moveFocus(this.#clamp(next));
  }

  #moveFocus(day: number): void {
    const calendar = this.#owner.calendar;
    const before = calendar.toParts(this.#focus);
    const after = calendar.toParts(day);
    this.#focus = day;
    if (before.year !== after.year || before.month !== after.month) this.#render();
    else this.#updateTabStops();
    this.#focusDay();
  }

  #focusDay(): void {
    this.#body.querySelector<HTMLElement>(`[data-day="${this.#focus}"]`)?.focus();
  }

  #updateTabStops(): void {
    for (const button of this.#body.querySelectorAll<HTMLElement>('[data-day]')) {
      button.tabIndex = Number(button.dataset['day']) === this.#focus ? 0 : -1;
    }
  }

  #render(): void {
    const locale = getLocale();
    const calendar = this.#owner.calendar;
    const digits = (value: number | string) => toLocalDigits(String(value), this.#owner.calendarDigits);
    const { year, month } = calendar.toParts(this.#focus);
    const name = monthName(year, month, calendar, locale);
    this.#title.textContent = `${name} ${digits(year)}`;

    const short = weekdayNames(locale, 'narrow');
    const long = weekdayNames(locale, 'long');
    this.#headRow.replaceChildren(
      ...Array.from({ length: 7 }, (_, index) => {
        const dayOfWeek = (locale.firstDayOfWeek + index) % 7;
        const th = document.createElement('th');
        th.scope = 'col';
        th.abbr = long[dayOfWeek]!;
        th.textContent = short[dayOfWeek]!;
        return th;
      }),
    );

    const first = calendar.toDay({ year, month, day: 1 })!;
    const offset = (weekday(first) - locale.firstDayOfWeek + 7) % 7;
    const length = calendar.daysInMonth(year, month);
    const selected = this.#owner.day;
    const current = today();
    const rangeStart = this.#owner.rangeStart ?? null;
    const rangeEnd = this.#owner.rangeEnd ?? null;
    const rows: HTMLTableRowElement[] = [];
    let row = document.createElement('tr');
    for (let blank = 0; blank < offset; blank += 1) row.append(document.createElement('td'));
    for (let dayOfMonth = 1; dayOfMonth <= length; dayOfMonth += 1) {
      const day = first + dayOfMonth - 1;
      const cell = document.createElement('td');
      cell.setAttribute('role', 'gridcell');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset['day'] = String(day);
      button.tabIndex = day === this.#focus ? 0 : -1;
      button.textContent = digits(dayOfMonth);
      button.setAttribute('aria-label', `${digits(dayOfMonth)} ${name} ${digits(year)}`);
      if (day === selected) cell.setAttribute('aria-selected', 'true');
      if (rangeStart !== null && rangeEnd !== null && day >= rangeStart && day <= rangeEnd) {
        cell.setAttribute('data-range', day === rangeStart && day === rangeEnd ? 'single' : day === rangeStart ? 'start' : day === rangeEnd ? 'end' : 'inside');
      } else if (day === rangeStart || day === rangeEnd) {
        cell.setAttribute('data-range', 'single'); // the other end is empty
      }
      if (day === current) button.setAttribute('aria-current', 'date');
      if (!this.#selectable(day)) button.setAttribute('aria-disabled', 'true');
      cell.append(button);
      row.append(cell);
      if (row.children.length === 7) {
        rows.push(row);
        row = document.createElement('tr');
      }
    }
    if (row.children.length) {
      while (row.children.length < 7) row.append(document.createElement('td'));
      rows.push(row);
    }
    this.#body.replaceChildren(...rows);
  }

  #selectable(day: number): boolean {
    const { minDay, maxDay } = this.#owner;
    return (minDay === null || day >= minDay) && (maxDay === null || day <= maxDay);
  }

  #clamp(day: number): number {
    const { minDay, maxDay } = this.#owner;
    if (minDay !== null && day < minDay) return minDay;
    if (maxDay !== null && day > maxDay) return maxDay;
    return day;
  }
}
