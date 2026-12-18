/**
 * Read-only controls that look and act read-only, for `kp-field` and `kp-form`.
 *
 * A control is read-only when it has the `readonly` attribute, a `kp-list` too, or when its `kp-field` (or an element
 * around the field, such as a date range's fieldset) has it. HTML
 * honors `readonly` only on text boxes, and even there the box stays a tab stop with a caret and selectable text; on a
 * select, checkbox or radio it is ignored, and `disabled` would drop the value from the form. Here, a read-only part of
 * the page:
 * - keeps its value in the form data and in submission (nothing is disabled);
 * - leaves the tab order: every focusable element in it gets `tabindex="-1"`, given back when it stops being read-only;
 * - ignores the pointer and the keyboard: presses, clicks, keys, typing, paste and drop are stopped before the
 *   control or a component sees them, so a checkbox doesn't toggle and no popup opens;
 * - says so: `aria-readonly="true"` on selects, checkboxes and lists, `data-readonly` on the field or label for CSS.
 */

const FOCUSABLE = 'input, select, textarea, button, a[href], [tabindex], [contenteditable]';
/** Where a read-only element stores the tabindex it had, `''` when it had none. */
const SAVED = 'data-kp-tabindex';
/** Where this module marked an element `aria-readonly`, so it removes only what it added. */
const MARKED = 'data-kp-aria-readonly';
const STOPPED = ['pointerdown', 'mousedown', 'click', 'dblclick', 'auxclick', 'beforeinput', 'paste', 'cut', 'drop', 'dragstart'] as const;

/**
 * Whether a `kp-field` is read-only: the field or a container around it says so (a date range's fieldset), or its
 * control (its list, or every option of a group) does.
 */
export function isReadOnlyField(field: Element): boolean {
  if (field.closest('[readonly]')) return true;
  const list = field.querySelector('[kp-list]');
  if (list) return list.hasAttribute('readonly');
  if (field instanceof HTMLFieldSetElement) {
    const options = [...field.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]')];
    if (options.length > 0) return options.every(option => option.hasAttribute('readonly'));
  }
  const control = field.querySelector('input, select, textarea');
  return !!control && control.hasAttribute('readonly');
}

/** The read-only part of `root` that `target` is in: its field, or a bare control with its label; null when none. */
function readOnlyScope(root: HTMLElement, target: EventTarget | null): Element | null {
  if (!(target instanceof Element) || !root.contains(target)) return null;
  const field = target.closest('[kp-field]');
  if (field && root.contains(field)) return isReadOnlyField(field) ? field : null;
  const label = target.closest('label');
  const control = label?.control ?? target.closest('input, select, textarea, [kp-list]');
  if (!control || !control.hasAttribute('readonly')) return null;
  return label && label.contains(control) ? label : control;
}

/** Every read-only part of `root`: read-only fields, and read-only controls outside a field. */
function readOnlyScopes(root: HTMLElement): Element[] {
  const scopes = new Set<Element>();
  const fields = [...root.querySelectorAll('[kp-field]')];
  if (root.hasAttribute('kp-field')) fields.unshift(root);
  for (const field of fields) if (isReadOnlyField(field)) scopes.add(field);
  for (const control of root.querySelectorAll('input[readonly], select[readonly], textarea[readonly], [kp-list][readonly]')) {
    if (control.closest('[kp-field]')) continue;
    const label = control.closest('label');
    scopes.add(label && label.contains(control) ? label : control);
  }
  return [...scopes];
}

function setAttribute(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function makeReadOnly(scope: Element): void {
  setAttribute(scope, 'data-readonly', '');
  const focusables = [...scope.querySelectorAll(FOCUSABLE)];
  if (scope.matches(FOCUSABLE)) focusables.unshift(scope);
  for (const element of focusables) {
    if (!(element instanceof HTMLElement)) continue;
    if (!element.hasAttribute(SAVED)) element.setAttribute(SAVED, element.getAttribute('tabindex') ?? '');
    setAttribute(element, 'tabindex', '-1');
    const ariaReadonly =
      element instanceof HTMLSelectElement ||
      (element instanceof HTMLInputElement && element.type === 'checkbox') ||
      element.hasAttribute('kp-list');
    if (ariaReadonly && !element.hasAttribute('aria-readonly')) {
      element.setAttribute('aria-readonly', 'true');
      element.setAttribute(MARKED, '');
    }
  }
  if (scope.hasAttribute('kp-list') && !scope.hasAttribute('aria-readonly')) {
    scope.setAttribute('aria-readonly', 'true');
    scope.setAttribute(MARKED, '');
  }
}

/** Gives back what `makeReadOnly` changed under `root` that is no longer in a read-only part. */
function restore(root: HTMLElement, scopes: readonly Element[]): void {
  const inScope = (element: Element) => scopes.some(scope => scope === element || scope.contains(element));
  for (const element of root.querySelectorAll(`[${SAVED}], [${MARKED}], [data-readonly]`)) {
    if (inScope(element)) continue;
    const saved = element.getAttribute(SAVED);
    if (saved !== null) {
      if (saved === '') element.removeAttribute('tabindex');
      else element.setAttribute('tabindex', saved);
      element.removeAttribute(SAVED);
    }
    if (element.hasAttribute(MARKED)) {
      element.removeAttribute('aria-readonly');
      element.removeAttribute(MARKED);
    }
    element.removeAttribute('data-readonly');
  }
}

/**
 * Makes the read-only controls inside `root` unreachable and unchangeable while `signal` lives, following `readonly`
 * as it is added or removed and controls as they come and go. On abort it gives every element back its tabindex.
 */
export function guardReadOnly(root: HTMLElement, signal: AbortSignal): void {
  let scopes: Element[] = [];
  const sync = () => {
    scopes = readOnlyScopes(root);
    for (const scope of scopes) makeReadOnly(scope);
    restore(root, scopes);
  };

  const stop = (event: Event) => {
    if (!readOnlyScope(root, event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  for (const type of STOPPED) root.addEventListener(type, stop, { capture: true, signal });
  // Keys reach a read-only control only when code focused it; let Tab leave, stop everything else.
  root.addEventListener(
    'keydown',
    event => {
      if (event.key === 'Tab' || !readOnlyScope(root, event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true, signal },
  );

  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (!signal.aborted) sync();
    });
  });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['readonly', 'tabindex'] });
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect();
      restore(root, []);
    },
    { once: true },
  );
  sync();
}
