import { getLocale, type KpLocale } from '../locale/locale';
import { toLocalDigits } from '../text/digits';
import { dateFromDay, dayFromDate, type KpCalendar } from './calendar';
import { dateTimeFromIso, formatDay, formatTime, monthName } from './format';
import { getCalendar } from './get-calendar';

/** What `formatDate` and `formatRelativeTime` read: a `Date`, epoch milliseconds, or an ISO text. */
export type KpDateInput = Date | number | string | null | undefined;

export interface KpFormatDateOptions {
  /** Adds the time: `true` → `14:30`, `'seconds'` → `14:30:05`. Default: the date alone. */
  readonly time?: boolean | 'seconds' | undefined;
  /** `numeric` (default) → `1403/05/12`; `long` → `12 مرداد 1403`, with the month's name. */
  readonly month?: 'numeric' | 'long' | undefined;
  /** The language and digits; default the active locale. */
  readonly locale?: KpLocale | undefined;
  /** The calendar; default the locale's. */
  readonly calendar?: KpCalendar | string | undefined;
}

/**
 * Reads a date: a `Date`; epoch milliseconds; an ISO text with a zone (`…Z`, `…+03:30`), which is an instant; or a local
 * ISO date or date-time without one (`2024-08-02`, `2024-08-02T14:30`), read in local time. `null` for anything else.
 */
export function readDate(value: KpDateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') return Number.isFinite(value) ? new Date(value) : null;
  const text = value.trim();
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    const instant = new Date(text);
    return Number.isNaN(instant.getTime()) ? null : instant;
  }
  const local = dateTimeFromIso(text);
  if (!local) return null;
  const date = dateFromDay(local.day);
  date.setSeconds(local.seconds);
  return date;
}

/**
 * A date for people to read, in the locale's calendar and digits: `۱۴۰۳/۰۵/۱۲` (fa), `2024/08/02` (en); with
 * `month: 'long'` `۱۲ مرداد ۱۴۰۳` or `2 August 2024`; with `time` the time after it. Empty text for no date.
 */
export function formatDate(value: KpDateInput, options: KpFormatDateOptions = {}): string {
  const date = readDate(value);
  if (!date) return '';
  const locale = options.locale ?? getLocale();
  const calendar = typeof options.calendar === 'object' ? options.calendar : getCalendar(options.calendar ?? locale.calendar);
  const day = dayFromDate(date);
  let text: string;
  if (options.month === 'long') {
    const parts = calendar.toParts(day);
    text = `${parts.day} ${monthName(parts.year, parts.month, calendar, locale)} ${parts.year}`;
  } else {
    text = formatDay(day, calendar);
  }
  if (options.time) {
    const seconds = date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
    text += ` ${formatTime(seconds, options.time === 'seconds' ? 'seconds' : 'minutes')}`;
  }
  return toLocalDigits(text, locale.digits);
}

export interface KpRelativeTimeOptions {
  /** The moment to compare with; default now. Pass it to keep a list consistent, or to test. */
  readonly now?: KpDateInput;
  /** The language and digits; default the active locale. */
  readonly locale?: KpLocale | undefined;
  /** `long` (default) → `3 hours ago`; `short` → `3 hr. ago`; `narrow` → `3h ago` (as the language writes them). */
  readonly style?: 'long' | 'short' | 'narrow' | undefined;
  /** From this many days away, the date (`formatDate`) instead of a relative text. Default: always relative. */
  readonly absoluteAfterDays?: number | undefined;
}

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400],
  ['month', 30 * 86_400],
  ['week', 7 * 86_400],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
];

/**
 * How long ago (or until) a date is, in the locale's language and digits: `۳ ساعت پیش`, `3 hours ago`, `yesterday`,
 * `in 2 days`, `now`. Under 45 seconds is "now". The text doesn't update itself: show it again to refresh it.
 */
export function formatRelativeTime(value: KpDateInput, options: KpRelativeTimeOptions = {}): string {
  const date = readDate(value);
  if (!date) return '';
  const locale = options.locale ?? getLocale();
  const now = readDate(options.now ?? Date.now()) ?? new Date();
  const seconds = (date.getTime() - now.getTime()) / 1000;
  if (options.absoluteAfterDays !== undefined && Math.abs(seconds) >= options.absoluteAfterDays * 86_400) {
    return formatDate(date, { locale });
  }
  const format = new Intl.RelativeTimeFormat(locale.code, { numeric: 'auto', style: options.style ?? 'long', numberingSystem: locale.digits } as Intl.RelativeTimeFormatOptions);
  const size = Math.abs(seconds);
  if (size < 45) return format.format(0, 'second');
  for (const [unit, length] of UNITS) {
    // A unit is used once it reaches most of one (45 minutes reads "1 hour ago", 26 days "1 month ago")...
    if (size >= length * (unit === 'minute' ? 0.75 : unit === 'week' ? 1 : 0.9)) {
      // ...except days, counted by calendar day, so "yesterday" means the day before today, not 24 hours ago.
      if (unit === 'day' && size < 7 * 86_400) return format.format(dayFromDate(date) - dayFromDate(now), 'day');
      return format.format(Math.round(seconds / length), unit);
    }
  }
  return format.format(Math.round(seconds / 60) || Math.sign(seconds), 'minute');
}
