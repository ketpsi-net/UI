import { dayFromDate, dayFromIso } from '../dates/calendar';
import { getCalendar } from '../dates/get-calendar';
import { parseDay } from '../dates/format';
import { getLocale, type KpLocale } from '../locale/locale';
import { toLatinDigits, toLocalDigits } from '../text/digits';
import { normalizeSearch } from '../text/normalize-search';
import { columnValue, type KpColumn, type KpColumnNumberFormat, type KpColumnTotal, type KpFilter, type KpFilterOperator, type KpSort } from './table';

/** A column with its id, as the query functions take it. */
export interface KpQueryColumn<T> {
  readonly id: string;
  readonly column: KpColumn<T>;
}

/** Text of a value as the user sees it; used to filter lookup and formatted columns. Default: `String(value)`. */
export type KpDisplayText<T> = (column: KpColumn<T>, row: T) => string;

/** The filter operator a column uses when its definition gives none. */
export function defaultFilterOperator(column: KpColumn<unknown>): KpFilterOperator {
  const type = column.type ?? 'text';
  return type === 'text' || type === 'lookup' ? 'contains' : 'equal';
}

/** The column's filter operator: the one its `filter` names, else the type's default. */
export function filterOperatorOf(column: KpColumn<unknown>): KpFilterOperator {
  return typeof column.filter === 'string' ? column.filter : defaultFilterOperator(column);
}

/**
 * Reads filter text for a column: Persian digits become Latin, a number column gets a number (separators removed),
 * a date column an ISO date read in the locale's calendar, a boolean column `true`/`false`. Returns `null` when the
 * text is empty or can't be read for the type (such a filter is ignored).
 */
export function parseFilter(id: string, column: KpColumn<unknown>, text: string, locale: KpLocale = getLocale()): KpFilter | null {
  const typed = toLatinDigits(text).trim();
  if (typed === '') return null;
  const operator = filterOperatorOf(column);
  let value: unknown = typed;
  switch (column.type ?? 'text') {
    case 'number': {
      const number = Number(typed.replace(/[,\s٬]/g, '').replace(/[٫/]/g, '.'));
      if (!Number.isFinite(number)) return null;
      value = number;
      break;
    }
    case 'date': {
      const day = parseDay(typed, getCalendar(locale.calendar));
      if (day === null) return null;
      value = day;
      break;
    }
    case 'boolean':
      if (typed !== 'true' && typed !== 'false') return null;
      value = typed === 'true';
      break;
    default:
  }
  return { column: id, operator, text: typed, value };
}

/** Keeps the rows that match every filter. */
export function filterRows<T>(rows: readonly T[], columns: readonly KpQueryColumn<T>[], filters: readonly KpFilter[], display?: KpDisplayText<T>): T[] {
  const active = filters
    .map(filter => ({ filter, column: columns.find(entry => entry.id === filter.column)?.column }))
    .filter((entry): entry is { filter: KpFilter; column: KpColumn<T> } => entry.column !== undefined);
  if (!active.length) return [...rows];
  return rows.filter(row => active.every(({ filter, column }) => matches(column, filter, row, display)));
}

function matches<T>(column: KpColumn<T>, filter: KpFilter, row: T, display?: KpDisplayText<T>): boolean {
  const type = column.type ?? 'text';
  if (type === 'number' || type === 'date' || type === 'boolean') {
    const value = comparable(column, columnValue(column, row));
    if (value === null) return filter.operator === 'notEqual';
    return compareWith(filter.operator, compare(value, filter.value as number | boolean));
  }
  // Text and lookups: match what the user sees, with Persian/Arabic letters and digits made equal.
  const text = normalizeSearch(display ? display(column, row) : stringOf(columnValue(column, row)));
  const wanted = normalizeSearch(filter.text);
  switch (filter.operator) {
    case 'contains':
      return text.includes(wanted);
    case 'startsWith':
      return text.startsWith(wanted);
    case 'endsWith':
      return text.endsWith(wanted);
    case 'notEqual':
      return text !== wanted;
    case 'equal':
      return text === wanted;
    default:
      return compareWith(filter.operator, text.localeCompare(wanted));
  }
}

function compareWith(operator: KpFilterOperator, order: number): boolean {
  switch (operator) {
    case 'notEqual':
      return order !== 0;
    case 'greaterThan':
      return order > 0;
    case 'greaterThanOrEqual':
      return order >= 0;
    case 'lessThan':
      return order < 0;
    case 'lessThanOrEqual':
      return order <= 0;
    default:
      return order === 0;
  }
}

