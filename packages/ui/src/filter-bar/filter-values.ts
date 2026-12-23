import { getBehavior, getControlValue } from '@ketpsi/ui-core';
import { KpDate } from '../date/date';
import { KpLookup } from '../lookup/lookup';
import { KpMask } from '../mask/mask';
import { KpNumber } from '../number/number';
import { KpTags } from '../tags/tags';
import { KpTime } from '../time/time';
import { KpTriStateCheckbox } from '../tristate/tristate';

type NamedControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The controls of a form that carry `name`, disabled ones included. */
function controlsNamed(form: HTMLFormElement, name: string): NamedControl[] {
  return [...form.elements].filter(
    (element): element is NamedControl =>
      (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) && element.name === name,
  );
}

/**
 * Empty is empty (`null`, `''`, `[]`, and `false` unless `falseIsEmpty` is off), numbers compare by value. A value the
 * user would call "no filter". `false` is "no filter" for a plain checkbox, but "no" for a tri-state.
 */
export function isEmptyValue(value: unknown, falseIsEmpty = true): boolean {
  return (
    value === null || value === undefined || value === '' || (falseIsEmpty && value === false) || (Array.isArray(value) && value.length === 0)
  );
}

/** Values compare as the user sees them: empty is empty, numbers by value. */
export function sameValue(a: unknown, b: unknown, falseIsEmpty = true): boolean {
  if (isEmptyValue(a, falseIsEmpty) || isEmptyValue(b, falseIsEmpty)) return isEmptyValue(a, falseIsEmpty) && isEmptyValue(b, falseIsEmpty);
  if (typeof a === 'number' || typeof b === 'number') return Number(a) === Number(b);
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Whether `false` means "no filter" for the field called `name`: yes for a plain checkbox, no for a tri-state. */
export function falseIsEmpty(form: HTMLFormElement, name: string): boolean {
  return !controlsNamed(form, name).some(control => getBehavior(control, KpTriStateCheckbox));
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

const asText = (value: unknown): string => (value === null || value === undefined ? '' : value instanceof Date ? value.toISOString().slice(0, 10) : String(value));

/**
 * Writes a value into the field (or radio or checkbox group) called `name`, through the component when it has one, so
 * a lookup shows its item and a number its grouping, then fires `input` and `change` as typing would. A value equal
 * to the field's does nothing. Returns whether a field of that name exists.
 *
 * The same approach as `writeValue` in `@ketpsi/ui-forms`, copied here because `ui` must not depend on it.
 */
export function writeValue(form: HTMLFormElement, name: string, value: unknown): boolean {
  const controls = controlsNamed(form, name);
  const first = controls[0];
  if (!first) return false;
  if (sameValue(currentValue(controls), value, falseIsEmpty(form, name))) return true;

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
