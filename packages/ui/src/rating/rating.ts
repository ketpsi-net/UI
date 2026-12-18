import { formatText, getLocale, KpBehavior, observeProperty, onFormReset, onLocaleChange, setCustomError } from '@ketpsi-net/ui-core';

let counter = 0;

/**
 * `kp-rating` on a `<fieldset>` (or a `<div>`) shows a row of stars over a native radio group: the chosen star and
 * every star before it are filled, and hovering previews another value.
 *
 * - **Short markup:** with no radios inside, the behavior generates `max` (default 5) radios, one per star, with the
 *   values `1..max`, each in a `<label>` and named by the localized `ratingStar` text ("3 of 5", in the locale's
 *   digits). `name` on the host is the radios' name (a unique one is made up when it is missing), `value` the star
 *   chosen at first and `required` asks for a rating, with the localized message.
 * - **Your own radios:** write the labels and radios yourself (`<label><input type="radio" name="score" value="1"></label>`,
 *   one per star, in order) and nothing is generated. A radio with no text and no `aria-label` still gets the star name.
 * - **Keyboard and forms** come from the radios: arrow keys move and choose, forms submit the value, `getFormValue`
 *   reads it, a form reset restores it, and `disabled` on the fieldset disables every star.
 * - **Clearing:** clicking the chosen star clears the rating (so does Delete or Backspace on a star), unless the
 *   group is `required`.
 * - **`readonly`** shows the value and changes nothing: no hover preview, no click, no keyboard choice.
 * - `size="sm"` makes the stars smaller.
 *
 * `value` is the chosen number, or `null`. Assigning it fires no events, like assigning `checked`.
 *
 * ```html
 * <fieldset kp-rating name="score" max="5" value="3"><legend>Score</legend></fieldset>
 * ```
 */
