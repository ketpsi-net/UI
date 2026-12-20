import type { KpCalendar, KpCalendarId } from '../dates/calendar';
import { registerCalendar } from '../dates/get-calendar';
import type { KpPlugin } from '../plugins/ketpsi-ui';
import { isDigitSystem, type KpDigits, toLocalDigits } from '../text/digits';

/** User-facing texts used by the components. Apps can override any of them through their own locale. */
export interface KpText {
  readonly ok: string;
  readonly cancel: string;
  readonly yes: string;
  readonly no: string;
  readonly close: string;
  readonly search: string;
  readonly noResults: string;
  /** A lookup that searches on the server, before enough is typed. */
  readonly typeToSearch: string;
  readonly all: string;
  readonly loading: string;
  readonly loadFailed: string;
  /** Between the names of a tree lookup's ancestors in a chosen item's path (`kp-lookup` with `show-path`). Mirrored by the bidi algorithm in right-to-left text. */
  readonly pathSeparator: string;
  /** Accessible name of the toast region. */
  readonly notifications: string;
  readonly required: string;
  readonly invalid: string;
  /** `kp-mask`: some places of the pattern are still empty. */
  readonly maskIncomplete: string;
  /** `{min}` is replaced with the minimum length. */
  readonly tooShort: string;
  /** `{max}` is replaced with the maximum length. */
  readonly tooLong: string;
  /** `{min}` is replaced with the minimum value. */
  readonly rangeUnderflow: string;
  /** `{max}` is replaced with the maximum value. */
  readonly rangeOverflow: string;
  readonly patternMismatch: string;
  readonly typeMismatch: string;
  readonly badInput: string;
  /** A typed date that doesn't exist or can't be read. */
  readonly invalidDate: string;
  readonly chooseDate: string;
  readonly today: string;
  /** Quick picks of kp-date-range: the group's label and the ranges. */
  readonly datePresets: string;
  readonly thisWeek: string;
  readonly thisMonth: string;
  readonly lastMonth: string;
  readonly thisYear: string;
  /** Date-time inputs: the invalid-time message, the time row of the calendar and its fields, and the button that picks the current moment. */
  readonly invalidTime: string;
  readonly time: string;
  readonly hour: string;
  readonly minute: string;
  readonly second: string;
  readonly now: string;
  readonly previousMonth: string;
  readonly nextMonth: string;
  readonly previousYear: string;
  readonly nextYear: string;
  readonly breadcrumb: string;
  readonly pagination: string;
  readonly previousPage: string;
  readonly nextPage: string;
  /** `{page}` is replaced with the page number. */
  readonly page: string;
  /** Header of the row-number column. */
  readonly rowNumber: string;
  readonly selectRow: string;
  readonly selectAllRows: string;
  /** Header of a table's expand column, and the accessible name of its buttons. */
  readonly details: string;
  /** The drag handle of a reorderable table row, and its header's name. */
  readonly moveRow: string;
  /** Title of a disabled drag handle: the table is sorted or paged by the server. */
  readonly moveRowDisabled: string;
  readonly showDetails: string;
  /** Accessible name of a split button's menu button. */
  readonly moreActions: string;
  /** Accessible name of a password field's show/hide button (a toggle). */
  readonly showPassword: string;
  /** Accessible name of one star of `kp-rating`; `{value}` and `{max}` are replaced with its number and the star count. */
  readonly ratingStar: string;
  /** Accessible names of a range slider's two thumbs (`kp-range-slider`): the low end and the high end. */
  readonly rangeStart: string;
  readonly rangeEnd: string;
  /** A pick list's two lists. */
  /** Accessible name of a tag's remove button; `{tag}` is replaced with the tag. */
  readonly removeTag: string;
  /** A typed tag that doesn't match `pattern`; `{tag}` is replaced with it. */
  readonly tagInvalid: string;
  /** A tag typed past `max`; `{max}` is replaced with the limit. */
  readonly tagLimit: string;
  readonly pickListSource: string;
  readonly pickListTarget: string;
  /** Accessible name of a pick list's filter box; `{list}` is replaced with the list's title. */
  readonly filterList: string;
  readonly moveToTarget: string;
  readonly moveAllToTarget: string;
  readonly moveToSource: string;
  readonly moveAllToSource: string;
  readonly moveUp: string;
  readonly moveDown: string;
  readonly moveToTop: string;
  readonly moveToBottom: string;
  /** Accessible name of an order list's buttons. */
  readonly reorder: string;
  /** Announced after an order list's item moved; `{item}`, `{position}` and `{count}` are replaced. */
  readonly movedTo: string;
  /** Accessible name of a splitter's handle; `{position}` is replaced with its number (1 is the first handle). */
  readonly resizePane: string;
  readonly hideDetails: string;
  /** Accessible names of a tree table's button that shows or hides the rows under a row. */
  readonly expand: string;
  readonly collapse: string;
  /** Accessible name of a column's filter box; `{column}` is replaced with the column title. */
  readonly filterColumn: string;
  readonly noRows: string;
  readonly rowsPerPage: string;
  /** `{from}`, `{to}` and `{total}` are replaced with row numbers. */
  readonly rowRange: string;
  readonly columns: string;
  /** Restores the columns a table definition shows by default. */
  readonly resetColumns: string;
  readonly exportExcel: string;
  readonly removeRowsConfirm: string;
  readonly total: string;
  /** Accessible name of a column's resize handle; `{column}` is replaced with the column title. */
  readonly resizeColumn: string;
  /** The choose button of a file input, for one file and for several. */
  readonly chooseFile: string;
  readonly chooseFiles: string;
  /** Shown in an empty file input, for one file and for several. */
  readonly dropFile: string;
  readonly dropFiles: string;
  /** Accessible name of a chosen file's remove button; `{name}` is replaced with the file name. */
  readonly removeFile: string;
  /** `{name}` is replaced with the file name. */
  readonly fileTypeNotAllowed: string;
  /** `{name}` is replaced with the file name and `{max}` with the largest allowed size. */
  readonly fileTooLarge: string;
  /** `{max}` is replaced with the most files allowed. */
  readonly tooManyFiles: string;
  /** `kp-file upload`: the field's error while a file is still uploading. */
  readonly uploadWaiting: string;
  /** `kp-file upload`: the field's error while a file failed to upload, and the chip's message when the uploader gave none. */
  readonly uploadFailed: string;
  /** Accessible name of the retry button of a failed upload; `{name}` is replaced with the file name. */
  readonly retryUpload: string;
  /** Accessible name of the remove button of a file that is uploading (it cancels); `{name}` is replaced with the file name. */
  readonly cancelUpload: string;
  /** Announced when a file finished uploading; `{name}` is replaced with the file name. */
  readonly fileUploaded: string;
  /** `kp-app-shell`: the accessible names of the navigation toggle (when it has no text) and of the rail collapse button. */
  readonly openNavigation: string;
  readonly collapseNavigation: string;
  readonly expandNavigation: string;
  /** `kp-filter-bar`: the narrow-screen button and the panel, the buttons, the saved-filter row and the name input. */
  readonly filters: string;
  readonly applyFilter: string;
  readonly clearFilter: string;
  readonly savedFilters: string;
  readonly saveFilter: string;
  readonly filterName: string;
  readonly save: string;
  readonly removeSavedFilter: string;
  /** `kp-flow` (@ketpsi/ui-flow): its role description, zoom buttons, port handles and announcements. `{from}`, `{to}`, `{port}` and `{node}` are replaced with names. */
  readonly flowDiagram: string;
  readonly zoomIn: string;
  readonly zoomOut: string;
  readonly fitToView: string;
  readonly flowConnect: string;
  readonly flowInput: string;
  readonly flowConnection: string;
  readonly flowConnected: string;
  readonly flowDisconnected: string;
  /** The "+" after an open port: `{port}`. */
  readonly flowAddAfter: string;
  /** The connection tools. */
  readonly flowInsert: string;
  readonly flowRemoveConnection: string;
  /** `pre[kp-code]` (@ketpsi/ui-code): its copy button, and what it says once copied. */
  readonly codeCopy: string;
  readonly codeCopied: string;
}

