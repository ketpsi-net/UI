/** Anything with the browser's custom validity: `<input>`, `<select>`, `<textarea>`, `<button>`, `<fieldset>`, … */
export interface KpValidatable {
  setCustomValidity(message: string): void;
}

const errors = new WeakMap<KpValidatable, Map<string, string>>();

/**
 * Sets or clears (`''`) one source's custom error on a control. A control has a single custom validity message, so
 * when several parts write to it (a component's own range check, a framework's validators, a server error), each
 * keeps its own message under its own `source` and the control shows the first one set, in the order the sources
 * first wrote. Clearing one source never removes another's error.
 *
 * ```ts
 * setCustomError(input, 'server', 'This code already exists');
 * setCustomError(input, 'server', ''); // cleared; a kp-number range error, if any, still shows
 * ```
 */
export function setCustomError(control: KpValidatable, source: string, message: string): void {
  let bySource = errors.get(control);
  if (!bySource) {
    if (message === '') {
      control.setCustomValidity('');
      return;
    }
    bySource = new Map();
    errors.set(control, bySource);
  }
  // An empty message keeps the source's place, so its order stays the order it first wrote.
  bySource.set(source, message);
  control.setCustomValidity(firstError(bySource));
}

/** The custom error a source set on a control, or `''`. */
export function getCustomError(control: KpValidatable, source: string): string {
  return errors.get(control)?.get(source) ?? '';
}

function firstError(bySource: Map<string, string>): string {
  for (const message of bySource.values()) {
    if (message !== '') return message;
  }
  return '';
}