export class KpRating extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-rating';
  static readonly hosts = ['fieldset', 'div'];
  static readonly observedAttributes = ['max', 'value', 'required', 'readonly', 'disabled', 'name'];

  /** Whether the radios were generated from `max` (and so are rebuilt when it changes), or written by the author. */
  #generated = false;
  #uniqueName = `kp-rating-${++counter}`;
  /** The radio that was checked before the current click: a click on it clears the rating. */
  #last: HTMLInputElement | undefined;
  #watched = new WeakSet<HTMLInputElement>();
  /** Radios whose accessible name this behavior set. */
  #named = new Set<HTMLInputElement>();
  #errorOn: HTMLInputElement | undefined;
  #setRole = false;
  /** Set once `connected` ran, so attribute reports that come before it are ignored. */
  #ready = false;

  /** The star radios, in document order. */
  get inputs(): HTMLInputElement[] {
    return [...this.host.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  }

  /** The chosen star (1-based, as the radio's value), or `null`. */
  get value(): number | null {
    const checked = this.inputs.find(input => input.checked);
    if (!checked) return null;
    const value = Number(checked.value);
    return Number.isFinite(value) ? value : null;
  }

  /** Chooses the star with this value (compared as text); `null`, or a value no star has, clears the rating. */
  set value(value: number | string | null | undefined) {
    const wanted = value === null || value === undefined || value === '' ? undefined : String(value);
    for (const input of this.inputs) input.checked = wanted !== undefined && input.value === wanted;
    this.#sync();
  }

  /** The number of stars. */
  get max(): number {
    const max = Math.floor(Number(this.host.getAttribute('max')));
    return Number.isFinite(max) && max >= 1 ? Math.min(max, 20) : 5;
  }

  override connected(): void {
    const host = this.host;
    if (!(host instanceof HTMLFieldSetElement) && !host.hasAttribute('role')) {
      host.setAttribute('role', 'radiogroup');
      this.#setRole = true;
    }
    const options = { signal: this.signal };
    // Capture: validity is right before kp-field (on the same fieldset) reads it on `input` and `change`.
    for (const type of ['input', 'change']) host.addEventListener(type, () => this.#sync(), { ...options, capture: true });
    // Capture: a readonly rating undoes the click before anything else sees a change.
    host.addEventListener('click', event => this.#click(event), { ...options, capture: true });
    host.addEventListener('keydown', event => this.#keydown(event), options);
    onLocaleChange(() => this.#names(), this.signal);
    const observer = new MutationObserver(() => this.#refresh());
    observer.observe(host, { childList: true, subtree: true });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    this.#build(host.getAttribute('value'));
    this.#refresh();
  }

  override attributeChanged(name: string, _old: string | null, value: string | null): void {
    if (!this.#ready) return;
    switch (name) {
      case 'max':
        if (this.#generated) this.#build(String(this.value ?? ''));
        break;
      case 'value':
        this.value = value;
        break;
      case 'name':
        for (const input of this.inputs) if (this.#generated) input.name = this.#name();
        break;
      case 'disabled':
        this.#disable();
        break;
    }
    this.#refresh();
  }

  override disconnected(): void {
    if (this.#errorOn) setCustomError(this.#errorOn, 'kp-rating', '');
    this.#errorOn = undefined;
    for (const input of this.#named) input.removeAttribute('aria-label');
    this.#named.clear();
    if (this.#setRole) this.host.removeAttribute('role');
    this.#setRole = false;
    this.#ready = false;
  }


  #name(): string {
    return this.host.getAttribute('name') || this.#uniqueName;
  }

  /** Generates the radios when the author wrote none (or rebuilds the ones it generated), checking `initial`. */
  #build(initial: string | null): void {
    const host = this.host;
    this.#ready = true;
    if (!this.#generated && this.inputs.length > 0) return;
    this.#generated = true;
    const name = this.#name();
    const labels: HTMLLabelElement[] = [];
    for (let index = 1; index <= this.max; index += 1) {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      input.value = String(index);
      input.defaultChecked = initial !== null && initial !== '' && Number(initial) === index;
      const label = document.createElement('label');
      label.append(input);
      labels.push(label);
    }
    for (const label of host.querySelectorAll(':scope > label')) label.remove();
    host.append(...labels);
  }

  /** Follows radios added later and radios checked from code, names them and validates. */
  #refresh(): void {
    for (const input of this.inputs) {
      if (this.#watched.has(input)) continue;
      this.#watched.add(input);
      observeProperty(input, 'checked', () => queueMicrotask(() => this.#sync()), this.signal);
      onFormReset(input, () => queueMicrotask(() => this.#sync()), this.signal);
    }
    this.#names();
    this.#disable();
    this.#sync();
  }

  /** The accessible name of each star without a text or a name of its own: "3 of 5", in the locale's digits. */
  #names(): void {
    const inputs = this.inputs;
    const text = getLocale().text.ratingStar;
    inputs.forEach((input, index) => {
      const own = !this.#named.has(input) && (input.hasAttribute('aria-label') || input.hasAttribute('aria-labelledby') || (input.labels?.[0]?.textContent ?? '').trim() !== '');
      if (own) return;
      input.setAttribute('aria-label', formatText(text, { value: index + 1, max: inputs.length }));
      this.#named.add(input);
    });
  }

  /** A `div` host has no native `disabled`: its attribute disables the radios. */
  #disable(): void {
    if (this.host instanceof HTMLFieldSetElement) return;
    const disabled = this.host.hasAttribute('disabled');
    for (const input of this.inputs) input.disabled = disabled;
  }


  /** Remembers the checked radio (a click on it clears) and validates `required`; the message goes on the first radio. */
  #sync(): void {
    const inputs = this.inputs;
    this.#last = inputs.find(input => input.checked);
    const first = inputs[0];
    if (this.#errorOn && this.#errorOn !== first) setCustomError(this.#errorOn, 'kp-rating', '');
    this.#errorOn = first;
    if (!first) return;
    const missing = this.host.hasAttribute('required') && !this.#last;
    setCustomError(first, 'kp-rating', missing ? getLocale().text.required : '');
  }

  #click(event: MouseEvent): void {
    const input = event.target instanceof HTMLInputElement && event.target.type === 'radio' ? event.target : undefined;
    if (!input || !this.inputs.includes(input)) return;
    if (this.host.hasAttribute('readonly')) {
      // Cancelling a radio's click puts back the checked state it had before.
      event.preventDefault();
      return;
    }
    // The click is capturing, after the radio was checked but before `change`: `#last` is still the previous star.
    if (input === this.#last && !this.host.hasAttribute('required')) this.#clear();
  }

  #keydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const readonly = this.host.hasAttribute('readonly');
    if (readonly && (event.key.startsWith('Arrow') || event.key === ' ' || event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      return;
    }
    if ((event.key === 'Delete' || event.key === 'Backspace') && !readonly && !this.host.hasAttribute('required') && event.target instanceof HTMLInputElement && this.inputs.includes(event.target)) {
      event.preventDefault();
      if (this.#last) this.#clear();
    }
  }

  /** Unchecks the rating as the user would: with `input` and `change` events. */
  #clear(): void {
    const input = this.#last;
    if (!input) return;
    input.checked = false;
    this.#sync();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