export interface KpLocale {
  /** BCP 47 code, e.g. `en-US` or `fa-IR`. Used for `Intl` formatting and the document's `lang`. */
  readonly code: string;
  readonly dir: 'rtl' | 'ltr';
  /** The digits shown: an `Intl` numbering system such as `latn` (0-9), `arabext` (Persian ۰-۹) or `arab` (٠-٩). */
  readonly digits: KpDigits;
  /** The calendar dates are typed and shown in; an input can choose another with its `calendar` attribute. */
  readonly calendar: KpCalendarId;
  /** First column of the calendar: 0 = Sunday … 6 = Saturday. */
  readonly firstDayOfWeek: number;
  /**
   * Month names by calendar id, in this language. They win over the calendar's own `monthNames`, so a locale can
   * name the months of calendars it doesn't bring (Gregorian months in Persian, say).
   */
  readonly monthNames?: Readonly<Record<KpCalendarId, readonly string[]>> | undefined;
  /** Weekday names starting with Sunday: `long` for labels, `short`, and `narrow` for calendar column heads. */
  readonly weekdayNames: { readonly long: readonly string[]; readonly short: readonly string[]; readonly narrow: readonly string[] };
  /** How numbers are typed: the decimal mark `kp-number` shows, and other characters typed as one. Default `.`. */
  readonly number?: { readonly decimalSeparator?: string | undefined; readonly decimalInputs?: readonly string[] | undefined } | undefined;
  /** Extra search rules of the language, applied by `normalizeSearch` (e.g. Arabic ي and Persian ی match). */
  readonly normalizeSearch?: ((text: string) => string) | undefined;
  /** Calendars the locale brings; they are registered with the locale. */
  readonly calendars?: readonly KpCalendar[] | undefined;
  readonly text: KpText;
}

