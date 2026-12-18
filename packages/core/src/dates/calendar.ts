/**
 * Calendar arithmetic on day numbers. A day is an integer (the Julian Day Number), the same in every calendar, so
 * adding days, comparing and converting are plain integer operations. Core has the (proleptic) Gregorian calendar;
 * other calendars come with locale packages or an app (`registerCalendar`), such as the Persian calendar in
 * `@ketpsi-net/ui-locale-fa` and the Hijri calendar in `@ketpsi-net/ui-locale-ar`. Nothing here depends on the browser's
 * `Intl`, so every browser and device gives the same dates.
 */

/** A calendar's id, such as `gregory`, `persian` or `islamic` (the names `Intl` uses). */
export type KpCalendarId = string;

export interface KpDateParts {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
  readonly day: number;
}

export interface KpCalendar {
  readonly id: KpCalendarId;
  /** The date of a day number in this calendar. */
  toParts(day: number): KpDateParts;
  /** The day number of a date in this calendar, or `null` when the date doesn't exist (e.g. 1403/12/31). */
  toDay(parts: KpDateParts): number | null;
  daysInMonth(year: number, month: number): number;
  /**
   * Month names by language (`en`, `fa`, …), used when the active locale has none for this calendar. A locale's own
   * `monthNames` win; without either, months show as numbers.
   */
  readonly monthNames?: Readonly<Record<string, readonly string[]>> | undefined;
}

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;

function gregorianToDay(year: number, month: number, day: number): number {
  let result =
    div((year + div(month - 8, 6) + 100100) * 1461, 4) + div(153 * mod(month + 9, 12) + 2, 5) + day - 34840408;
  result = result - div(div(year + 100100 + div(month - 8, 6), 100) * 3, 4) + 752;
  return result;
}

function dayToGregorian(dayNumber: number): KpDateParts {
  let j = 4 * dayNumber + 139361631;
  j = j + div(div(4 * dayNumber + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const day = div(mod(i, 153), 5) + 1;
  const month = mod(div(i, 153), 12) + 1;
  const year = div(j, 1461) - 100100 + div(8 - month, 6);
  return { year, month, day };
}

/** Whether a date exists in a calendar: whole numbers, month 1-12 and a day within the month. For calendars' `toDay`. */
export function isValidDate(parts: KpDateParts, calendar: KpCalendar): boolean {
  const { year, month, day } = parts;
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= calendar.daysInMonth(year, month)
  );
}

export const gregorian: KpCalendar = {
  id: 'gregory',
  toParts: dayToGregorian,
  toDay(parts) {
    return isValidDate(parts, gregorian) ? gregorianToDay(parts.year, parts.month, parts.day) : null;
  },
  daysInMonth(year, month) {
    if (month === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
    return [4, 6, 9, 11].includes(month) ? 30 : 31;
  },
  monthNames: {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
};

/** 0 = Sunday … 6 = Saturday. */
export function weekday(day: number): number {
  return mod(day + 1, 7);
}

/** The day number of today in the user's time zone. */
export function today(): number {
  return dayFromDate(new Date());
}

/** The day number of a `Date`, read in local time. */
export function dayFromDate(date: Date): number {
  return gregorianToDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** Local midnight of a day number. */
export function dateFromDay(day: number): Date {
  const { year, month, day: dayOfMonth } = dayToGregorian(day);
  const date = new Date(year, month - 1, dayOfMonth);
  date.setFullYear(year); // years below 100 are otherwise read as 19xx
  return date;
}

/** `YYYY-MM-DD` (Gregorian, the form used in values and `min`/`max`) of a day number. */
export function isoFromDay(day: number): string {
  const { year, month, day: dayOfMonth } = dayToGregorian(day);
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(dayOfMonth)}`;
}

/** The day number of a `YYYY-MM-DD` date, or `null` when it isn't one. */
export function dayFromIso(iso: string | null | undefined): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso?.trim() ?? '');
  if (!match) return null;
  return gregorian.toDay({ year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) });
}

/** Moves a day by whole months, keeping the day of month where it exists (31 → 30 at the end of a short month). */
export function addMonths(day: number, months: number, calendar: KpCalendar): number {
  const parts = calendar.toParts(day);
  const total = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12 + 12) % 12 + 1;
  const dayOfMonth = Math.min(parts.day, calendar.daysInMonth(year, month));
  return calendar.toDay({ year, month, day: dayOfMonth }) ?? day;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
