import { addMonths, dayFromIso, en, formatDay, formatDayForDisplay, getCalendar, isCalendarId, isoFromDay, monthName, parseDay, setLocale, weekdayNames } from '@ketpsi-net/ui-core';
import { fa, normalizePersian } from './fa';
import { persian } from './persian-calendar';

const day = (iso: string) => dayFromIso(iso)!;

describe('persian calendar', () => {
  it.each([
    ['2024-03-20', { year: 1403, month: 1, day: 1 }],
    ['2024-08-02', { year: 1403, month: 5, day: 12 }],
    ['2025-03-20', { year: 1403, month: 12, day: 30 }], // 1403 is a leap year
    ['2025-03-21', { year: 1404, month: 1, day: 1 }],
    ['1979-02-11', { year: 1357, month: 11, day: 22 }],
    ['2000-01-01', { year: 1378, month: 10, day: 11 }],
  ])('converts %s to and from the Persian calendar', (iso, parts) => {
    expect(persian.toParts(day(iso))).toEqual(parts);
    expect(isoFromDay(persian.toDay(parts)!)).toBe(iso);
  });

  it('knows month lengths, rejects dates that do not exist and adds months', () => {
    expect(persian.daysInMonth(1403, 12)).toBe(30);
    expect(persian.daysInMonth(1404, 12)).toBe(29);
    expect(persian.daysInMonth(1404, 7)).toBe(30);
    expect(persian.toDay({ year: 1404, month: 12, day: 30 })).toBeNull();
    expect(persian.toParts(addMonths(persian.toDay({ year: 1403, month: 6, day: 31 })!, 1, persian))).toEqual({ year: 1403, month: 7, day: 30 });
    expect(persian.toParts(addMonths(persian.toDay({ year: 1403, month: 1, day: 5 })!, -1, persian))).toEqual({ year: 1402, month: 12, day: 5 });
  });

  it('formats and parses Persian dates', () => {
    const d = day('2024-08-02');
    expect(formatDay(d, persian)).toBe('1403/05/12');
    expect(formatDayForDisplay(d, fa)).toBe('۱۴۰۳/۰۵/۱۲');
    for (const text of ['1403/5/12', '1403-05-12', '۱۴۰۳/۰۵/۱۲', '14030512', '03/5/12']) expect(parseDay(text, persian)).toBe(d);
    expect(parseDay('1404/12/30', persian)).toBeNull();
    expect(parseDay('12/5', persian)).toBeNull();
    expect(parseDay('', persian)).toBeNull();
  });
});

describe('fa locale', () => {
  afterEach(() => setLocale(en));

  it('registers the Persian calendar and names months and weekdays in Persian, and in English for en', () => {
    setLocale(fa);
    expect(isCalendarId('persian')).toBe(true);
    expect(getCalendar('persian')).toBe(persian);
    expect(monthName(1403, 5, persian, fa)).toBe('مرداد');
    expect(monthName(1403, 5, persian, en)).toBe('Mordad');
    expect(monthName(2024, 8, getCalendar('gregory'), fa)).toBe('اوت');
    expect(weekdayNames(fa, 'narrow')).toEqual(['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش']);
    expect(fa.firstDayOfWeek).toBe(6);
  });

  it('translates every text and matches Arabic letters and half spaces in search', () => {
    expect(Object.keys(fa.text)).toEqual(Object.keys(en.text));
    expect(Object.entries(fa.text).filter(([key, value]) => value === en.text[key as keyof typeof en.text] && !['rowNumber', 'pathSeparator'].includes(key))).toEqual([]);
    expect(normalizePersian('كد علي')).toBe('کد علی');
    expect(normalizePersian('صندوق\u200cها')).toBe('صندوق ها');
  });
});
