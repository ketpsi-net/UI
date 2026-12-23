import {
  digitsFor,
  ensureId,
  getLocale,
  getLookup,
  hidePopover,
  type KpAnyLookup,
  KpBehavior,
  normalizeSearch,
  onLocaleChange,
  isAnchorInView,
  placeFloating,
  showPopover,
  toLocalDigits,
} from '@ketpsi/ui-core';
import { markBusy } from '../busy/busy';

/** At most this many suggestions are shown; typing more narrows them. */
const MAX_SUGGESTIONS = 50;
/** Wait for a pause in typing before asking the server. */
const SERVER_DELAY = 250;

interface Suggestion {
  readonly item: unknown;
  readonly text: string;
}

/**
 * `<input kp-autocomplete="name">`: a text input that suggests items of the lookup registered under `name` while the
 * user types. Unlike `kp-lookup`, any text is allowed; a suggestion only fills the text in.
 *
 * - `min-length`: characters typed before suggestions show (default 1; `0` shows them on focus too).
 * - `lookup-params`: JSON passed to the lookup's `load` (or set the `params` property).
 * - `server-search`: ask `load` again for every pause in typing, with the text in `context.query`, instead of
 *   loading every item once and filtering here. Use it for long lists.
 *
 * Choosing a suggestion sets the input's text to the item's `display` text, fires `input` and `change`, then
 * `kp-autocomplete-select` with `{ item, value }`. `selectedItem` is that item until the user edits the text.
 *
 * ```html
 * <div kp-field>
 *   <label>Payee bank</label>
 *   <input kp-autocomplete="bank" name="payeeBank">
 * </div>
 * ```
 */
export class KpAutocomplete extends KpBehavior<HTMLInputElement> {
  static readonly attribute = 'kp-autocomplete';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['lookup-params', 'server-search', 'loading'];

  /** Releases the busy ring held while the app sets `loading`. */
  #releaseLoading: (() => void) | undefined;

  #popup!: HTMLElement;
  #list!: HTMLUListElement;
  #status!: HTMLElement;
  /** Items loaded once for filtering here; `null` until loaded, or always with `server-search`. */
  #items: readonly unknown[] | null = null;
  #itemsLoading: Promise<readonly unknown[]> | null = null;
  #suggestions: Suggestion[] = [];
  #active = -1;
  #selectedItem: unknown = null;
  #params: unknown = undefined;
  #paramsSetByProperty = false;
  #loadController: AbortController | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Attributes this behavior set on the input, so it removes only those. */
  readonly #added: string[] = [];
  #connected = false;

  /** The item of the last chosen suggestion, or `null` once the text was edited. */
  get selectedItem(): unknown {
    return this.#selectedItem;
  }

  /** Params for `load`; an alternative to `lookup-params` for non-JSON values. */
  get params(): unknown {
    return this.#params;
  }

  set params(value: unknown) {
    this.#params = value;
    this.#paramsSetByProperty = true;
    this.#forgetItems();
  }

  get isOpen(): boolean {
    return this.host.getAttribute('aria-expanded') === 'true';
  }

