import { getBehaviors } from '../behaviors/registry';
import { LOCAL_DIGITS_ATTRIBUTE } from '../locale/locale';
import { toLatinDigits } from '../text/digits';

/** Implemented by behaviors whose control has a typed value (a number, a lookup item's value) instead of a string. */
export interface KpFormValueProvider {
  readonly formValue: unknown;
}

function isFormValueProvider(value: object): value is KpFormValueProvider {
  return 'formValue' in value;
}

function hasFormValueProvider(control: Element): boolean {
  return getBehaviors(control).some(isFormValueProvider);
}

type NamedControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The typed value of one control: a behavior's `formValue` when it has one, otherwise the native value. */
export function getControlValue(control: NamedControl): unknown {
  for (const behavior of getBehaviors(control)) {
    if (isFormValueProvider(behavior)) return behavior.formValue;
  }
  if (control instanceof HTMLSelectElement && control.multiple) {
    return [...control.selectedOptions].map(option => option.value);
  }
  if (control instanceof HTMLInputElement && control.type === 'file') {
    const files = [...(control.files ?? [])];
    return control.multiple ? files : (files[0] ?? null);
  }
  if (control instanceof HTMLInputElement && control.type === 'number') {
    return control.value === '' ? null : control.valueAsNumber;
  }
  // A plain text input that shows local digits (kp-field) gives its text with Latin digits.
  return control.hasAttribute(LOCAL_DIGITS_ATTRIBUTE) ? toLatinDigits(control.value) : control.value;
}

/**
 * Reads a form into a plain object keyed by control name, keeping types:
 * - `kp-*` controls give their typed `formValue` (numbers, lookup values);
 * - a lone checkbox gives `true`/`false` (or its behavior's `formValue`: a tri-state gives `null` for either); several
 *   checkboxes with one name give the checked values as an array;
 * - a radio group gives the checked value or `null`;
 * - `<select multiple>` gives an array;
 * - a file input gives its `File` or `null`, or with `multiple` an array of files.
 * Disabled controls and controls without a name are skipped, like native form submission.
 */
export function getFormValue(form: HTMLFormElement): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const controls = [...form.elements].filter(
    (element): element is NamedControl =>
      (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) &&
      element.name !== '' &&
      !element.disabled &&
      !(element instanceof HTMLInputElement && ['submit', 'reset', 'button', 'image'].includes(element.type)),
  );

  const byName = Map.groupBy(controls, control => control.name);
  for (const [name, group] of byName) {
    const first = group[0]!;
    if (first instanceof HTMLInputElement && first.type === 'radio') {
      const checked = (group as HTMLInputElement[]).find(radio => radio.checked);
      result[name] = checked ? checked.value : null;
    } else if (first instanceof HTMLInputElement && first.type === 'checkbox') {
      const boxes = group as HTMLInputElement[];
      if (boxes.length === 1) result[name] = hasFormValueProvider(first) ? getControlValue(first) : first.checked;
      else result[name] = boxes.filter(box => box.checked).map(box => box.value);
    } else if (group.length === 1) {
      result[name] = getControlValue(first);
    } else {
      result[name] = group.map(getControlValue);
    }
  }
  return result;
}
