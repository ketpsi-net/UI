import { ensureId, onFormReset } from '@ketpsi/ui-core';
import { isWindowedList, itemLabel, itemValue, leafItems } from './list-items';

/** Attributes of the list that the stand-in select copies, and that are watched for changes. */
const LIST_ATTRIBUTES = ['name', 'required', 'aria-required', 'multiple', 'aria-disabled'];
/** Attributes `kp-field` sets on the select that belong on the list, which is what assistive technology reads. */
const MIRRORED = ['aria-invalid', 'aria-describedby'] as const;

interface StandIn {
  readonly select: HTMLSelectElement;
  readonly abort: AbortController;
  /** Attributes the stand-in put on the list, removed again on release (the author's own are left alone). */
  readonly added: Set<string>;
  /** Copies the list's selection to the select now. */
  sync(): void;
}

const standIns = new WeakMap<HTMLElement, StandIn>();

/**
 * The hidden native `<select>` that stands in for a `kp-list` (or a `kp-tree checkboxes`) in its form: it holds the same options and selection,
 * so the list takes part in the form like a native control. Created on first call, then the same one is returned.
 *
 * - `name` on the list: the selection is submitted and in `FormData` (an array with `multiple`).
 * - `required` (or `aria-required="true"`) on the list: the form is invalid until something is selected, with the
 *   browser's own check, so `kp-form` refuses to submit and `kp-field` shows its required message.
 * - `aria-disabled="true"` on the list disables the select, so it is skipped by the form like a disabled control.
 * - A form reset puts back the items that were selected when the stand-in was made.
 *
 * The select is placed right before the list with `data-kp-enhanced` (hidden by CSS, like an enhanced lookup's
 * select): `kp-field` uses it as the field's control, so its label names the list and its hint and error point at
 * the list. The field's `aria-invalid` and `aria-describedby` on the select are copied to the list, the label becomes
 * the list's `aria-labelledby`, and focusing the select (a click on the label, a form focusing its first invalid
 * control) focuses the list.
 */
export function listFormControl(list: HTMLElement): HTMLSelectElement {
  const existing = standIns.get(list);
  if (existing) return existing.select;

  // A tree with checkboxes keeps its state in `aria-checked`, a list in `aria-selected`.
  const tree = list.matches('[kp-tree]');
  const state = tree ? 'aria-checked' : 'aria-selected';
  const select = document.createElement('select');
  select.setAttribute('data-kp-enhanced', '');
  select.setAttribute('data-kp-list-control', '');
  select.tabIndex = -1;
  // A one-line select with nothing chosen picks its first option by itself, so `required` could never fail; a
  // list box (size above 1) leaves the selection empty, like the list.
  select.size = 2;
  select.setAttribute('aria-hidden', 'true');
  list.before(select);
  const abort = new AbortController();
  const added = new Set<string>();
  const standIn: { select: HTMLSelectElement; abort: AbortController; added: Set<string>; sync: () => void } = { select, abort, added, sync: () => {} };
  standIns.set(list, standIn);
  const setOnList = (name: string, value: string | null) => {
    if (value === null) {
      if (added.delete(name)) list.removeAttribute(name);
      return;
    }
    if (!list.hasAttribute(name)) added.add(name);
    if (added.has(name)) list.setAttribute(name, value);
  };
  const options = { signal: abort.signal };

  const syncAttributes = () => {
    const name = list.getAttribute('name');
    if (name === null) select.removeAttribute('name');
    else select.name = name;
    select.multiple = tree || list.hasAttribute('multiple');
    select.required = list.hasAttribute('required') || list.getAttribute('aria-required') === 'true';
    if (list.hasAttribute('required')) setOnList('aria-required', 'true');
    else if (added.has('aria-required')) setOnList('aria-required', null);
    select.disabled = list.getAttribute('aria-disabled') === 'true';
  };
  /** Rebuilds the options from the items, keeping the selection the list shows. */
  let lastItems: HTMLElement[] = [];
  const syncItems = (setDefaults = false) => {
    const current = items(list);
    // A windowed list changes its children on every scroll; the select only follows when the items themselves change.
    if (!setDefaults && isWindowedList(list) && current.length === lastItems.length && current.every((item, index) => item === lastItems[index])) return;
    lastItems = current;
    select.replaceChildren(
      ...current.map(item => {
        const option = document.createElement('option');
        option.value = valueOf(item);
        option.textContent = itemLabel(item);
        option.selected = item.getAttribute(state) === 'true';
        if (setDefaults) option.defaultSelected = option.selected;
        return option;
      }),
    );
  };
  const syncSelection = () => {
    const selected = new Set(items(list).filter(item => item.getAttribute(state) === 'true').map(valueOf));
    for (const option of select.options) option.selected = selected.has(option.value);
  };
  standIn.sync = syncSelection;
  syncAttributes();
  syncItems(true);

  // Two observers: a second observe() call on the same node would replace the first one's options.
  const listObserver = new MutationObserver(records => {
    if (records.some(record => record.type === 'attributes')) syncAttributes();
    if (records.some(record => record.type === 'childList')) syncItems();
  });
  listObserver.observe(list, { attributes: true, attributeFilter: LIST_ATTRIBUTES, childList: true, subtree: true });
  const selectionObserver = new MutationObserver(syncSelection); // selection changed by code (a framework writing it)
  selectionObserver.observe(list, { subtree: true, attributes: true, attributeFilter: [state] });
  abort.signal.addEventListener(
    'abort',
    () => {
      listObserver.disconnect();
      selectionObserver.disconnect();
    },
    { once: true },
  );

  // The user changed the selection: tell the form and kp-field, as a native select would.
  list.addEventListener(
    tree ? 'kp-tree-select' : 'kp-list-change',
    () => {
      syncSelection();
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    },
    options,
  );

  // The field's error state and descriptions go on the list; its label names the list.
  const mirrorToList = () => {
    for (const name of MIRRORED) setOnList(name, select.getAttribute(name));
    const label = select.labels?.[0];
    setOnList('aria-labelledby', label ? ensureId(label, 'kp-label') : null);
  };
  const mirror = new MutationObserver(mirrorToList);
  mirror.observe(select, { attributes: true, attributeFilter: [...MIRRORED, 'id'] });
  abort.signal.addEventListener('abort', () => mirror.disconnect(), { once: true });
  mirrorToList();

  select.addEventListener(
    'focus',
    () => (list.querySelector<HTMLElement>('[role="option"][tabindex="0"], [role="treeitem"][tabindex="0"]') ?? items(list)[0] ?? list).focus(),
    options,
  );
  onFormReset(
    select,
    () => {
      const selected = new Set([...select.options].filter(option => option.defaultSelected).map(option => option.value));
      for (const item of items(list)) item.setAttribute(state, String(selected.has(valueOf(item))));
    },
    abort.signal,
  );
  return select;
}

/** Copies a list's selection to its stand-in select right away (the observers would do it a moment later). */
export function syncListFormControl(list: HTMLElement): void {
  standIns.get(list)?.sync();
}

/** Removes a list's stand-in select, if it has one. */
export function releaseListFormControl(list: HTMLElement): void {
  const standIn = standIns.get(list);
  if (!standIn) return;
  standIn.abort.abort();
  standIn.select.remove();
  standIns.delete(list);
  for (const name of standIn.added) list.removeAttribute(name);
}

/** The items that hold values (parent items only group their children). */
function items(list: HTMLElement): HTMLElement[] {
  return leafItems(list);
}

const valueOf = itemValue;
