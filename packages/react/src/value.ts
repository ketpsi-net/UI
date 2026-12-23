import { KpDate, KpFile, KpList, KpLookup, KpMask, KpNumber, KpRating, KpSegmented, KpTags, KpTime, KpTriStateCheckbox, type KpSegmentedValue } from '@ketpsi/ui';
import { getBehavior, getControlValue, upgrade, type KpUploadedFile } from '@ketpsi/ui-core';
import { useCallback, useEffect, useRef, type RefCallback } from 'react';

/**
 * The typed value of a `kp-*` control, the value its form gives: a `number | null` for `kp-number`, the lookup's
 * value for `kp-lookup`, `YYYY-MM-DD` for `kp-date`, `true | false | null` for `kp-tristate`, a `string[]` for
 * `kp-tags` and a multiple `kp-list`, a `number | null` for `kp-rating`. A plain input or textarea gives its text with
 * Latin digits, a checkbox `true` or `false`. `undefined` for an element that is not a control.
 */
export function readKpValue(element: Element): unknown {
  upgrade(element);
  const list = getBehavior(element, KpList);
  if (list) return list.multiple ? list.values : list.value;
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
 * `kp-list` an array. It fires no `input` or `change`, as code that sets a value does not.
 */
export function writeKpValue(element: Element, value: unknown): void {
  upgrade(element);
  const empty = value === null || value === undefined;
  const list = getBehavior(element, KpList);
  if (list) {
    list.values = empty ? [] : (Array.isArray(value) ? value : [value]).map(String);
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

/** Values compare by content: arrays item by item, dates by time. */
function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  return false;
}

/** Controls whose items or radios can arrive after the value: the value is written again when they do. */
function hasLateParts(element: Element): boolean {
  return !!(getBehavior(element, KpList) ?? getBehavior(element, KpRating) ?? getBehavior(element, KpSegmented));
}

/**
 * Binds a `kp-*` control to React state with typed values, as `formControlName` does in Angular. Put the returned ref
 * on the control; `onValue` gets the typed value (see `readKpValue`) whenever the user changes it, and a changed
 * `value` is written into the control (see `writeKpValue`). Pass `undefined` as `value` to only read.
 *
 * ```ts
 * const [amount, setAmount] = useState<number | null>(1200);
 * <input type="text" kp-number="" group-separator="," ref={useKpValue(amount, setAmount)} />
 * ```
 *
 * Don't give the control React's own `value` or `defaultValue` as well: the component formats the text it shows
 * (`1,200`, Persian digits, a Jalali date), and React would write its raw text back.
 */
export function useKpValue<T>(value: T | undefined, onValue?: (value: T) => void): RefCallback<Element> {
  const state = useRef({ value, onValue, element: null as Element | null, last: undefined as unknown });
  state.current.value = value;
  state.current.onValue = onValue;

  const ref = useCallback((element: Element | null) => {
    if (!element) return;
    const current = state.current;
    current.element = element;
    if (current.value !== undefined) writeKpValue(element, current.value);
    current.last = readKpValue(element);

    const notify = () => {
      const next = readKpValue(element);
      if (sameValue(next, current.last)) return;
      current.last = next;
      current.onValue?.(next as T);
    };
    const types = ['input', 'change', 'kp-list-change'];
    for (const type of types) element.addEventListener(type, notify);

    let observer: MutationObserver | undefined;
    if (hasLateParts(element)) {
      observer = new MutationObserver(() => {
        const wanted = current.value;
        if (wanted !== undefined && !sameValue(readKpValue(element), wanted)) writeKpValue(element, wanted);
        current.last = readKpValue(element);
      });
      observer.observe(element, { childList: true, subtree: true });
    }

    return () => {
      for (const type of types) element.removeEventListener(type, notify);
      observer?.disconnect();
      if (current.element === element) current.element = null;
    };
  }, []);

  useEffect(() => {
    const element = state.current.element;
    if (!element || value === undefined) return;
    // While the user types, the state already holds what the control shows: leave the text and the caret alone.
    if (sameValue(readKpValue(element), value)) return;
    writeKpValue(element, value);
    state.current.last = readKpValue(element);
  }, [value]);

  return ref;
}
