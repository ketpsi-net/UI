import { KpBehavior, onFormReset } from '@ketpsi/ui-core';

/** A tri-state checkbox's value: yes, no, or either (not set). */
export type KpTriState = boolean | null;

/**
 * `input[type=checkbox][kp-tristate]`: a checkbox with a third state, for yes / no / either filters ("has changes").
 *
 * - The three states are the checkbox's own: checked is `true`, unchecked is `false`, and mixed (`indeterminate`, a
 *   dash) is `null`, "either". Screen readers announce them as checked, not checked and mixed.
 * - A click (or Space) goes either → yes → no → either.
 * - The `state` property reads and sets it; the `state` attribute (`true`, `false`, anything else for either) sets it
 *   from markup or a framework binding. Without one, a `checked` checkbox starts at `true`, others at either.
 * - A form gets `name=true`, `name=false`, or nothing for either. A form reset goes back to the starting state.
 * - Style it with `kp-checkbox` like any checkbox.
 *
 * ```html
 * <label><input type="checkbox" kp-checkbox kp-tristate name="hasChange"> Created an item</label>
 * ```
 */
export class KpTriStateCheckbox extends KpBehavior<HTMLInputElement> {
  static readonly attribute = 'kp-tristate';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['state'];

  #state: KpTriState = null;
  #initial: KpTriState = null;
  #setValue = false;

  /** `true`, `false`, or `null` for either. */
  get state(): KpTriState {
    return this.#state;
  }

  /** The state, for `getFormValue` and the filter bar: `true`, `false`, or `null` for either. */
  get formValue(): KpTriState {
    return this.#state;
  }

  set state(state: KpTriState) {
    this.#show(state);
  }

  override connected(): void {
    const host = this.host;
    if (!host.hasAttribute('value')) {
      // A checked box submits its value; make that `true` rather than the browser's `on`.
      host.value = 'true';
      this.#setValue = true;
    }
    this.#initial = host.hasAttribute('state') ? parseState(host.getAttribute('state')) : host.defaultChecked ? true : null;
    this.#show(this.#initial);

    const options = { signal: this.signal };
    // The browser has already flipped `checked` when `click` runs, and fires `input` and `change` after it.
    host.addEventListener('click', () => this.#show(next(this.#state)), options);
    // `formdata` doesn't bubble, hence capture.
    document.addEventListener('formdata', event => this.#onFormData(event), { ...options, capture: true });
    onFormReset(host, () => this.#show(this.#initial), this.signal);
  }

  override attributeChanged(name: string, _oldValue: string | null, value: string | null): void {
    if (name === 'state') this.#show(parseState(value));
  }

  override disconnected(): void {
    this.host.indeterminate = false;
    if (this.#setValue) this.host.removeAttribute('value');
    this.#setValue = false;
  }

  #show(state: KpTriState): void {
    this.#state = state;
    this.host.checked = state === true;
    this.host.indeterminate = state === null;
  }

  #onFormData(event: FormDataEvent): void {
    const host = this.host;
    if (event.target !== host.form || !host.name || host.disabled || this.#state !== false) return;
    event.formData.append(host.name, 'false');
  }
}

function parseState(value: string | null): KpTriState {
  return value === 'true' ? true : value === 'false' ? false : null;
}

function next(state: KpTriState): KpTriState {
  return state === null ? true : state ? false : null;
}