/** What `defineLocale` needs: the code and the texts it translates. The rest comes from `Intl` or English. */
export interface KpLocaleDefinition extends Partial<Omit<KpLocale, 'code' | 'text'>> {
  readonly code: string;
  /** Texts not given fall back to English. */
  readonly text?: Partial<KpText> | undefined;
}

const SUNDAY = Date.UTC(1970, 0, 4);

function intlDefaults(code: string): Pick<KpLocale, 'dir' | 'digits' | 'firstDayOfWeek' | 'weekdayNames'> {
  let dir: 'rtl' | 'ltr' = 'ltr';
  let firstDayOfWeek = 0;
  try {
    const locale = new Intl.Locale(code) as Intl.Locale & {
      getTextInfo?(): { direction?: string };
      textInfo?: { direction?: string };
      getWeekInfo?(): { firstDay?: number };
      weekInfo?: { firstDay?: number };
    };
    if ((locale.getTextInfo?.() ?? locale.textInfo)?.direction === 'rtl') dir = 'rtl';
    const firstDay = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
    if (firstDay) firstDayOfWeek = firstDay % 7;
  } catch {
    // Not a valid code: the plain defaults.
  }
  let digits: KpDigits = 'latn';
  try {
    digits = new Intl.NumberFormat(code).resolvedOptions().numberingSystem;
  } catch {
    // Keeps Latin.
  }
  const names = (weekday: 'long' | 'short' | 'narrow') => {
    try {
      const format = new Intl.DateTimeFormat(code, { weekday, timeZone: 'UTC' });
      return Array.from({ length: 7 }, (_, index) => format.format(SUNDAY + index * 86_400_000));
    } catch {
      return ['1', '2', '3', '4', '5', '6', '7'];
    }
  };
  return { dir, digits, firstDayOfWeek, weekdayNames: { long: names('long'), short: names('short'), narrow: names('narrow') } };
}

/**
 * Defines a locale, which is also a plugin: `KetPsiUI.use(locale)` registers it (and its calendars) for switching,
 * and `KetPsiUI.locale = locale` makes it active. Only `code` is required: direction, digits, first day of the week
 * and weekday names come from the browser's `Intl` for that code, the calendar defaults to Gregorian, and any text
 * not given is English. Packages such as `@ketpsi/ui-locale-fa` are built with it, and so can an app's own locale.
 *
 * ```ts
 * export const de = defineLocale({ code: 'de-DE', text: { ok: 'OK', cancel: 'Abbrechen', yes: 'Ja', no: 'Nein' } });
 * ```
 */
export function defineLocale(definition: KpLocaleDefinition): KpLocale & KpPlugin {
  let defaults: ReturnType<typeof intlDefaults> | undefined;
  const intl = () => (defaults ??= intlDefaults(definition.code));
  const locale: KpLocale & KpPlugin = {
    code: definition.code,
    dir: definition.dir ?? intl().dir,
    digits: definition.digits ?? intl().digits,
    calendar: definition.calendar ?? 'gregory',
    firstDayOfWeek: definition.firstDayOfWeek ?? intl().firstDayOfWeek,
    weekdayNames: definition.weekdayNames ?? intl().weekdayNames,
    monthNames: definition.monthNames,
    number: definition.number,
    normalizeSearch: definition.normalizeSearch,
    calendars: definition.calendars,
    text: { ...englishText, ...definition.text },
    name: `locale:${definition.code}`,
    install() {
      registerLocale(locale);
    },
  };
  // A locale's calendars work as soon as it exists, even before it is registered or active.
  for (const calendar of locale.calendars ?? []) registerCalendar(calendar);
  return locale;
}

