import { getBehaviors, getControlValue, isoFromDay, type KpCellEditor, type KpColumn, upgrade } from '@ketpsi-net/ui-core';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Options of `controlEditor`. */
export interface KpControlEditorOptions {
  /**
   * A CSS selector for the control inside the markup, when the markup is a wrapper with more than one field. Default:
   * the markup's own element when it is an `input`, `select` or `textarea`, else the first one inside it.
   */
  readonly control?: string;
  /** The control's accessible name, when the markup has none. Default: the column's title. */
  readonly label?: string;
}

/**
 * A cell editor made from native markup with `kp-*` attributes, so an editable cell can use any control of the
 * library: `controlEditor('<input kp-mask="card">')`, a lookup with server search, a date range, a tags input.
 *
 * The control is written through its component (a lookup shows its item, a number its grouping) and read back with its
 * typed value (`getControlValue`: a lookup's value, a number, a mask's text). A value the user didn't change stays as
 * it was. The table treats the control's popups (calendar, lookup list) as part of the cell, and Enter, Escape and Tab
 * work as for the built-in editors. The control's behavior must be defined (`KetPsiUI` does that for the whole library).
 *
 * `markup` is a string (parsed again for every edit) or a function that makes a new element each time.
 */
export function controlEditor<T = unknown>(markup: string | (() => HTMLElement), options: KpControlEditorOptions = {}): KpCellEditor<T> {
  return {
    create(context) {
      const root = typeof markup === 'function' ? markup() : parse(markup);
      const control = findControl(root, options.control);
      if (!control.hasAttribute('aria-label') && !control.hasAttribute('aria-labelledby')) control.setAttribute('aria-label', options.label ?? context.column.title);
      if (context.column.required) control.required = true;
      let initial: unknown;
      return {
        element: root,
        attached() {
          // kp controls attach only inside the document.
          upgrade(root);
          writeControl(control, context.column, context.value);
          initial = readControl(control);
        },
        value() {
          const current = readControl(control);
          // Untouched (or a lookup that never finished loading): keep the cell's own value, not what the control made of it.
          return sameValue(current, initial) ? context.value : current;
        },
        focus() {
          const trigger = (root.parentElement ?? root).querySelector<HTMLElement>('[kp-lookup-trigger]');
          (trigger ?? control).focus();
          if (!trigger && control instanceof HTMLInputElement && ['text', 'search', 'tel', 'url', 'password', 'email'].includes(control.type)) control.select();
        },
      };
    },
  };
}

function parse(markup: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  const element = template.content.firstElementChild;
  if (!(element instanceof HTMLElement)) throw new Error('KetPsi.UI: controlEditor needs markup with one element.');
  return element;
}

function findControl(root: HTMLElement, selector: string | undefined): Control {
  const isControl = (element: Element | null): element is Control =>
    element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;
  const found = selector
    ? (root.querySelector(selector) ?? (root.matches(selector) ? root : null))
    : root.matches('input, select, textarea')
      ? root
      : root.querySelector('input:not([type="hidden"]), select, textarea');
  if (!isControl(found)) throw new Error('KetPsi.UI: controlEditor found no input, select or textarea in its markup.');
  return found;
}

interface ValueSetters {
  setNumber?(value: number | null): void;
  setValue?(value: unknown): void;
  tags?: readonly string[];
  state?: boolean | null;
}

const asText = (value: unknown): string => (value === null || value === undefined ? '' : value instanceof Date ? value.toISOString().slice(0, 10) : String(value));
const isEmpty = (value: unknown): boolean => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

/** Writes a value through the control's component when it has one (as `writeValue` of `@ketpsi-net/ui-forms` does for a form field). */
function writeControl<T>(control: Control, column: KpColumn<T>, raw: unknown): void {
  const value = column.type === 'date' && typeof raw === 'number' ? isoFromDay(raw) : raw;
  const behaviors = getBehaviors(control) as readonly ValueSetters[];
  const setter = (key: keyof ValueSetters) => behaviors.find(behavior => key in behavior);
  const number = setter('setNumber');
  const component = setter('setValue');
  const tags = setter('tags');
  const tristate = control instanceof HTMLInputElement && control.type === 'checkbox' ? setter('state') : undefined;
  if (number) number.setNumber!(isEmpty(value) || Number.isNaN(Number(value)) ? null : Number(value));
  else if (component) component.setValue!(isEmpty(value) ? null : value);
  else if (tags) tags.tags = (Array.isArray(value) ? value : isEmpty(value) ? [] : [value]).map(String);
  else if (tristate) tristate.state = isEmpty(value) ? null : Boolean(value);
  else if (control instanceof HTMLInputElement && control.type === 'checkbox') control.checked = Boolean(value);
  else if (control instanceof HTMLSelectElement && control.multiple) {
    const chosen = new Set((Array.isArray(value) ? value : [value]).map(String));
    for (const option of control.options) option.selected = chosen.has(option.value);
  } else control.value = asText(value);
}

/** The control's typed value: `getControlValue`, a checkbox's state, and text trimmed (empty text is `null`). */
function readControl(control: Control): unknown {
  let value: unknown;
  if (control instanceof HTMLInputElement && control.type === 'checkbox') {
    const provider = getBehaviors(control).find(behavior => 'formValue' in behavior) as { formValue: unknown } | undefined;
    value = provider ? provider.formValue : control.checked;
  } else {
    value = getControlValue(control);
  }
  if (typeof value === 'string') return value.trim() === '' ? null : value.trim();
  return value;
}

function sameValue(left: unknown, right: unknown): boolean {
  if (isEmpty(left) || isEmpty(right)) return isEmpty(left) && isEmpty(right);
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime();
  return JSON.stringify(left) === JSON.stringify(right);
}
