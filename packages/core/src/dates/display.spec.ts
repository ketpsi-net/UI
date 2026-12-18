import { fa } from '@ketpsi-net/ui-locale-fa';
import { en, setLocale } from '../locale/locale';
import { formatDate, formatRelativeTime, readDate } from './display';

afterEach(() => setLocale(en));

describe('readDate', () => {
  it('reads dates, epoch numbers, instants and local ISO texts', () => {
    expect(readDate('2024-08-02')).toEqual(new Date(2024, 7, 2));
    expect(readDate('2024-08-02T14:30')).toEqual(new Date(2024, 7, 2, 14, 30));
    expect(readDate('2024-08-02T10:00:00Z')!.getTime()).toBe(Date.UTC(2024, 7, 2, 10));
    expect(readDate('2024-08-02T10:00:00+03:30')!.getTime()).toBe(Date.UTC(2024, 7, 2, 6, 30));
    expect(readDate(0)!.getTime()).toBe(0);
    expect([readDate(null), readDate(''), readDate('nope'), readDate(new Date(NaN))]).toEqual([null, null, null, null]);
  });
});

describe('formatDate', () => {
  it('writes the date in the locale calendar and digits', () => {
    expect(formatDate('2024-08-02')).toBe('2024/08/02');
    expect(formatDate('2024-08-02', { month: 'long' })).toBe('2 August 2024');
    setLocale(fa);
    expect(formatDate('2024-08-02')).toBe('۱۴۰۳/۰۵/۱۲');
    expect(formatDate('2024-08-02T14:30', { time: true })).toBe('۱۴۰۳/۰۵/۱۲ ۱۴:۳۰');
    expect(formatDate('2024-08-02', { month: 'long' })).toBe('۱۲ مرداد ۱۴۰۳');
    expect(formatDate('2024-08-02', { calendar: 'gregory' })).toBe('۲۰۲۴/۰۸/۰۲');
    expect(formatDate(undefined)).toBe('');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date(2024, 7, 2, 12, 0);
  const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

  it('picks the unit and says it in the language', () => {
    expect(formatRelativeTime(at(0.5), { now })).toBe('now');
    expect(formatRelativeTime(at(-5), { now })).toBe('5 minutes ago');
    expect(formatRelativeTime(at(-180), { now })).toBe('3 hours ago');
    expect(formatRelativeTime(at(90), { now })).toBe('in 2 hours');
    expect(formatRelativeTime(new Date(2024, 7, 1, 20, 0), { now })).toBe('16 hours ago');
    expect(formatRelativeTime(new Date(2024, 6, 31, 23, 0), { now })).toBe('2 days ago'); // 37 hours, but two calendar days
    expect(formatRelativeTime(new Date(2024, 7, 1, 6, 0), { now })).toBe('yesterday');
    expect(formatRelativeTime(new Date(2024, 6, 30), { now })).toBe('3 days ago');
    expect(formatRelativeTime(new Date(2024, 6, 19), { now })).toBe('2 weeks ago');
    expect(formatRelativeTime(new Date(2023, 7, 2), { now })).toBe('last year');
  });

  it('uses Persian words and digits, and can switch to the date after some days', () => {
    setLocale(fa);
    expect(formatRelativeTime(at(-180), { now })).toBe('۳ ساعت پیش');
    expect(formatRelativeTime(new Date(2024, 6, 1), { now, absoluteAfterDays: 7 })).toBe('۱۴۰۳/۰۴/۱۱');
  });
});