/**
 * Sorts rows by each sort in turn. Empty values go last in both directions; text is compared with the locale's
 * collation (so Persian sorts correctly), numbers and dates by value. The sort is stable.
 */
export function sortRows<T>(
  rows: readonly T[],
  columns: readonly KpQueryColumn<T>[],
  sort: readonly KpSort[],
  display?: KpDisplayText<T>,
  locale: KpLocale = getLocale(),
): T[] {
  const keys = sort
    .map(entry => ({ entry, column: columns.find(item => item.id === entry.column)?.column }))
    .filter((key): key is { entry: KpSort; column: KpColumn<T> } => key.column !== undefined);
  if (!keys.length) return [...rows];
  const collator = new Intl.Collator(locale.code, { numeric: true, sensitivity: 'base' });
  const sortValue = (column: KpColumn<T>, row: T): number | boolean | string | null => {
    const type = column.type ?? 'text';
    if (type === 'number' || type === 'date' || type === 'boolean') return comparable(column, columnValue(column, row));
    const text = display ? display(column, row) : stringOf(columnValue(column, row));
    return text === '' ? null : text;
  };
  return rows
    .map((row, index) => ({ row, index, values: keys.map(key => sortValue(key.column, row)) }))
    .sort((a, b) => {
      for (let position = 0; position < keys.length; position += 1) {
        const left = a.values[position]!;
        const right = b.values[position]!;
        if (left === right) continue;
        if (left === null) return 1;
        if (right === null) return -1;
        const order = typeof left === 'string' ? collator.compare(left, right as string) : compare(left, right as number | boolean);
        if (order !== 0) return keys[position]!.entry.direction === 'descending' ? -order : order;
      }
      return a.index - b.index;
    })
    .map(entry => entry.row);
}

/** A column's total over `rows`, or `undefined` when it has none. Empty values are skipped. */
export function columnTotal<T>(column: KpColumn<T>, rows: readonly T[]): unknown {
  const total: KpColumnTotal<T> | undefined = column.total;
  if (total === undefined) return undefined;
  if (typeof total === 'function') return total(rows);
  if (total === 'count') return rows.length;
  const numbers = rows.map(row => toNumber(columnValue(column, row))).filter((value): value is number => value !== null);
  switch (total) {
    case 'sum':
      return roundSum(numbers);
    case 'average':
      return numbers.length ? roundSum(numbers) / numbers.length : null;
    case 'min':
      return numbers.length ? Math.min(...numbers) : null;
    case 'max':
      return numbers.length ? Math.max(...numbers) : null;
    default:
      return undefined;
  }
}

/** Adds in a way that keeps money sums like 0.1 + 0.2 at 0.3. */
function roundSum(numbers: readonly number[]): number {
  const decimals = Math.min(10, Math.max(0, ...numbers.map(value => (String(value).split('.')[1] ?? '').length)));
  const factor = 10 ** decimals;
  return numbers.reduce((sum, value) => sum + Math.round(value * factor), 0) / factor;
}

/**
 * Formats a number for a cell: thousands grouped with `,` (unless `grouping: false`), `precision` decimals after the
 * locale's decimal separator (`.` unless the locale sets `number.decimalSeparator`), then the locale's digits, the
 * same way the kp-number input shows it.
 */
export function formatColumnNumber(value: number, format: KpColumnNumberFormat = {}, locale: KpLocale = getLocale()): string {
  const fixed = format.precision === undefined ? String(value) : value.toFixed(format.precision);
  const negative = fixed.startsWith('-');
  const [integer = '', fraction] = (negative ? fixed.slice(1) : fixed).split('.');
  const grouped = format.grouping === false ? integer : integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const text = `${negative ? '-' : ''}${grouped}${fraction ? `${locale.number?.decimalSeparator ?? '.'}${fraction}` : ''}`;
  return toLocalDigits(text, locale.digits);
}

/** A number, day number or boolean for comparing; `null` when empty or unreadable. */
export function comparable<T>(column: KpColumn<T>, value: unknown): number | boolean | null {
  if (value === null || value === undefined || value === '') return null;
  switch (column.type ?? 'text') {
    case 'number':
      return toNumber(value);
    case 'date':
      if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : dayFromDate(value);
      return typeof value === 'number' ? value : dayFromIso(String(value).slice(0, 10));
    case 'boolean':
      return Boolean(value);
    default:
      return null;
  }
}

function compare(left: number | boolean, right: number | boolean): number {
  return Number(left) - Number(right);
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function stringOf(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}