/** The English texts, used for any text a locale leaves out. */
const englishText: KpText = {
  ok: 'OK',
  cancel: 'Cancel',
  yes: 'Yes',
  no: 'No',
  close: 'Close',
  search: 'Search',
  noResults: 'No results',
  typeToSearch: 'Type to search',
  all: 'All',
  loading: 'Loading…',
  loadFailed: "Couldn't load the items",
  pathSeparator: ' › ',
  notifications: 'Notifications',
  required: 'This field is required',
  invalid: 'This value is not valid',
  maskIncomplete: 'Enter the whole value',
  tooShort: 'Enter at least {min} characters',
  tooLong: 'Enter at most {max} characters',
  rangeUnderflow: 'The value must be at least {min}',
  rangeOverflow: 'The value must be at most {max}',
  patternMismatch: 'The format is not valid',
  typeMismatch: 'The format is not valid',
  badInput: 'Enter a valid number',
  invalidDate: 'Enter a valid date',
  chooseDate: 'Choose a date',
  today: 'Today',
  datePresets: 'Quick ranges',
  thisWeek: 'This week',
  thisMonth: 'This month',
  lastMonth: 'Last month',
  thisYear: 'This year',
  invalidTime: 'Enter a valid time',
  time: 'Time',
  hour: 'Hour',
  minute: 'Minute',
  second: 'Second',
  now: 'Now',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  breadcrumb: 'Breadcrumb',
  pagination: 'Pagination',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  page: 'Page {page}',
  rowNumber: '#',
  selectRow: 'Select row',
  selectAllRows: 'Select all rows',
  details: 'Details',
  moveRow: 'Move row',
  moveRowDisabled: 'Rows cannot be reordered while the table is sorted or paged by the server',
  showDetails: 'Show details',
  moreActions: 'More actions',
  showPassword: 'Show password',
  ratingStar: '{value} of {max}',
  rangeStart: 'Minimum',
  rangeEnd: 'Maximum',
  removeTag: 'Remove {tag}',
  tagInvalid: '"{tag}" is not valid',
  tagLimit: 'At most {max} items',
  pickListSource: 'Available',
  pickListTarget: 'Selected',
  filterList: 'Search {list}',
  moveToTarget: 'Add',
  moveAllToTarget: 'Add all',
  moveToSource: 'Remove',
  moveAllToSource: 'Remove all',
  moveUp: 'Move up',
  moveDown: 'Move down',
  moveToTop: 'Move to top',
  moveToBottom: 'Move to bottom',
  reorder: 'Reorder',
  movedTo: '{item}: {position} of {count}',
  resizePane: 'Resize panes {position}',
  hideDetails: 'Hide details',
  expand: 'Expand',
  collapse: 'Collapse',
  filterColumn: 'Filter {column}',
  noRows: 'No records',
  rowsPerPage: 'Rows per page',
  rowRange: '{from}–{to} of {total}',
  columns: 'Columns',
  resetColumns: 'Reset columns',
  exportExcel: 'Export to Excel',
  removeRowsConfirm: 'Remove the selected rows?',
  total: 'Total',
  resizeColumn: 'Resize {column}',
  chooseFile: 'Choose file',
  chooseFiles: 'Choose files',
  dropFile: 'or drop a file here',
  dropFiles: 'or drop files here',
  removeFile: 'Remove {name}',
  fileTypeNotAllowed: '{name} is not an allowed file type',
  fileTooLarge: '{name} is larger than {max}',
  tooManyFiles: 'Choose at most {max} files',
  uploadWaiting: 'Wait for the upload to finish',
  uploadFailed: 'An upload failed',
  retryUpload: 'Retry {name}',
  cancelUpload: 'Cancel upload of {name}',
  fileUploaded: '{name} uploaded',
  openNavigation: 'Open menu',
  collapseNavigation: 'Collapse menu',
  expandNavigation: 'Expand menu',
  filters: 'Filters',
  applyFilter: 'Apply',
  clearFilter: 'Clear',
  savedFilters: 'Saved filters',
  saveFilter: 'Save filter',
  filterName: 'Filter name',
  save: 'Save',
  removeSavedFilter: 'Remove filter {name}',
  flowDiagram: 'flow diagram',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fitToView: 'Fit to view',
  flowConnect: 'Connect {port}',
  flowInput: 'Input of {node}',
  flowConnection: '{from} to {to}',
  flowConnected: 'Connected {from} to {to}',
  flowDisconnected: 'Removed the connection {from} to {to}',
  flowAddAfter: 'Add a step after {port}',
  flowInsert: 'Insert a step',
  flowRemoveConnection: 'Remove the connection',
  codeCopy: 'Copy code',
  codeCopied: 'Copied',
};

