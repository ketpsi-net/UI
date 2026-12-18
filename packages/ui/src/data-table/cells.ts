import {
  comparable,
  formatColumnNumber,
  formatDayForDisplay,
  getBehaviors,
  getCalendar,
  getLocale,
  isoFromDay,
  type KpColumn,
  type KpDigits,
  type KpLocale,
  toLocalDigits,
  upgrade,
} from '@ketpsi-net/ui-core';

/** Display text of lookup values, by lookup name, then by `String(value)`. */
export type LookupTexts = ReadonlyMap<string, ReadonlyMap<string, string>>;

/**
 * The text a cell shows (and the Excel export writes for text cells): `format` when the column has one, otherwise by
 * type: grouped numbers and dates in the locale's digits and calendar, the lookup item's display text, yes/no.
 */
export function cellText<T>(column: KpColumn<T>, value: unknown, row: T, lookups: LookupTexts, locale: KpLocale = getLocale()): string {
  if (column.format) return column.format(value, row);
  if (value === null || value === undefined || value === '') return '';
  switch (column.type ?? 'text') {
    case 'number': {
      const number = comparable(column, value);
      return typeof number === 'number' ? formatColumnNumber(number, column.number, locale) : String(value);
    }
    case 'date': {
      const day = comparable(column, value);
      return typeof day === 'number' ? formatDayForDisplay(day, locale, getCalendar(locale.calendar)) : String(value);
    }
    case 'boolean':
      return value ? locale.text.yes : locale.text.no;
    case 'lookup':
      return (column.lookup && lookups.get(column.lookup)?.get(String(value))) ?? String(value);
    default:
      return String(value);
  }
}

/** The value written to Excel: numbers stay numbers, dates become text in the locale's calendar. */
export function sheetValue<T>(column: KpColumn<T>, value: unknown, row: T, lookups: LookupTexts): string | number | boolean | null {
  if (!column.format && (column.type === 'number' || column.type === 'boolean')) {
    const typed = comparable(column, value);
    return typed;
  }
  const text = cellText(column, value, row, lookups);
  return text === '' ? null : text;
}

/**
 * Fills a body cell for a value. Booleans get a checkbox (so its state is read out); others get text, with every digit
 * in `digits` (also digits inside text data, such as `Branch 1`); the data itself is not changed.
 */
export function renderCell<T>(
  cell: HTMLTableCellElement,
  column: KpColumn<T>,
  value: unknown,
  row: T,
  lookups: LookupTexts,
  editable: boolean,
  digits: KpDigits = getLocale().digits,
): void {
  if ((column.type ?? 'text') === 'boolean' && !column.format) {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.setAttribute('kp-checkbox', '');
    box.tabIndex = -1;
    box.setAttribute('aria-label', column.title);
    box.checked = Boolean(value);
    // Not disabled when editable: the cell toggles it, and a disabled box would look unavailable.
    box.disabled = !editable;
    if (editable) box.setAttribute('aria-readonly', 'false');
    cell.replaceChildren(box);
    return;
  }
  cell.textContent = toLocalDigits(cellText(column, value, row, lookups), digits);
}

/**
 * An input for editing a cell. Put it in the document, then call `fillEditor`: kp controls attach only there.
 * Booleans are toggled in place and have no editor.
 */
export function createEditor<T>(column: KpColumn<T>, title: string): HTMLInputElement | HTMLSelectElement {
  let editor: HTMLInputElement | HTMLSelectElement;
  switch (column.type ?? 'text') {
    case 'number': {
      const input = document.createElement('input');
      input.type = 'text';
      input.setAttribute('kp-number', '');
      if (column.number?.grouping !== false) input.setAttribute('group-separator', ',');
      if (column.number?.precision !== undefined) input.setAttribute('precision', String(column.number.precision));
      input.setAttribute('negative', '');
      editor = input;
      break;
    }
    case 'date': {
      const input = document.createElement('input');
      input.type = 'text';
      input.setAttribute('kp-date', '');
      editor = input;
      break;
    }
    case 'lookup': {
      const select = document.createElement('select');
      select.setAttribute('kp-lookup', column.lookup ?? '');
      editor = select;
      break;
    }
    default: {
      const input = document.createElement('input');
      input.type = 'text';
      editor = input;
    }
  }
  editor.setAttribute('kp-data-table-editor', '');
  editor.setAttribute('aria-label', title);
  if (column.required) editor.required = true;
  return editor;
}

/** Attaches the editor's kp control (it must be in the document) and writes `value` into it. */
export function fillEditor<T>(editor: HTMLInputElement | HTMLSelectElement, column: KpColumn<T>, value: unknown): void {
  upgrade(editor);
  const behavior = getBehaviors(editor).find(item => 'setValue' in item || 'setNumber' in item) as
    | { setValue?(value: unknown): void; setNumber?(value: number | null): void }
    | undefined;
  if (behavior?.setNumber) behavior.setNumber(typeof value === 'number' ? value : value === null || value === undefined || value === '' ? null : Number(value));
  else if (behavior?.setValue) behavior.setValue(column.type === 'date' && typeof value === 'number' ? isoFromDay(value) : (value ?? null));
  else editor.value = value === null || value === undefined ? '' : String(value);
}

/** The typed value an editor holds: kp controls give their `formValue`; text is trimmed, empty text is `null`. */
export function readEditor(editor: HTMLInputElement | HTMLSelectElement): unknown {
  const provider = getBehaviors(editor).find(item => 'formValue' in item) as { formValue: unknown } | undefined;
  if (provider) return provider.formValue;
  const text = editor.value.trim();
  return text === '' ? null : text;
}