  override connected(): void {
    const input = this.host;
    this.#popup = document.createElement('div');
    this.#popup.setAttribute('kp-lookup-popup', '');
    this.#popup.setAttribute('data-kp-autocomplete', '');
    this.#popup.setAttribute('popover', 'manual');
    this.#popup.hidden = true;
    this.#list = document.createElement('ul');
    this.#list.setAttribute('kp-lookup-list', '');
    this.#list.setAttribute('role', 'listbox');
    this.#status = document.createElement('p');
    this.#status.setAttribute('kp-lookup-status', '');
    this.#status.setAttribute('role', 'status');
    this.#status.hidden = true;
    this.#popup.append(this.#list, this.#status);
    input.after(this.#popup);

    this.#set('role', 'combobox');
    this.#set('aria-autocomplete', 'list');
    this.#set('aria-controls', ensureId(this.#list, 'kp-autocomplete-list'));
    this.#set('autocomplete', 'off');
    input.setAttribute('aria-expanded', 'false');
    const labelId = input.labels?.[0] ? ensureId(input.labels[0], 'kp-label') : null;
    if (labelId) this.#list.setAttribute('aria-labelledby', labelId);

    this.#listen();
    this.#connected = true;
    this.#syncLoading();
  }

  override attributeChanged(name: string, _oldValue: string | null, newValue: string | null): void {
    if (name === 'loading') {
      if (this.#connected) this.#syncLoading();
      return;
    }
    if (name === 'lookup-params' && !this.#paramsSetByProperty) this.#params = newValue === null ? undefined : parseJson(newValue);
    if (this.#connected) this.#forgetItems();
  }

  override disconnected(): void {
    clearTimeout(this.#timer);
    this.#loadController?.abort();
    this.#popup.remove();
    for (const name of this.#added) this.host.removeAttribute(name);
    this.host.removeAttribute('aria-expanded');
    this.host.removeAttribute('aria-activedescendant');
    this.#releaseLoading?.();
    this.#releaseLoading = undefined;
  }

  /** `loading` set by the app: the busy ring runs around the input, as on a loading kp-button. */
  #syncLoading(): void {
    const loading = this.host.hasAttribute('loading');
    if (loading && !this.#releaseLoading) this.#releaseLoading = markBusy(this.host, { interactive: true });
    else if (!loading && this.#releaseLoading) {
      this.#releaseLoading();
      this.#releaseLoading = undefined;
    }
  }

  /** Opens the suggestions for the current text. */
  open(): void {
    this.#refresh(true);
  }

  close(): void {
    clearTimeout(this.#timer);
    this.#loadController?.abort();
    if (!this.isOpen) return;
    this.host.setAttribute('aria-expanded', 'false');
    this.host.removeAttribute('aria-activedescendant');
    hidePopover(this.#popup);
  }

  #set(name: string, value: string): void {
    if (this.host.hasAttribute(name)) return;
    this.host.setAttribute(name, value);
    this.#added.push(name);
  }

  #listen(): void {
    const input = this.host;
    const options = { signal: this.signal };
    input.addEventListener(
      'input',
      event => {
        if ((event as Event & { kpChosen?: boolean }).kpChosen) return;
        this.#selectedItem = null;
        this.#refresh(false);
      },
      options,
    );
    input.addEventListener('focus', () => this.#minLength() === 0 && this.#refresh(true), options);
    input.addEventListener('keydown', event => this.#onKeydown(event), options);
    input.addEventListener('blur', () => this.close(), options);
    // Keep focus in the input while choosing with the pointer.
    this.#popup.addEventListener('pointerdown', event => event.preventDefault(), options);
    this.#list.addEventListener(
      'click',
      event => {
        const option = (event.target as Element).closest<HTMLElement>('[role="option"]');
        if (option) this.#choose(Number(option.dataset['index']));
      },
      options,
    );
    const reposition = () => this.isOpen && this.#position();
    addEventListener('resize', reposition, options);
    // Follows the input while it scrolls; closes once the input is scrolled out of sight.
    addEventListener('scroll', event => {
      if (!this.isOpen || (event.target instanceof Node && this.#list.contains(event.target))) return;
      if (isAnchorInView(this.host)) this.#position();
      else this.close();
    }, { ...options, capture: true, passive: true });
    onLocaleChange(() => this.isOpen && this.#render(), this.signal);
  }

  #onKeydown(event: KeyboardEvent): void {
    const count = this.#suggestions.length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        if (!this.isOpen) {
          this.#refresh(true);
        } else if (count > 0) {
          const step = event.key === 'ArrowDown' ? 1 : -1;
          this.#active = this.#active === -1 && step === -1 ? count - 1 : (this.#active + step + count) % count;
          this.#highlight();
        }
        break;
      case 'Enter':
        // Only when a suggestion is highlighted; otherwise Enter does what it does in the form (kp-form moves on).
        if (!this.isOpen || this.#active < 0) return;
        this.#choose(this.#active);
        break;
      case 'Escape':
        if (!this.isOpen) return;
        this.close();
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  #minLength(): number {
    const value = Number(this.host.getAttribute('min-length') ?? '1');
    return Number.isFinite(value) && value >= 0 ? value : 1;
  }

  /** Shows the suggestions for the current text, after a pause in typing for server searches. */
  #refresh(immediate: boolean): void {
    clearTimeout(this.#timer);
    const query = this.host.value.trim();
    if (query.length < this.#minLength() || this.host.disabled || this.host.readOnly) {
      this.close();
      return;
    }
    const server = this.host.hasAttribute('server-search');
    if (server && !immediate) this.#timer = setTimeout(() => void this.#search(query), SERVER_DELAY);
    else void this.#search(query);
  }

  async #search(query: string): Promise<void> {
    const definition = getLookup(this.host.getAttribute(KpAutocomplete.attribute) ?? '');
    if (!definition) {
      console.warn(`KetPsi.UI: no lookup is registered as "${this.host.getAttribute(KpAutocomplete.attribute)}". Register it with KetPsiUI.lookup().`, this.host);
      return;
    }
    this.#show();
    let items: readonly unknown[];
    try {
      if (this.host.hasAttribute('server-search')) {
        this.#setStatus(getLocale().text.loading);
        this.#loadController?.abort();
        const controller = new AbortController();
        this.#loadController = controller;
        const release = markBusy(this.host, { interactive: true });
        try {
          items = await definition.load(this.#params as never, { signal: controller.signal, query });
        } finally {
          release();
        }
        if (controller.signal.aborted) return;
      } else {
        if (!this.#items) this.#setStatus(getLocale().text.loading);
        items = await this.#allItems(definition);
      }
    } catch {
      if (this.isOpen) this.#setStatus(getLocale().text.loadFailed);
      return;
    }
    // The text may have changed while loading; only the latest search shows.
    if (!this.isOpen || this.host.value.trim() !== query) return;
    this.#suggestions = this.#match(definition, items, query);
    this.#active = -1;
    this.#render();
  }

  #allItems(definition: KpAnyLookup): Promise<readonly unknown[]> {
    if (this.#items) return Promise.resolve(this.#items);
    if (!this.#itemsLoading) {
      const controller = new AbortController();
      this.signal.addEventListener('abort', () => controller.abort(), { once: true });
      this.#itemsLoading = Promise.resolve(definition.load(this.#params as never, { signal: controller.signal })).then(
        items => (this.#items = items),
        error => {
          this.#itemsLoading = null; // try again next time
          throw error;
        },
      );
    }
    return this.#itemsLoading;
  }

  #forgetItems(): void {
    this.#items = null;
    this.#itemsLoading = null;
  }

  /** Items whose search fields (or display text) contain the query; with `server-search` the server already matched. */
  #match(definition: KpAnyLookup, items: readonly unknown[], query: string): Suggestion[] {
    const server = this.host.hasAttribute('server-search');
    const fields = definition.search ?? [];
    const needle = normalizeSearch(query);
    const result: Suggestion[] = [];
    for (const item of items) {
      const text = definition.display(item as never);
      const haystack = fields.length > 0 ? fields.map(field => String(field(item as never) ?? '')).join(' ') : text;
      if (!server && needle !== '' && !normalizeSearch(haystack).includes(needle)) continue;
      result.push({ item, text });
      if (result.length === MAX_SUGGESTIONS) break;
    }
    return result;
  }

  #show(): void {
    if (this.isOpen) return;
    this.host.setAttribute('aria-expanded', 'true');
    showPopover(this.#popup);
    this.#position();
  }

  #render(): void {
    const fragment = document.createDocumentFragment();
    this.#suggestions.forEach((suggestion, index) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.id = `${this.#list.id}-${index}`;
      li.dataset['index'] = String(index);
      li.textContent = toLocalDigits(suggestion.text, digitsFor(this.host));
      li.setAttribute('aria-selected', 'false');
      fragment.append(li);
    });
    this.#list.replaceChildren(fragment);
    this.#setStatus(this.#suggestions.length === 0 ? getLocale().text.noResults : '');
    this.#highlight();
    this.#position();
  }

  #setStatus(message: string): void {
    this.#status.textContent = message;
    this.#status.hidden = message === '';
  }

  #highlight(): void {
    const options = this.#list.querySelectorAll<HTMLElement>('[role="option"]');
    options.forEach((option, index) => {
      const active = index === this.#active;
      option.toggleAttribute('data-active', active);
      option.setAttribute('aria-selected', String(active));
    });
    const active = options[this.#active];
    if (active) {
      this.host.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView?.({ block: 'nearest' });
    } else {
      this.host.removeAttribute('aria-activedescendant');
    }
  }

  #choose(index: number): void {
    const suggestion = this.#suggestions[index];
    if (!suggestion) return;
    const definition = getLookup(this.host.getAttribute(KpAutocomplete.attribute) ?? '');
    this.close();
    this.#selectedItem = suggestion.item;
    this.host.value = suggestion.text;
    // Frameworks listen for input and change; this input is not typing, so it must not reopen the list.
    const input = Object.assign(new Event('input', { bubbles: true }), { kpChosen: true });
    this.host.dispatchEvent(input);
    this.host.dispatchEvent(new Event('change', { bubbles: true }));
    this.host.dispatchEvent(
      new CustomEvent('kp-autocomplete-select', {
        bubbles: true,
        detail: { item: suggestion.item, value: definition ? definition.value(suggestion.item as never) : undefined },
      }),
    );
  }

  #position(): void {
    placeFloating(this.host, this.#popup, { placement: 'bottom', matchWidth: true });
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
