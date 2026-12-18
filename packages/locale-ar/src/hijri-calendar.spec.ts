import { afterEach, describe, expect, it } from 'vitest';
import { dayFromIso, en, formatDay, getCalendar, gregorian, isCalendarId, isoFromDay, monthName, parseDay, setLocale, weekdayNames } from '@ketpsi-net/ui-core';
import { fa, persian } from '@ketpsi-net/ui-locale-fa';
import { ar, normalizeArabic } from './ar';
import { configureHijri, isHijriLeapYear, islamic } from './hijri-calendar';

const day = (iso: string) => dayFromIso(iso)!;

afterEach(() => configureHijri());

describe('islamic (tabular Hijri)', () => {
  it('starts 1 Muharram 1 AH on 622-07-18, like .NET HijriCalendar', () => {
    expect(islamic.toDay({ year: 1, month: 1, day: 1 })).toBe(day('0622-07-18'));
    expect(islamic.toParts(day('0622-07-18'))).toEqual({ year: 1, month: 1, day: 1 });
  });

  it('matches the tabular calendar (islamic-tbla, the .NET dates) on every day from 1937 to 2077', () => {
    // Only the test uses Intl, as an independent reference; the calendar itself never does.
    const reference = new Intl.DateTimeFormat('en-u-ca-islamic-tbla-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
    const mismatches: string[] = [];
    for (let current = day('1937-03-14'); current <= day('2077-11-16'); current += 1) {
      const parts = Object.fromEntries(reference.formatToParts(new Date(`${isoFromDay(current)}T00:00Z`)).map(part => [part.type, part.value]));
      const expected = { year: parseInt(parts['year']!, 10), month: Number(parts['month']), day: Number(parts['day']) };
      const actual = islamic.toParts(current);
      if (actual.year !== expected.year || actual.month !== expected.month || actual.day !== expected.day) mismatches.push(isoFromDay(current));
      if (islamic.toDay(actual) !== current) mismatches.push(`round trip ${isoFromDay(current)}`);
    }
    expect(mismatches).toEqual([]);
  });

  it('has 11 leap years in 30, with the 30th of Dhu al-Hijjah only in them', () => {
    const leaps = Array.from({ length: 30 }, (_, index) => index + 1).filter(isHijriLeapYear);
    expect(leaps).toEqual([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);
    expect(islamic.daysInMonth(1357, 12)).toBe(30); // 1357 is the 7th year of its cycle
    expect(islamic.toParts(islamic.toDay({ year: 1357, month: 12, day: 30 })!)).toEqual({ year: 1357, month: 12, day: 30 });
    expect(islamic.toDay({ year: 1358, month: 12, day: 30 })).toBeNull();
    expect([1, 2, 3, 4].map(month => islamic.daysInMonth(1446, month))).toEqual([30, 29, 30, 29]);
  });

  it('shifts every date by the adjustment', () => {
    const calculated = islamic.toDay({ year: 1446, month: 9, day: 1 })!;
    configureHijri({ adjustment: 1 });
    expect(islamic.toDay({ year: 1446, month: 9, day: 1 })).toBe(calculated + 1);
    expect(islamic.toParts(calculated + 1)).toEqual({ year: 1446, month: 9, day: 1 });
    expect(islamic.toParts(calculated)).toEqual({ year: 1446, month: 8, day: islamic.daysInMonth(1446, 8) });
  });

  it('follows announced month starts, and their neighbours take their length from them', () => {
    // Calculated: Shaban has 29 days, Ramadan 30. Officially Ramadan starts a day later.
    const calculated = islamic.toDay({ year: 1446, month: 9, day: 1 })!;
    configureHijri({ monthStarts: { '1446/09': isoFromDay(calculated + 1) } });
    expect(islamic.toParts(calculated)).toEqual({ year: 1446, month: 8, day: 30 });
    expect(islamic.toParts(calculated + 1)).toEqual({ year: 1446, month: 9, day: 1 });
    expect(islamic.daysInMonth(1446, 8)).toBe(30);
    expect(islamic.daysInMonth(1446, 9)).toBe(29);
    expect(islamic.toParts(calculated + 30)).toEqual({ year: 1446, month: 10, day: 1 });
    // A day earlier would leave Shaban 28 days long.
    expect(() => configureHijri({ monthStarts: { '1446/09': isoFromDay(calculated - 1) } })).toThrow(/1446\/8 would have 28 days/);
  });

  it('refuses settings that would make a month shorter than 29 or longer than 30 days, keeping the old settings', () => {
    configureHijri({ adjustment: 1 });
    const before = islamic.toDay({ year: 1446, month: 9, day: 1 });
    expect(() => configureHijri({ adjustment: 1, monthStarts: { '1446/09': '2025-02-20' } })).toThrow(RangeError);
    expect(() => configureHijri({ monthStarts: { '1446/13': '2025-03-01' } })).toThrow(RangeError);
    expect(() => configureHijri({ monthStarts: { '1446/09': '1446-09-01x' } })).toThrow(RangeError);
    expect(() => configureHijri({ adjustment: 0.5 })).toThrow(RangeError);
    expect(islamic.toDay({ year: 1446, month: 9, day: 1 })).toBe(before);
  });

  it('is registered by the ar locale, parses two-digit years in its own century, and names its months in each language', () => {
    setLocale(ar);
    setLocale(en);
    expect(getCalendar('islamic')).toBe(islamic);
    expect(isCalendarId('islamic')).toBe(true);
    expect(isCalendarId('julian')).toBe(false);
    expect(getCalendar('julian' as never)).toBe(gregorian);
    const ramadan = islamic.toDay({ year: 1446, month: 9, day: 1 })!;
    expect(parseDay('46/9/1', islamic)).toBe(ramadan);
    expect(formatDay(ramadan, islamic)).toBe('1446/09/01');
    expect(monthName(1446, 9, islamic, ar)).toBe('رمضان');
    expect(monthName(1446, 9, islamic, fa)).toBe('رمضان');
    expect(monthName(1446, 12, islamic, en)).toBe('Dhu al-Hijjah');
  });
});

describe('ar locale', () => {
  it('is right to left with Arabic digits and names, and translates every text', () => {
    expect([ar.dir, ar.digits, ar.firstDayOfWeek]).toEqual(['rtl', 'arab', 6]);
    expect(monthName(2024, 8, gregorian, ar)).toBe('أغسطس');
    expect(monthName(1403, 5, persian, ar)).toBe('مرداد');
    expect(weekdayNames(ar, 'long')[5]).toBe('الجمعة');
    for (const names of Object.values(ar.weekdayNames)) expect(names).toHaveLength(7);
    for (const names of Object.values(ar.monthNames ?? {})) expect(names).toHaveLength(12);
    expect(Object.keys(ar.text)).toEqual(Object.keys(en.text));
    expect(Object.entries(ar.text).filter(([key, value]) => value === en.text[key as keyof typeof en.text] && !['rowNumber', 'pathSeparator'].includes(key))).toEqual([]);
  });

  it('searches without diacritics and alef forms', () => {
    expect(normalizeArabic('إِسْلَام')).toBe(normalizeArabic('اسلام'));
    expect(normalizeArabic('مدرسة على')).toBe('مدرسه علي');
  });
});
