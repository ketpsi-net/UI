import {
  digitsFor,
  formatText,
  getLocale,
  KpBehavior,
  observeProperty,
  onFormReset,
  onLocaleChange,
  setCustomError,
  toLatinDigits,
  toLocalDigits,
} from '@ketpsi/ui-core';

/** Detail of `kp-tag-add`: change `value` to normalize the tag, or cancel the event to refuse it. */
export interface KpTagAddDetail {
  value: string;
}

const ERROR_SOURCE = 'kp-tags';

/**
 * A tag input: `<select multiple kp-tags>` shown as a box of chips with a text box to type new ones, like PrimeNG's
 * `p-chips`. Each tag is a selected option of the select, so `name`, `FormData` (one entry per tag), `getFormValue` (an
 * array), `required`, form reset and `kp-field` work as for any `<select multiple>`. Options already in the markup
 * with `selected` are the first tags; an option that isn't selected is taken back when its value is typed.
 *
 * - Enter adds the typed text; so does leaving the box, unless `add-on-blur="false"`. Pasted lines become tags.
 * - `separator`: characters that also end a tag as they are typed or pasted (`","`; a `,` also accepts `،`).
 * - `duplicates`: allow the same tag twice (refused by default: the existing chip flashes).
 * - `transform="upper" | "lower"`, `pattern` (the whole tag must match), `max` (how many tags at most).
 * - `placeholder`, `suggestions` (the id of a `<datalist>` the text box offers).
 * - `kp-tag-add` (cancelable, `detail: { value }`) fires on the select before a tag is added.
 *
 * Tags are trimmed and kept in Latin digits; chips show the digits of their place.
 */
export class KpTags extends KpBehavior<HTMLSelectElement> {
  static readonly attribute = 'kp-tags';
  static readonly hosts = ['select'];
  static readonly observedAttributes = ['placeholder', 'suggestions'];

  #box: HTMLElement | undefined;
  #input: HTMLInputElement | undefined;
  /** Options this behavior made for typed tags: removed, not just unselected, when their tag goes. */
  readonly #created = new WeakSet<HTMLOptionElement>();
  readonly #watched = new WeakSet<HTMLOptionElement>();
  readonly #chipOf = new WeakMap<HTMLOptionElement, HTMLElement>();
  /** The last chip, marked by a first Backspace in an empty text box; a second one removes it. */
  #armed: HTMLOptionElement | undefined;
  #queued = false;

  /** The tags, in order. Setting them fires no event, like setting a select's value. */
  get tags(): string[] {
    return this.#tagOptions().map(option => option.value);
  }

