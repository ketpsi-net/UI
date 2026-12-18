/**
 * The Persian (Jalali, solar Hijri) calendar, with the well-known Borkowski algorithm (the same as jalaali-js). It
 * covers the years 1 to 3177 (Gregorian 622 to 3798).
 */
import { gregorian, isValidDate, type KpCalendar, type KpDateParts } from '@ketpsi-net/ui-core';

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

/** Leap position in the 33-year cycle (0 = leap year), the Gregorian year it starts in, and the March day of Nowruz. */
function jalaliYear(year: number): { leap: number; gregorianYear: number; march: number } {
  const gregorianYear = year + 621;
  let leapJ = -14;
  let jp = BREAKS[0]!;
  let jump = 0;
  for (let index = 1; index < BREAKS.length; index += 1) {
    const jm = BREAKS[index]!;
    jump = jm - jp;
    if (year < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = year - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gregorianYear, 4) - div((div(gregorianYear, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gregorianYear, march };
}

const JALALI_MIN_YEAR = BREAKS[0]! + 1;
const JALALI_MAX_YEAR = BREAKS.at(-1)! - 1;

function jalaliToDay(year: number, month: number, day: number): number {
  const { gregorianYear, march } = jalaliYear(year);
  return gregorian.toDay({ year: gregorianYear, month: 3, day: march })! + (month - 1) * 31 - div(month, 7) * (month - 7) + day - 1;
}

function dayToJalali(dayNumber: number): KpDateParts {
  const gregorianYear = gregorian.toParts(dayNumber).year;
  let year = gregorianYear - 621;
  const { leap, march } = jalaliYear(year);
  let k = dayNumber - gregorian.toDay({ year: gregorianYear, month: 3, day: march })!;
  if (k >= 0) {
    if (k <= 185) return { year, month: 1 + div(k, 31), day: mod(k, 31) + 1 };
    k -= 186;
  } else {
    year -= 1;
    k += 179;
    if (leap === 1) k += 1;
  }
  return { year, month: 7 + div(k, 30), day: mod(k, 30) + 1 };
}


export const persian: KpCalendar = {
  id: 'persian',
  toParts: dayToJalali,
  toDay(parts) {
    if (parts.year < JALALI_MIN_YEAR || parts.year > JALALI_MAX_YEAR) return null;
    return isValidDate(parts, persian) ? jalaliToDay(parts.year, parts.month, parts.day) : null;
  },
  daysInMonth(year, month) {
    if (month <= 6) return 31;
    if (month <= 11) return 30;
    return year >= JALALI_MIN_YEAR && year <= JALALI_MAX_YEAR && jalaliYear(year).leap === 0 ? 30 : 29;
  },
  monthNames: {
    en: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'],
    fa: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
  },
};
