import { getLocale, type KpLocale } from '../locale/locale';
import { toLatinDigits, toLocalDigits } from '../text/digits';
import { dayFromIso, isoFromDay, today, type KpCalendar } from './calendar';
import { getCalendar } from './get-calendar';

/**
 * Writes a day as `yyyy/mm/dd` in a calendar, with Latin digits (the form typed into inputs).
 * `formatDay(day, gregorian)` → `2024/08/02`.
 */
export function formatDay(day: number, calendar: KpCalendar): string {
  const { year, month, day: dayOfMonth } = calendar.toParts(day);
  return `${year}/${String(month).padStart(2, '0')}/${String(dayOfMonth).padStart(2, '0')}`;
}

/** `formatDay` with the locale's digits, for text shown to the user (messages, labels). */
export function formatDayForDisplay(day: number, locale: KpLocale = getLocale(), calendar: KpCalendar = getCalendar(locale.calendar)): string {
  return toLocalDigits(formatDay(day, calendar), locale.digits);
}

/**
 * Reads a typed date in a calendar: `1403/5/12`, `1403-05-12`, `۱۴۰۳/۰۵/۱۲`, `14030512`. A two-digit year means
 * the current century of that calendar (`03` → 1403 in Persian, 2003 in Gregorian, 1403 in Hijri). Returns `null` for anything that isn't an existing date.
 */
export function parseDay(text: string, calendar: KpCalendar): number | null {
  const latin = toLatinDigits(text).trim();
  if (latin === '') return null;
  let parts: string[];
  if (/^\d{8}$/.test(latin)) parts = [latin.slice(0, 4), latin.slice(4, 6), latin.slice(6)];
  else parts = latin.split(/[^\d]+/).filter(Boolean);
  if (parts.length !== 3) return null;

  let year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (parts[0]!.length <= 2) year += Math.floor(calendar.toParts(today()).year / 100) * 100;
  else if (parts[0]!.length !== 4) return null;
  return calendar.toDay({ year, month, day });
}

/**
 * Month name in a calendar: the locale's own `monthNames` for that calendar, else the calendar's names in the
 * locale's language, else in English, else the month number. E.g. `مرداد` (fa, persian), `Mordad` (en, persian),
 * `August` (en, gregory). `year` is kept for calendars whose month names could depend on it.
 */
export function monthName(_year: number, month: number, calendar: KpCalendar, locale: KpLocale = getLocale()): string {
  const language = locale.code.split('-')[0]!.toLowerCase();
  const name = locale.monthNames?.[calendar.id]?.[month - 1] ?? calendar.monthNames?.[language]?.[month - 1] ?? calendar.monthNames?.['en']?.[month - 1];
  return name ?? toLocalDigits(String(month), locale.digits);
}

/** Weekday names from the locale, starting with Sunday: `['Sun', 'Mon', …]` or `['ی', 'د', …]` (narrow). */
export function weekdayNames(locale: KpLocale = getLocale(), width: 'narrow' | 'short' | 'long' = 'short'): string[] {
  return [...locale.weekdayNames[width]];
}

/** Whether a time is written with seconds: `'minutes'` → `14:30`, `'seconds'` → `14:30:05`. */
export type KpTimePrecision = 'minutes' | 'seconds';

/** Writes seconds since midnight as `HH:mm` or `HH:mm:ss`, 24-hour, with Latin digits (the form typed into inputs). */
export function formatTime(seconds: number, precision: KpTimePrecision = 'minutes'): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const text = `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}`;
  return precision === 'seconds' ? `${text}:${pad(seconds % 60)}` : text;
}

/**
 * Reads a typed 24-hour time into seconds since midnight: `14:30`, `14:30:05`, `9`, `930`, `1430`, `143005`,
 * `۱۴:۳۰`. Returns `null` for anything that isn't a time of day.
 */
export function parseTime(text: string): number | null {
  const latin = toLatinDigits(text).trim();
  let parts: string[];
  if (/^\d{1,6}$/.test(latin)) {
    const padded = latin.length % 2 === 1 ? `0${latin}` : latin;
    parts = padded.match(/\d{2}/g)!;
  } else if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(latin)) parts = latin.split(':');
  else return null;
  const [hours, minutes = 0, seconds = 0] = parts.map(Number) as [number, number?, number?];
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

/** A day and a time of day (seconds since midnight). */
export interface KpDateTime {
  readonly day: number;
  readonly seconds: number;
}

/** Reads a local ISO date or date-time (`2024-08-02`, `2024-08-02T14:30`, `2024-08-02 14:30:05`); a date alone is midnight. */
export function dateTimeFromIso(iso: string | null | undefined): KpDateTime | null {
  const match = iso?.trim().match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?)?$/);
  if (!match) return null;
  const day = dayFromIso(match[1]);
  const seconds = match[2] ? parseTime(match[2]) : 0;
  return day === null || seconds === null ? null : { day, seconds };
}

/** Writes a day and time as a local ISO date-time, `2024-08-02T14:30` or with seconds `2024-08-02T14:30:05`. */
export function isoFromDateTime(value: KpDateTime, precision: KpTimePrecision = 'minutes'): string {
  return `${isoFromDay(value.day)}T${formatTime(value.seconds, precision)}`;
}
