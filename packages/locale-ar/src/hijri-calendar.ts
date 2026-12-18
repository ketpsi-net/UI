/**
 * The Hijri (lunar) calendar, computed without the browser: the tabular calendar (a 30-year cycle with 11 leap years
 * — 2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29 — and 1 Muharram 1 AH on 622-07-18), the same dates as .NET's
 * `HijriCalendar` and the `islamic-tbla` calendar.
 *
 * Official lunar dates (Iran's, for example) come from moon sighting and differ from any formula by a day or two.
 * `configureHijri` shifts the calculation by whole days and takes the officially announced first days of months.
 */
import { dayFromIso, type KpCalendar, type KpDateParts } from '@ketpsi-net/ui-core';

/** Day number (Julian Day Number) of 1 Muharram 1 AH in the tabular calendar. */
const EPOCH = 1948439;
const MIN_YEAR = 1;
const MAX_YEAR = 9999;

export interface KpHijriOptions {
  /** Days added to every calculated date, e.g. `1` when the official calendar starts months a day later. */
  readonly adjustment?: number;
  /**
   * Officially announced first days of months, as `'year/month'` (Hijri) → Gregorian `YYYY-MM-DD`:
   * `{ '1446/09': '2025-03-02' }`. They win over the calculation; months next to them get their length from them.
   */
  readonly monthStarts?: Readonly<Record<string, string>>;
}

let adjustment = 0;
let monthStarts = new Map<number, number>();

const floorDiv = (a: number, b: number) => Math.floor(a / b);

function isTabularLeap(year: number): boolean {
  return (((14 + 11 * year) % 30) + 30) % 30 < 11;
}

/** Day number of a tabular date (no adjustment). */
function tabularToDay(year: number, month: number, day: number): number {
  return day + Math.ceil(29.5 * (month - 1)) + (year - 1) * 354 + floorDiv(3 + 11 * year, 30) + EPOCH - 1;
}

/** Tabular month of a day number (no adjustment), as a month index (see `indexOf`). */
function tabularMonthIndex(dayNumber: number): number {
  const year = floorDiv(30 * (dayNumber - EPOCH) + 10646, 10631);
  const month = Math.min(12, Math.ceil((dayNumber - (29 + tabularToDay(year, 1, 1))) / 29.5) + 1);
  return indexOf(year, Math.max(1, month));
}

/** Months counted from Muharram 1 AH: index 0 is 1/1, index 12 is 2/1. */
function indexOf(year: number, month: number): number {
  return (year - 1) * 12 + (month - 1);
}

function partsOf(index: number): { year: number; month: number } {
  return { year: floorDiv(index, 12) + 1, month: (((index % 12) + 12) % 12) + 1 };
}

/** Day number of the first day of a month: the announced one, else the calculation shifted by `adjustment`. */
function startOf(index: number): number {
  const announced = monthStarts.get(index);
  if (announced !== undefined) return announced;
  const { year, month } = partsOf(index);
  return tabularToDay(year, month, 1) + adjustment;
}

export const islamic: KpCalendar = {
  id: 'islamic',
  toParts(dayNumber: number): KpDateParts {
    let index = tabularMonthIndex(dayNumber - adjustment);
    while (startOf(index) > dayNumber) index -= 1;
    while (startOf(index + 1) <= dayNumber) index += 1;
    return { ...partsOf(index), day: dayNumber - startOf(index) + 1 };
  },
  toDay({ year, month, day }: KpDateParts): number | null {
    if (![year, month, day].every(Number.isInteger) || year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return null;
    if (day < 1 || day > islamic.daysInMonth(year, month)) return null;
    return startOf(indexOf(year, month)) + day - 1;
  },
  daysInMonth(year: number, month: number): number {
    const index = indexOf(year, month);
    return startOf(index + 1) - startOf(index);
  },
  monthNames: {
    en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'],
    ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
  },
};

/**
 * Sets how Hijri dates line up with the official calendar. Each call replaces the previous settings; call it at
 * startup, before dates are shown. Throws a `RangeError` when the settings would make a month shorter than 29 or
 * longer than 30 days, or when a month start isn't valid.
 *
 * ```ts
 * configureHijri({ adjustment: 1, monthStarts: { '1446/09': '2025-03-02', '1446/10': '2025-03-31' } });
 * ```
 */
export function configureHijri(options: KpHijriOptions = {}): void {
  const nextAdjustment = options.adjustment ?? 0;
  if (!Number.isInteger(nextAdjustment)) throw new RangeError(`Hijri adjustment must be a whole number of days: ${nextAdjustment}`);
  const nextStarts = new Map<number, number>();
  for (const [key, iso] of Object.entries(options.monthStarts ?? {})) {
    const match = /^(\d{1,4})\/(\d{1,2})$/.exec(key.trim());
    const day = dayFromIso(iso);
    const month = match ? Number(match[2]) : 0;
    if (!match || month < 1 || month > 12) throw new RangeError(`Hijri month start key must be 'year/month': '${key}'`);
    if (day === null) throw new RangeError(`Hijri month start for '${key}' must be a YYYY-MM-DD date: '${iso}'`);
    nextStarts.set(indexOf(Number(match[1]), month), day);
  }

  const previous = { adjustment, monthStarts };
  adjustment = nextAdjustment;
  monthStarts = nextStarts;
  // Every month next to an announced start must still be 29 or 30 days long.
  for (const index of nextStarts.keys()) {
    for (const month of [index - 1, index]) {
      const length = startOf(month + 1) - startOf(month);
      if (length === 29 || length === 30) continue;
      ({ adjustment, monthStarts } = previous);
      const { year, month: number } = partsOf(month);
      throw new RangeError(`Hijri month ${year}/${number} would have ${length} days; check monthStarts and adjustment`);
    }
  }
}

/** Whether a year of the tabular calculation has 355 days (Dhu al-Hijjah has 30). */
export function isHijriLeapYear(year: number): boolean {
  return isTabularLeap(year);
}
