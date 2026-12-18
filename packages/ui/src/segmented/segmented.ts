import { getLocale, KpBehavior, observeProperty, onFormReset, onLocaleChange, setCustomError } from '@ketpsi-net/ui-core';

/** The value of a segmented group: the chosen value (radios), the chosen values (checkboxes), or on/off (one checkbox). */
export type KpSegmentedValue = string | null | string[] | boolean;

/**
 * `kp-segmented` on a `<fieldset>` (or a `<div>`) shows the radios or checkboxes inside it as a row of joined buttons:
 * a choice between a few options, a view switch, or a filter.
 *
 * - Radios: one choice. The value is the checked radio's `value`, or `null`.
 * - Checkboxes: any number of choices (`multiple` in other libraries). The value is the checked values, in order.
 * - One checkbox: an on/off toggle button. The value is `true` or `false`.
 *
 * The inputs stay native: arrow keys move between radios, Space checks, forms submit them, `getFormValue` reads
 * them, and `disabled` on the fieldset disables all of them. Wrap each input and its text (or a `kp-icon`) in a
 * `<label>`. `required` on the group asks for at least one choice, with the localized message. `size="sm"` makes
 * it smaller; `stretch` makes it as wide as its container, with equal buttons.
 *
 * ```html
 * <fieldset kp-segmented required>
 *   <legend>View</legend>
 *   <label><input type="radio" name="view" value="sheet" checked> Sheet</label>
 *   <label><input type="radio" name="view" value="calendar"> Calendar</label>
 * </fieldset>
 * <div kp-segmented><label><input type="checkbox" name="percent"> %</label></div>
 * ```
 */
export class KpSegmented extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-segmented';
  static readonly hosts = ['fieldset', 'div'];
  static readonly observedAttributes = ['required'];

  /** The inputs observed so far; inputs added later (a framework's `@for`) are picked up by a mutation observer. */
  #watched = new WeakSet<HTMLInputElement>();
  /** The input that carries the `required` message, so it can be cleared when the first input changes. */
  #errorOn: HTMLInputElement | undefined;
  #setRole = false;

  /** The radios and checkboxes of the group, in document order. */
  get inputs(): HTMLInputElement[] {
    return [...this.host.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]')];
  }

  /** What kind of group it is: one choice (radios), several (checkboxes), or an on/off toggle (one checkbox). */
  get mode(): 'single' | 'multiple' | 'toggle' {
    const inputs = this.inputs;
    if (inputs.some(input => input.type === 'radio')) return 'single';
    return inputs.length === 1 ? 'toggle' : 'multiple';
  }

  get value(): KpSegmentedValue {
    const inputs = this.inputs;
    switch (this.mode) {
      case 'single':
        return inputs.find(input => input.checked)?.value ?? null;
      case 'multiple':
        return inputs.filter(input => input.checked).map(input => input.value);
      case 'toggle':
        return inputs[0]!.checked;
    }
  }

  /**
   * Checks the inputs for a value: a value or `null` (radios), values (checkboxes; a single value is one of them),
   * or a boolean (one checkbox). Values are compared as text. Fires no events, like assigning `checked`.
   */
  set value(value: KpSegmentedValue | number | readonly (string | number)[] | undefined) {
    const inputs = this.inputs;
    const mode = this.mode;
    if (mode === 'toggle') {
      inputs[0]!.checked = value === true || value === 'true';
    } else {
      const wanted = value === null || value === undefined || typeof value === 'boolean' ? [] : (Array.isArray(value) ? value : [value]).map(String);
      for (const input of inputs) input.checked = mode === 'single' ? input.value === wanted[0] : wanted.includes(input.value);
    }
    this.#validate();
  }

  override connected(): void {
    const host = this.host;
    if (!(host instanceof HTMLFieldSetElement) && !host.hasAttribute('role')) {
      host.setAttribute('role', 'group');
      this.#setRole = true;
    }
    const options = { signal: this.signal };
    // Capture: validity is right before kp-field (on the same fieldset) reads it on `input` and `change`.
    for (const type of ['input', 'change']) host.addEventListener(type, () => this.#validate(), { ...options, capture: true });
    onLocaleChange(() => this.#validate(), this.signal);
    const observer = new MutationObserver(() => this.#watch());
    observer.observe(host, { childList: true, subtree: true });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    this.#watch();
  }

  override attributeChanged(): void {
    this.#validate();
  }

  override disconnected(): void {
    if (this.#errorOn) setCustomError(this.#errorOn, 'kp-segmented', '');
    this.#errorOn = undefined;
    if (this.#setRole) this.host.removeAttribute('role');
    this.#setRole = false;
  }

  /** Follows inputs checked from code and form resets, then validates. */
  #watch(): void {
    for (const input of this.inputs) {
      if (this.#watched.has(input)) continue;
      this.#watched.add(input);
      observeProperty(input, 'checked', () => queueMicrotask(() => this.#validate()), this.signal);
      onFormReset(input, () => this.#validate(), this.signal);
    }
    this.#validate();
  }

  /** `required`: at least one input checked; the message goes on the first input, where focus lands. */
  #validate(): void {
    const first = this.inputs[0];
    if (this.#errorOn && this.#errorOn !== first) setCustomError(this.#errorOn, 'kp-segmented', '');
    this.#errorOn = first;
    if (!first) return;
    const missing = this.host.hasAttribute('required') && !this.inputs.some(input => input.checked);
    setCustomError(first, 'kp-segmented', missing ? getLocale().text.required : '');
  }
}