  set tags(values: readonly string[]) {
    const wanted = [...new Set(values.map(value => String(value)))];
    for (const option of this.#tagOptions()) {
      if (!wanted.includes(option.value)) this.#drop(option);
    }
    for (const value of wanted) this.#option(value).selected = true;
    // The select's option order is the tags' order.
    const order = wanted.map(value => this.#find(value)!);
    if (order.some((option, index) => this.#tagOptions()[index] !== option)) this.host.append(...order);
    this.#render();
  }

  /** Adds a tag as if typed (normalized, checked, `kp-tag-add`); returns whether it was added. */
  add(text: string): boolean {
    const added = this.#add(text);
    if (added) this.#changed();
    return added;
  }

  /** Removes a tag; returns whether there was one. Fires `input` and `change`. */
  remove(value: string): boolean {
    const option = this.#tagOptions().find(item => item.value === value);
    if (!option) return false;
    this.#drop(option);
    this.#changed();
    return true;
  }

  override connected(): void {
    const host = this.host;
    host.multiple = true;
    host.setAttribute('data-kp-enhanced', '');
    host.setAttribute('aria-hidden', 'true');
    host.tabIndex = -1;
    this.#build();

    const options = { signal: this.signal };
    // A click on the field's label, or a form showing its first invalid control, focuses the select.
    host.addEventListener('focus', () => this.#input?.focus(), options);
    onLocaleChange(() => this.#render(), this.signal);
    onFormReset(host, () => {
      // The browser put back each option's `selected` from the markup; typed tags are left unselected.
      for (const option of [...host.options]) if (this.#created.has(option) && !option.selected) option.remove();
      if (this.#input) this.#input.value = '';
      setCustomError(host, ERROR_SOURCE, '');
      this.#render();
    }, this.signal);
    observeProperty(host, 'value', () => this.#queue(), this.signal);
    const observer = new MutationObserver(() => this.#queue());
    observer.observe(host, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'required', 'label', 'aria-invalid', 'aria-describedby'] });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    this.#render();
  }

  override attributeChanged(): void {
    if (this.#box) this.#render();
  }

  override disconnected(): void {
    this.#box?.remove();
    this.#box = undefined;
    this.#input = undefined;
    const host = this.host;
    host.removeAttribute('data-kp-enhanced');
    host.removeAttribute('aria-hidden');
    host.removeAttribute('tabindex');
    setCustomError(host, ERROR_SOURCE, '');
  }

  // ---- building ------------------------------------------------------------------------------------------------

  #build(): void {
    const box = document.createElement('div');
    box.setAttribute('kp-tags-box', '');
    const input = document.createElement('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.setAttribute('kp-tags-input', '');
    // A part of this control, not a field control of its own: the field and the themes leave it unstyled.
    input.setAttribute('data-kp-bare', '');
    box.append(input);
    this.host.after(box);
    this.#box = box;
    this.#input = input;

    const options = { signal: this.signal };
    box.addEventListener('click', event => this.#onClick(event), options);
    input.addEventListener('keydown', event => this.#onKey(event), options);
    input.addEventListener('input', () => this.#onInput(), options);
    input.addEventListener('paste', event => this.#onPaste(event), options);
    input.addEventListener('blur', () => {
      this.#arm(undefined);
      if (this.host.getAttribute('add-on-blur') !== 'false' && input.value.trim() && this.#add(input.value)) {
        input.value = '';
        this.#changed();
      }
    }, options);
  }

  // ---- tags ----------------------------------------------------------------------------------------------------

  #options(): HTMLOptionElement[] {
    const options = [...this.host.options];
    for (const option of options) {
      if (this.#watched.has(option)) continue;
      // Code sets `selected` without an event.
      this.#watched.add(option);
      observeProperty(option, 'selected', () => this.#queue(), this.signal);
    }
    return options;
  }

  #tagOptions(): HTMLOptionElement[] {
    return this.#options().filter(option => option.selected);
  }

  #find(value: string): HTMLOptionElement | undefined {
    return this.#options().find(option => option.value === value);
  }

  /** The option of a value: an existing one, or a new one at the end. */
  #option(value: string): HTMLOptionElement {
    const existing = this.#find(value);
    if (existing) return existing;
    const option = new Option(value, value);
    this.#created.add(option);
    this.host.append(option);
    this.#options();
    return option;
  }

  #drop(option: HTMLOptionElement): void {
    if (this.#created.has(option)) option.remove();
    else option.selected = false;
    if (this.#armed === option) this.#armed = undefined;
  }

  #normalize(text: string): string {
    let value = toLatinDigits(text).trim().replace(/\s+/g, ' ');
    const transform = this.host.getAttribute('transform');
    if (transform === 'upper') value = value.toLocaleUpperCase();
    else if (transform === 'lower') value = value.toLocaleLowerCase();
    return value;
  }

  /** Adds one tag without firing `change`; on refusal shows why. */
  #add(text: string): boolean {
    const host = this.host;
    if (host.disabled) return false;
    const { text: locale } = getLocale();
    let value = this.#normalize(text);
    if (!value) return false;
    const detail: KpTagAddDetail = { value };
    if (!host.dispatchEvent(new CustomEvent<KpTagAddDetail>('kp-tag-add', { detail, bubbles: true, cancelable: true }))) return false;
    value = this.#normalize(detail.value);
    if (!value) return false;

    const tags = this.#tagOptions();
    const same = tags.find(option => option.value === value);
    if (same && !host.hasAttribute('duplicates')) {
      this.#flash(same);
      return true; // already there: the text is used up
    }
    const pattern = host.getAttribute('pattern');
    if (pattern && !this.#matches(pattern, value)) {
      this.#refuse(formatText(locale.tagInvalid, { tag: toLocalDigits(value, digitsFor(host)) }));
      return false;
    }
    const max = Number(host.getAttribute('max'));
    if (host.hasAttribute('max') && Number.isFinite(max) && tags.length >= max) {
      this.#refuse(formatText(locale.tagLimit, { max: toLocalDigits(String(max), digitsFor(host)) }));
      return false;
    }
    if (same) {
      // A duplicate needs an option of its own.
      const option = new Option(value, value, false, true);
      this.#created.add(option);
      host.append(option);
      this.#options();
    } else {
      const option = this.#option(value);
      option.selected = true;
      // An option taken back from the markup goes last, where the new tag is typed.
      if (option !== host.options[host.options.length - 1]) host.append(option);
    }
    setCustomError(host, ERROR_SOURCE, '');
    return true;
  }

  #matches(pattern: string, value: string): boolean {
    try {
      return new RegExp(`^(?:${pattern})$`, 'u').test(value);
    } catch {
      return true; // an invalid pattern checks nothing, like a native input's
    }
  }

  /** Keeps the typed text and shows `message` as the field's error. */
  #refuse(message: string): void {
    setCustomError(this.host, ERROR_SOURCE, message);
    this.host.checkValidity(); // fires `invalid`, which kp-field shows
  }

  #flash(option: HTMLOptionElement): void {
    const chip = this.#chipOf.get(option);
    if (!chip) return;
    chip.removeAttribute('data-flash');
    void chip.offsetWidth; // restart the animation
    chip.setAttribute('data-flash', '');
    setTimeout(() => chip.removeAttribute('data-flash'), 700);
  }

  #changed(): void {
    this.host.dispatchEvent(new Event('input', { bubbles: true }));
    this.host.dispatchEvent(new Event('change', { bubbles: true }));
    this.#render();
  }

  // ---- events --------------------------------------------------------------------------------------------------

  #separators(): string[] {
    const attribute = this.host.getAttribute('separator') ?? '';
    const chars = [...attribute];
    if (chars.includes(',')) chars.push('،');
    return chars;
  }

  /** A text box drops line breaks, so pasted lines are split here, before they reach it. */
  #onPaste(event: ClipboardEvent): void {
    const pasted = event.clipboardData?.getData('text/plain') ?? '';
    if (!/[\r\n]/.test(pasted)) return;
    event.preventDefault();
    const input = this.#input!;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    this.#split(`${input.value.slice(0, start)}${pasted}${input.value.slice(end)}`);
  }

  #onInput(): void {
    this.#split(this.#input!.value);
  }

  /** Makes tags of the separated parts of `text`; the unfinished rest (and refused parts) stay in the text box. */
  #split(text: string): void {
    const input = this.#input!;
    this.#arm(undefined);
    // A refused tag's message goes as soon as the text changes.
    setCustomError(this.host, ERROR_SOURCE, '');
    const separators = [...this.#separators(), '\n', '\r'];
    if (!separators.some(separator => text.includes(separator))) {
      if (input.value !== text) input.value = text;
      return;
    }
    const parts = text.split(new RegExp(`[${separators.map(char => char.replace(/[\\\]^-]/g, '\\$&')).join('')}]`));
    const rest = parts.pop() ?? '';
    let added = false;
    const refused: string[] = [];
    for (const part of parts) {
      if (!part.trim()) continue;
      if (this.#add(part)) added = true;
      else refused.push(part.trim());
    }
    input.value = [...refused, rest].filter(Boolean).join(this.#separators()[0] ?? ' ');
    if (added) this.#changed();
  }

  #onKey(event: KeyboardEvent): void {
    const input = this.#input!;
    if (event.key === 'Enter' && !event.isComposing) {
      if (!input.value.trim()) return; // an empty box leaves Enter to the form
      event.preventDefault();
      event.stopPropagation(); // not also a kp-form's Enter navigation
      if (this.#add(input.value)) {
        input.value = '';
        this.#changed();
      }
    } else if (event.key === 'Backspace' && input.value === '' && input.selectionStart === 0) {
      const last = this.#tagOptions().at(-1);
      if (!last || this.host.disabled) return;
      event.preventDefault();
      if (this.#armed === last) {
        this.#drop(last);
        this.#changed();
      } else this.#arm(last);
    } else if (event.key === 'Escape' && this.#armed) {
      this.#arm(undefined);
      event.stopPropagation();
    }
  }

  #arm(option: HTMLOptionElement | undefined): void {
    if (this.#armed === option) return;
    if (this.#armed) this.#chipOf.get(this.#armed)?.removeAttribute('data-armed');
    this.#armed = option;
    if (option) this.#chipOf.get(option)?.setAttribute('data-armed', '');
  }

  #onClick(event: MouseEvent): void {
    const remove = (event.target as Element).closest('[kp-tag-remove]');
    if (remove) {
      const chip = remove.closest<HTMLElement>('[kp-tag]');
      const option = this.#tagOptions().find(item => this.#chipOf.get(item) === chip);
      if (option && !this.host.disabled) {
        this.#drop(option);
        this.#changed();
      }
    }
    if (!this.host.disabled) this.#input?.focus();
  }

  // ---- rendering -----------------------------------------------------------------------------------------------

  #queue(): void {
    if (this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => {
      this.#queued = false;
      this.#render();
    });
  }

  #render(): void {
    const box = this.#box;
    const input = this.#input;
    if (!box || !input) return;
    const host = this.host;
    const { text } = getLocale();
    const digits = digitsFor(host);
    const disabled = host.disabled;

    const chips = this.#tagOptions().map(option => {
      let chip = this.#chipOf.get(option);
      if (!chip) {
        chip = document.createElement('span');
        chip.setAttribute('kp-tag', '');
        const label = document.createElement('span');
        label.setAttribute('kp-tag-text', '');
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.tabIndex = -1;
        remove.setAttribute('kp-tag-remove', '');
        chip.append(label, remove);
        this.#chipOf.set(option, chip);
      }
      const shown = toLocalDigits(option.text || option.value, digits);
      chip.firstElementChild!.textContent = shown;
      const remove = chip.lastElementChild as HTMLButtonElement;
      remove.setAttribute('aria-label', formatText(text.removeTag, { tag: shown }));
      remove.disabled = disabled;
      chip.toggleAttribute('data-armed', option === this.#armed);
      return chip;
    });
    const current = [...box.children];
    const wanted = [...chips, input];
    if (current.length !== wanted.length || wanted.some((element, index) => current[index] !== element)) {
      const focused = document.activeElement === input;
      box.replaceChildren(...wanted);
      if (focused) input.focus();
    }

    box.toggleAttribute('data-disabled', disabled);
    input.disabled = disabled;
    const placeholder = host.getAttribute('placeholder');
    if (placeholder) input.placeholder = placeholder;
    else input.removeAttribute('placeholder');
    const suggestions = host.getAttribute('suggestions');
    if (suggestions) input.setAttribute('list', suggestions);
    else input.removeAttribute('list');

    // The text box is what a screen reader reaches: it carries the field's label, state and the tags.
    const label = host.labels?.[0];
    if (label) input.setAttribute('aria-label', [label.textContent?.trim(), ...chips.map(chip => chip.firstElementChild!.textContent)].filter(Boolean).join(listSeparator()));
    for (const name of ['aria-describedby', 'aria-invalid'] as const) {
      const value = host.getAttribute(name);
      if (value === null) input.removeAttribute(name);
      else input.setAttribute(name, value);
    }
    if (host.required) input.setAttribute('aria-required', 'true');
    else input.removeAttribute('aria-required');
  }
}

/** Between the names in a spoken list: the Arabic comma in languages written with the Arabic script. */
function listSeparator(): string {
  return /^(ar|ckb|fa|ps|sd|ug|ur)\b/i.test(getLocale().code) ? '، ' : ', ';
}
