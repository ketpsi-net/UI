import { getBehavior, getControlValue, upgrade, type KpUploadedFile } from '@ketpsi/ui-core';
import { KpDate } from '../date/date';
import { KpFile } from '../file/file';
import { KpList } from '../list/list';
import { KpLookup } from '../lookup/lookup';
import { KpMask } from '../mask/mask';
import { KpNumber } from '../number/number';
import { KpRating } from '../rating/rating';
import { KpSegmented, type KpSegmentedValue } from '../segmented/segmented';
import { KpTags } from '../tags/tags';
import { KpTime } from '../time/time';
import { KpTree } from '../tree/tree';
import { KpTriStateCheckbox } from '../tristate/tristate';

// Read and write a control's typed value through its component. Framework adapters (@ketpsi/ui-react, @ketpsi/ui-vue)
// bind state with them.

/**
 * The typed value of a `kp-*` control, the value its form gives: a `number | null` for `kp-number`, the lookup's
 * value for `kp-lookup`, `YYYY-MM-DD` for `kp-date`, `true | false | null` for `kp-tristate`, a `string[]` for
 * `kp-tags`, a multiple `kp-list` and a `kp-tree checkboxes`, a `number | null` for `kp-rating`. A plain input or textarea gives its text with
 * Latin digits, a checkbox `true` or `false`. `undefined` for an element that is not a control.
 */
export function readKpValue(element: Element): unknown {
  upgrade(element);
  const list = getBehavior(element, KpList);
  if (list) return list.multiple ? list.values : list.value;
  const tree = checkboxTree(element);
  if (tree) return tree.values;
  const rating = getBehavior(element, KpRating);
  if (rating) return rating.value;
  const segmented = getBehavior(element, KpSegmented);
  if (segmented) return segmented.value;
  const tags = getBehavior(element, KpTags);
  if (tags) return tags.tags;
  if (element instanceof HTMLInputElement && element.type === 'checkbox' && !getBehavior(element, KpTriStateCheckbox)) return element.checked;
  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return getControlValue(element);
  return undefined;
}

/**
 * Writes a typed value into a `kp-*` control through its component, the way a form would: `kp-number` takes a number
 * (or a numeric string), `kp-date` an ISO date or a `Date`, `kp-lookup` an item's value, `kp-tags` and a multiple
 * `kp-list` or a `kp-tree checkboxes` an array. It fires no `input` or `change`, as code that sets a value does not.
 */
export function writeKpValue(element: Element, value: unknown): void {
  upgrade(element);
  const empty = value === null || value === undefined;
  const list = getBehavior(element, KpList);
  if (list) {
    list.values = empty ? [] : (Array.isArray(value) ? value : [value]).map(String);
    return;
  }
  const tree = checkboxTree(element);
  if (tree) {
    tree.values = empty ? [] : (Array.isArray(value) ? value : [value]).map(String);
    return;
  }
  const rating = getBehavior(element, KpRating);
  if (rating) {
    rating.value = empty || value === '' ? null : Number(value);
    return;
  }
  const segmented = getBehavior(element, KpSegmented);
  if (segmented) {
    segmented.value = (empty ? null : value) as KpSegmentedValue;
    return;
  }
  const tags = getBehavior(element, KpTags);
  if (tags) {
    tags.tags = Array.isArray(value) ? value.map(String) : [];
    return;
  }
  const tri = getBehavior(element, KpTriStateCheckbox);
  if (tri) {
    tri.state = value === true || value === false ? value : null;
    return;
  }
  const number = getBehavior(element, KpNumber);
  if (number) {
    const parsed = empty || value === '' ? null : typeof value === 'number' ? value : Number(value);
    number.setNumber(parsed === null || !Number.isFinite(parsed) ? null : parsed);
    return;
  }
  const lookup = getBehavior(element, KpLookup);
  if (lookup) {
    lookup.setValue(empty ? null : value);
    return;
  }
  const date = getBehavior(element, KpDate);
  if (date) {
    date.setValue(value instanceof Date || typeof value === 'string' ? value : null);
    return;
  }
  const mask = getBehavior(element, KpMask);
  if (mask) {
    mask.setValue(empty ? null : String(value));
    return;
  }
  const time = getBehavior(element, KpTime);
  if (time) {
    time.setValue(value instanceof Date || typeof value === 'string' || typeof value === 'number' ? value : null);
    return;
  }
  const file = getBehavior(element, KpFile);
  if (file) {
    const items = empty ? [] : Array.isArray(value) ? value : [value];
    file.setValue(items.map(item => (typeof item === 'object' && item !== null ? (item as KpUploadedFile) : String(item))));
    return;
  }
  if (element instanceof HTMLInputElement && element.type === 'checkbox') element.checked = value === true;
  else if (element instanceof HTMLSelectElement && element.multiple) {
    const wanted = new Set((Array.isArray(value) ? value : []).map(String));
    for (const option of element.options) option.selected = wanted.has(option.value);
  } else if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
    element.value = empty ? '' : String(value);
  }
}

/** A tree is a control only with checkboxes; without them its selection is for navigation. */
function checkboxTree(element: Element): KpTree | undefined {
  const tree = getBehavior(element, KpTree);
  return tree?.checkboxes ? tree : undefined;
}

/** Whether two control values are the same: arrays item by item, dates by time, the rest with `Object.is`. */
export function sameKpValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => sameKpValue(item, b[index]));
  return false;
}

/**
 * Whether a control's items or radios can arrive after its value (`kp-list`, `kp-tree checkboxes`, `kp-rating`, `kp-segmented`): an adapter
 * writes the value again when they do.
 */
export function hasLateKpItems(element: Element): boolean {
  return !!(getBehavior(element, KpList) ?? checkboxTree(element) ?? getBehavior(element, KpRating) ?? getBehavior(element, KpSegmented));
}
