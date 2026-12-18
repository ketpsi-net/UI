import { getBehavior, getControlValue, getFormValue } from '@ketpsi-net/ui-core';
import { KpDate, KpLookup, KpMask, KpNumber, KpTags, KpTime, KpTriStateCheckbox } from '@ketpsi-net/ui';

type NamedControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The controls of a form that carry `name`, including disabled ones (a hidden field can still be written). */
export function controlsNamed(form: HTMLFormElement, name: string): NamedControl[] {
  return [...form.elements].filter(
    (element): element is NamedControl =>
      (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) && element.name === name,
  );
}

/** The form's values with their types (numbers, lookup values, booleans), as `getFormValue` reads them. */
export function readValues(form: HTMLFormElement): Record<string, unknown> {
  return getFormValue(form);
}

/** Values compare as the user sees them: empty is empty, numbers by value. */
export function sameValue(a: unknown, b: unknown): boolean {
  const empty = (value: unknown) => value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);
  if (empty(a) || empty(b)) return empty(a) && empty(b);
  if (typeof a === 'number' || typeof b === 'number') return Number(a) === Number(b);
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The field's value now, disabled or not. */
function currentValue(controls: NamedControl[]): unknown {
  const first = controls[0]!;
  if (first instanceof HTMLInputElement && first.type === 'radio') return (controls as HTMLInputElement[]).find(radio => radio.checked)?.value ?? null;
  if (first instanceof HTMLInputElement && first.type === 'checkbox') {
    if (controls.length === 1) return getBehavior(first, KpTriStateCheckbox) ? getControlValue(first) : first.checked;
    return (controls as HTMLInputElement[]).filter(box => box.checked).map(box => box.value);
  }
  return getControlValue(first);
}

const asText = (value: unknown) => (value === null || value === undefined ? '' : value instanceof Date ? value.toISOString().slice(0, 10) : String(value));

/**
 * Writes a value into the field (or radio group, or checkbox group) called `name`, through the component when it has
 * one, so a lookup shows its item and a number its grouping. Then fires `input` and `change`, as typing would, so
 * other listeners (Angular's forms among them) see the new value; a value equal to the field's does nothing. Returns
 * whether a field of that name was found.
 */
export function writeValue(form: HTMLFormElement, name: string, value: unknown): boolean {
  const controls = controlsNamed(form, name);
  const first = controls[0];
  if (!first) return false;
  // Nothing to change: no events, so a field the user hasn't touched stays untouched.
  if (sameValue(currentValue(controls), value)) return true;

  if (first instanceof HTMLInputElement && first.type === 'radio') {
    for (const radio of controls as HTMLInputElement[]) radio.checked = value !== null && value !== undefined && radio.value === String(value);
  } else if (first instanceof HTMLInputElement && first.type === 'checkbox') {
    const tristate = getBehavior(first, KpTriStateCheckbox);
    if (tristate) tristate.state = value === null || value === undefined ? null : Boolean(value);
    else if (controls.length === 1) first.checked = Boolean(value);
    else {
      const chosen = new Set((Array.isArray(value) ? value : [value]).map(String));
      for (const box of controls as HTMLInputElement[]) box.checked = chosen.has(box.value);
    }
  } else {
    const number = getBehavior(first, KpNumber);
    const lookup = getBehavior(first, KpLookup);
    const date = getBehavior(first, KpDate);
    const mask = getBehavior(first, KpMask);
    const time = getBehavior(first, KpTime);
    const tags = getBehavior(first, KpTags);
    if (number) number.setNumber(value === null || value === undefined || value === '' || Number.isNaN(Number(value)) ? null : Number(value));
    else if (lookup) lookup.setValue(value);
    else if (date) date.setValue(value instanceof Date || typeof value === 'string' ? value : null);
    else if (mask) mask.setValue(value === null || value === undefined ? null : String(value));
    else if (time) time.setValue(value instanceof Date || typeof value === 'string' || typeof value === 'number' ? value : null);
    else if (tags) tags.tags = (Array.isArray(value) ? value : value === null || value === undefined || value === '' ? [] : [value]).map(String);
    else if (first instanceof HTMLSelectElement && first.multiple) {
      const chosen = new Set((Array.isArray(value) ? value : [value]).map(String));
      for (const option of first.options) option.selected = chosen.has(option.value);
    } else if (first instanceof HTMLInputElement && first.type === 'file') {
      if (value === null || value === undefined) first.value = '';
    } else first.value = asText(value);
  }
  for (const type of ['input', 'change']) first.dispatchEvent(new Event(type, { bubbles: true }));
  return true;
}

/** Writes every property of `values` that names a field of the form; others are left alone. */
export function writeValues(form: HTMLFormElement, values: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(values)) writeValue(form, name, value);
}
