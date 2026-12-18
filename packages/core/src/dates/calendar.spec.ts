import { en } from '../locale/locale';
import { addMonths, dayFromIso, gregorian, isoFromDay, weekday } from './calendar';
import { getCalendar, isCalendarId, registerCalendar } from './get-calendar';
import { dateTimeFromIso, formatDay, formatDayForDisplay, formatTime, isoFromDateTime, monthName, parseDay, parseTime, weekdayNames } from './format';

const day = (iso: string) => dayFromIso(iso)!;

describe('calendars', () => {
  it('knows month lengths and rejects dates that do not exist', () => {
    expect(gregorian.daysInMonth(2024, 2)).toBe(29);
    expect(gregorian.daysInMonth(1900, 2)).toBe(28);
    expect(gregorian.toDay({ year: 2023, month: 2, day: 29 })).toBeNull();
    expect(dayFromIso('2024-13-01')).toBeNull();
    expect(dayFromIso('nope')).toBeNull();
  });

  it('computes weekdays and adds months', () => {
    expect(weekday(day('2000-01-01'))).toBe(6); // Saturday
    expect(isoFromDay(addMonths(day('2024-01-31'), 1, gregorian))).toBe('2024-02-29');
  });
});

describe('date text', () => {
  it('formats and parses Gregorian dates', () => {
    const d = day('2024-08-02');
    expect(formatDay(d, gregorian)).toBe('2024/08/02');
    expect(formatDayForDisplay(d, en)).toBe('2024/08/02');
    expect(parseDay('2024/8/2', gregorian)).toBe(d);
    expect(parseDay('۲۰۲۴/۸/۲', gregorian)).toBe(d);
  });

  it('names months from the locale, then the calendar in the language, then English, then numbers', () => {
    const lunar = { ...gregorian, id: 'test-lunar', monthNames: { en: ['One'], de: ['Eins'] } };
    expect(monthName(2024, 8, gregorian, en)).toBe('August');
    expect(monthName(1, 1, lunar, { ...en, code: 'de-DE' })).toBe('Eins');
    expect(monthName(1, 1, lunar, { ...en, code: 'it-IT' })).toBe('One');
    expect(monthName(1, 1, lunar, { ...en, monthNames: { 'test-lunar': ['Own'] } })).toBe('Own');
    expect(monthName(1, 2, lunar, { ...en, digits: 'arab' })).toBe('٢');
    expect(weekdayNames(en)[0]).toBe('Sun');
  });
});

describe('calendar registry', () => {
  it('has Gregorian, falls back to it, and registers more', () => {
    expect(getCalendar('gregory')).toBe(gregorian);
    expect(getCalendar('nothing')).toBe(gregorian);
    expect(isCalendarId('test-solar')).toBe(false);
    const solar = { ...gregorian, id: 'test-solar' };
    registerCalendar(solar);
    expect(getCalendar('test-solar')).toBe(solar);
    expect(isCalendarId('test-solar')).toBe(true);
  });
});

describe('time text', () => {
  it('writes and reads 24-hour times', () => {
    expect(formatTime(14 * 3600 + 30 * 60)).toBe('14:30');
    expect(formatTime(9 * 3600 + 5 * 60 + 7, 'seconds')).toBe('09:05:07');
    expect(parseTime('14:30')).toBe(14 * 3600 + 30 * 60);
    expect(parseTime('۱۴:۳۰:۰۵')).toBe(14 * 3600 + 30 * 60 + 5);
    expect(parseTime('930')).toBe(9 * 3600 + 30 * 60);
    expect(parseTime('9')).toBe(9 * 3600);
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('12:60')).toBeNull();
    expect(parseTime('noon')).toBeNull();
  });

  it('reads and writes local ISO date-times', () => {
    const day = dayFromIso('2024-08-02')!;
    expect(dateTimeFromIso('2024-08-02')).toEqual({ day, seconds: 0 });
    expect(dateTimeFromIso('2024-08-02T14:30')).toEqual({ day, seconds: 52200 });
    expect(dateTimeFromIso('2024-08-02 14:30:05.123')).toEqual({ day, seconds: 52205 });
    expect(dateTimeFromIso('2024-08-02T25:00')).toBeNull();
    expect(isoFromDateTime({ day, seconds: 52205 })).toBe('2024-08-02T14:30');
    expect(isoFromDateTime({ day, seconds: 52205 }, 'seconds')).toBe('2024-08-02T14:30:05');
  });
});
