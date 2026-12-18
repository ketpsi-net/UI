import { gregorian, type KpCalendar, type KpCalendarId } from './calendar';

const calendars = new Map<KpCalendarId, KpCalendar>([[gregorian.id, gregorian]]);

/**
 * Registers a calendar under its `id`, so `getCalendar(id)`, a locale's `calendar` and `calendar="id"` on a date input
 * find it. Locales register the calendars they bring; `KetPsiUI.calendar(calendar)` registers one on its own.
 */
export function registerCalendar(calendar: KpCalendar): void {
  calendars.set(calendar.id, calendar);
}

/** The calendar with this id; Gregorian for an id nothing registered. */
export function getCalendar(id: KpCalendarId): KpCalendar {
  return calendars.get(id) ?? gregorian;
}

/** Whether `value` names a registered calendar (for attributes such as `calendar="persian"`). */
export function isCalendarId(value: unknown): value is KpCalendarId {
  return typeof value === 'string' && calendars.has(value);
}

/** The registered calendars, Gregorian first. */
export function getCalendars(): readonly KpCalendar[] {
  return [...calendars.values()];
}