export const en: KpLocale & KpPlugin = defineLocale({
  code: 'en-US',
  dir: 'ltr',
  digits: 'latn',
  calendar: 'gregory',
  firstDayOfWeek: 0,
  weekdayNames: {
    long: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    narrow: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  },
  text: englishText,
});

const events = new EventTarget();
let current: KpLocale = en;

export function getLocale(): KpLocale {
  return current;
}

const locales = new Map<string, KpLocale>([[en.code, en]]);

/** Registers a locale by its code, with the calendars it brings, so `setLocale(code)` and language pickers find it. */
export function registerLocale(locale: KpLocale): void {
  locales.set(locale.code, locale);
  for (const calendar of locale.calendars ?? []) registerCalendar(calendar);
}

/** The registered locales, in the order they were registered (English first). */
export function getLocales(): readonly KpLocale[] {
  return [...locales.values()];
}

/** A registered locale by code: the exact code (`fa-IR`), else the first with the same language (`fa`). */
export function findLocale(code: string): KpLocale | undefined {
  const language = code.split('-')[0]!.toLowerCase();
  return locales.get(code) ?? [...locales.values()].find(locale => locale.code.split('-')[0]!.toLowerCase() === language);
}

/**
 * Sets the active locale (registering it and its calendars) and notifies listeners. A code picks a registered
 * locale; an unknown code is ignored with a warning. It doesn't touch the document; see `applyLocaleToDocument`.
 */
export function setLocale(locale: KpLocale | string): void {
  const next = typeof locale === 'string' ? findLocale(locale) : locale;
  if (!next) {
    console.warn(`KetPsi.UI: no locale is registered for "${String(locale)}".`);
    return;
  }
  if (!locales.has(next.code) || locales.get(next.code) !== next) registerLocale(next);
  if (next === current) return;
  current = next;
  events.dispatchEvent(new Event('change'));
}

/** Calls `listener` with the new locale after each `setLocale`. Stops when `signal` aborts. */
export function onLocaleChange(listener: (locale: KpLocale) => void, signal?: AbortSignal): void {
  events.addEventListener('change', () => listener(current), signal ? { signal } : undefined);
}

/**
 * Replaces `{name}` placeholders in a locale text. Numbers are written with the locale's digits.
 *
 * `formatText(en.text.tooShort, { min: 3 })` → `Enter at least 3 characters`
 */
export function formatText(template: string, values: Readonly<Record<string, string | number>>, locale: KpLocale = current): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    if (value === undefined) return match;
    return typeof value === 'number' ? toLocalDigits(String(value), locale.digits) : value;
  });
}

/**
 * The digits an element shows: the `digits` attribute of the element or its nearest ancestor that has one (any
 * `Intl` numbering system, such as `latn`, `arabext` or `arab`; `locale` means the locale's), else the active
 * locale's digits. So digits follow the locale
 * everywhere, `<html digits="latn">` keeps Latin digits in the whole page, and `digits="latn"` on one input (a
 * Gregorian date, a code) keeps them there only.
 */
export function digitsFor(element: Element | null, locale: KpLocale = current): KpDigits {
  const wanted = element?.closest('[digits]')?.getAttribute('digits');
  return wanted && wanted !== 'locale' && isDigitSystem(wanted) ? wanted : locale.digits;
}

/**
 * Marks a control whose shown digits are not necessarily Latin (set by `kp-field` on a plain text input): its form
 * value (`getFormValue`, the submitted `FormData`, framework adapters) is read with Latin digits.
 */
export const LOCAL_DIGITS_ATTRIBUTE = 'data-kp-local-digits';

/** Sets `lang` and `dir` on the root element to match the locale. */
export function applyLocaleToDocument(locale: KpLocale = current, doc: Document = document): void {
  doc.documentElement.lang = locale.code;
  doc.documentElement.dir = locale.dir;
}
