import {
  buildLookupTree,
  digitsFor,
  getLocale,
  getLookup,
  isHierarchical,
  type KpAnyLookup,
  KpBehavior,
  type KpFormValueProvider,
  type KpLookupSelectable,
  type KpLookupTree,
  type KpLookupTreeSource,
  observeProperty,
  onFormReset,
  onLocaleChange,
  onLookupRegistered,
  setPropertySilently,
  toLocalDigits,
} from '@ketpsi/ui-core';
import { markBusy } from '../busy/busy';
import { LookupPicker } from './lookup-picker';

const GENERATED = 'data-kp-generated';

/**
 * `<select kp-lookup="name">`: fills a native select from the lookup registered under `name`
 * (`KetPsiUI.lookup(name, defineLookup({ load, value, display, search }))`).
 *
 * - `lookup-params`: JSON passed to `load`; changing it reloads. Set the `params` property for objects.
 * - `all-value`: adds an "All" option with this value (JSON, e.g. `-1`).
 * - `no-empty`: no leading empty option (by default there is one, so `required` works).
 * - `searchable`: force the search popup; it is on by default when the lookup defines `search` fields.
 * - `multiple` (the native attribute): several items can be chosen. It always uses the popup, whose list stays open
 *   while items are checked, and shows the chosen items as chips. `formValue` is then an array, there is no empty
 *   option, and `all-value` is ignored.
 *
 * A definition with `parent` or `children` makes it a tree (always in the popup; see `LookupPicker`):
 * - `selectable`: `any` (default) or `leaf`. Which items can be chosen: with `leaf` only items without children; with
 *   `multiple`, the value then holds leaves only and a parent's check box is a shortcut for its leaves. With `any` a
 *   chosen parent is in the value together with all its descendants.
 * - `show-path`: the closed field and the chips show the path (`Assets › Cash`) instead of the item's text.
 * - `expand-all`: the popup opens with every parent expanded (by default only the ancestors of the chosen items are).
 *
 * `server-search` (flat lookups; a tree ignores it): nothing is loaded up front. Each pause in typing in the popup's
 * search box calls `load` with the text in `context.query`, once at least `min-length` characters (default 1) are
 * typed; the server's items are the list. Chosen items stay as options, so the value and its text survive the next
 * search. A value set before its item is known (from code, a form, a saved record) calls `load` with
 * `context.values`, to fetch just those items.
 *
 * The select stays the source of truth for forms and validation. `formValue` returns the typed value of the
 * selected item (not the option's string), and `selectedItem` the item itself.
 */
export class KpLookup extends KpBehavior<HTMLSelectElement> implements KpFormValueProvider {
  static readonly attribute = 'kp-lookup';
  static readonly hosts = ['select'];
  static readonly observedAttributes = ['lookup-params', 'all-value', 'no-empty', 'searchable', 'multiple', 'loading', 'selectable', 'show-path', 'expand-all', 'server-search'];

  /** Releases the busy ring held while the app sets `loading`. */
  #releaseLoading: (() => void) | undefined;
  #loadingItems = false;

  #definition: KpAnyLookup | undefined;
  #items: readonly unknown[] = [];
  #itemsByKey = new Map<string, unknown>();
  #tree: KpLookupTree | undefined;
  #params: unknown = undefined;
  #paramsSetByProperty = false;
  /** The option value code asked for before the items that contain it were loaded. */
  #pendingKey: string | null = null;
  /** With `multiple`: the option values asked for while some of them weren't loaded yet. */
  #pendingKeys: string[] | null = null;
  #loadController: AbortController | undefined;
  #loading: Promise<void> = Promise.resolve();
  #picker: LookupPicker | undefined;
  #connected = false;
  #reloadQueued = false;
  /** With `server-search`: the keys of the last search's items (what the popup lists); `null` before any search. */
  #results: ReadonlySet<string> | null = null;
  #lastQuery: string | null = null;

  /** The loaded items; of a tree, every item (parents and descendants) in tree order. */
  get items(): readonly unknown[] {
    return this.#items;
  }

  /** The hierarchy of the loaded items when the definition has `parent` or `children`, else `undefined`. */
  get tree(): KpLookupTree | undefined {
    return this.#tree;
  }

  /**
   * Whether items come from a search on the server (`server-search` on a flat lookup): nothing is loaded up front, and
   * the popup lists the items of the last `search`.
   */
  get serverSearch(): boolean {
    return this.host.hasAttribute('server-search') && !(this.#definition && isHierarchical(this.#definition));
  }

  /** With `server-search`: characters typed before searching (`min-length`, default 1; `0` searches on opening). */
  get minLength(): number {
    const value = Number(this.host.getAttribute('min-length') ?? '1');
    return Number.isFinite(value) && value >= 0 ? value : 1;
  }

  /** With `server-search`: the keys of the items the last search returned; `null` before any search. */
  get searchResults(): ReadonlySet<string> | null {
    return this.#results;
  }

  /**
   * With `server-search`: asks `load` for the items that match `query` (`context.query`). They replace the items of the
   * previous search; chosen items stay. A shorter text than `min-length` clears the results without asking. Without
   * `server-search` it does nothing: the popup filters the loaded items itself.
   */
  async search(query: string): Promise<void> {
    if (!this.serverSearch) return;
    const text = query.trim();
    if (text === this.#lastQuery && this.#results) return;
    this.#lastQuery = text;
    this.#loadController?.abort();
    if (text.length < this.minLength) {
      this.#results = null;
      this.#picker?.setStatus('ready');
      return;
    }
    const definition = this.#definition;
    if (!definition) return;
    const controller = this.#startLoad();
    this.#picker?.setStatus('loading');
    try {
      const items = await definition.load(this.#params as never, { signal: controller.signal, query: text });
      if (controller.signal.aborted) return;
      this.#results = new Set(items.map(item => String(definition.value(item as never))));
      this.#keepChosenWith(items);
      this.#picker?.setStatus('ready');
      this.host.dispatchEvent(new Event('kp-lookup-load', { bubbles: true }));
    } catch (error) {
      if (controller.signal.aborted) return;
      this.#lastQuery = null;
      this.#picker?.setStatus('failed');
      this.host.dispatchEvent(new CustomEvent('kp-lookup-error', { bubbles: true, detail: error }));
    } finally {
      if (this.#loadController === controller) this.#loadController = undefined;
    }
  }

  #startLoad(): AbortController {
    this.#loadController?.abort();
    const controller = new AbortController();
    this.#loadController = controller;
    this.signal.addEventListener('abort', () => controller.abort(), { once: true, signal: controller.signal });
    return controller;
  }

  /** With `server-search`: the given items, after the chosen ones that aren't among them; options rebuilt, choice kept. */
  #keepChosenWith(items: readonly unknown[]): void {
    const definition = this.#definition!;
    const wanted = this.#pendingKey ?? this.host.value;
    const wantedKeys = this.#pendingKeys ?? this.#selectedKeys();
    const chosen = new Set(this.host.multiple ? wantedKeys : [wanted]);
    const byKey = new Map<string, unknown>();
    for (const [key, item] of this.#itemsByKey) if (chosen.has(key)) byKey.set(key, item);
    for (const item of items) byKey.set(String(definition.value(item as never)), item);
    this.#tree = undefined;
    this.#itemsByKey = byKey;
    this.#items = [...byKey.values()];
    this.#renderOptions(wanted, wantedKeys);
  }

  /** Which items of a tree can be chosen (the `selectable` attribute; `any` unless it is `leaf`). */
  get selectable(): KpLookupSelectable {
    return this.host.getAttribute('selectable')?.trim().toLowerCase() === 'leaf' ? 'leaf' : 'any';
  }

  /** The item whose option value is `key`, or `undefined`. */
  itemForKey(key: string): unknown {
    return this.#itemsByKey.get(key);
  }

  /** The item of the selected option, or `null`. */
  get selectedItem(): unknown {
    return this.#itemsByKey.get(this.host.value) ?? null;
  }

  /** With `multiple`: the items of the selected options, in list order. */
  get selectedItems(): unknown[] {
    return [...this.host.selectedOptions].filter(option => this.#itemsByKey.has(option.value)).map(option => this.#itemsByKey.get(option.value));
  }

  /**
   * The typed value: `definition.value(item)`, the parsed `all-value`, a static option's string, or `null`.
   * With `multiple`, an array of those for every selected option.
   */
  get formValue(): unknown {
    if (this.host.multiple) return [...this.host.selectedOptions].filter(option => option.value !== '').map(option => this.#typed(option.value));
    const key = this.host.value;
    return key === '' ? null : this.#typed(key);
  }

  #typed(key: string): unknown {
    if (this.#itemsByKey.has(key)) return this.#definition!.value(this.#itemsByKey.get(key) as never);
    if (key === this.host.getAttribute('all-value')) return parseJson(key);
    return key;
  }

  /** Waits for a lookup that is not registered yet; replaced (aborted) by every new load. */
  #waiting: AbortController | undefined;

  /** Resolves when the current load has finished (successfully or not), including waiting for a lookup registered later. */
  get loaded(): Promise<void> {
    return this.#loading;
  }

  /** Params for `load`; an alternative to the `lookup-params` attribute for non-JSON values. Reloads. */
  get params(): unknown {
    return this.#params;
  }

  set params(value: unknown) {
    this.#params = value;
    this.#paramsSetByProperty = true;
    this.#queueReload();
  }

  /** The definition this select uses. */
  get definition(): KpAnyLookup | undefined {
    return this.#definition;
  }

  /**
   * Selects the option for a typed value (e.g. `5`, not `'5'`); with `multiple`, the options for an array of values.
   * Values whose items aren't loaded yet are selected after loading.
   */
  setValue(value: unknown): void {
    if (this.host.multiple) {
      const values = value === null || value === undefined ? [] : Array.isArray(value) ? value : [value];
      this.#selectKeys(values.map(String));
      return;
    }
    this.host.value = value === null || value === undefined ? '' : String(value);
  }

  /** Loads the items again with the current params. */
  reload(): Promise<void> {
    this.#loading = this.#load();
    return this.#loading;
  }

  override connected(): void {
    observeProperty(this.host, 'value', assigned => this.#onValueAssigned(assigned), this.signal);
    onLocaleChange(() => {
      const digits = digitsFor(this.host);
      for (const option of this.host.querySelectorAll<HTMLOptionElement>(`option[${GENERATED}="item"]`)) option.text = toLocalDigits(option.text, digits);
      this.#renderSpecialOptions(); // also refreshes the picker's button, chips and list from the options
    }, this.signal);
    this.host.addEventListener('change', () => this.#picker?.sync(), { signal: this.signal });
    // A reset selects the default options again without a change event.
    onFormReset(this.host, () => this.#picker?.sync(), this.signal);
    this.#connected = true;
    this.#syncLoading();
    this.#updatePicker();
    void this.reload();
  }

  override attributeChanged(name: string, _oldValue: string | null, newValue: string | null): void {
    if (name === 'loading') {
      if (this.#connected) this.#syncLoading();
      return;
    }
    if (name === 'lookup-params' && !this.#paramsSetByProperty) this.#params = newValue === null ? undefined : parseJson(newValue);
    if (!this.#connected) return;
    if (name === 'selectable' || name === 'show-path' || name === 'expand-all') this.#picker?.sync();
    else if (name === 'searchable') this.#updatePicker();
    else if (name === 'server-search') {
      this.#results = null;
      this.#lastQuery = null;
      this.#updatePicker();
      this.#queueReload();
    }
    else if (name === 'multiple') {
      this.#renderSpecialOptions();
      this.#picker?.destroy();
      this.#picker = undefined;
      this.#updatePicker();
    } else if (name === 'all-value' || name === 'no-empty') this.#renderSpecialOptions();
    else this.#queueReload();
  }

  override disconnected(): void {
    this.#loadController?.abort();
    this.#picker?.destroy();
    this.#picker = undefined;
    this.#releaseLoading?.();
    this.#releaseLoading = undefined;
  }

  /**
   * `loading` set by the app (for example while it fetches what the lookup depends on): the busy ring runs around the
   * control, as on a loading kp-button, together with the ring of the lookup's own loads.
   */
  #syncLoading(): void {
    const loading = this.host.hasAttribute('loading');
    if (loading && !this.#releaseLoading) {
      this.#releaseLoading = markBusy(this.host, { interactive: true });
      this.host.setAttribute('aria-busy', 'true');
    } else if (!loading && this.#releaseLoading) {
      this.#releaseLoading();
      this.#releaseLoading = undefined;
      if (!this.#loadingItems) this.host.removeAttribute('aria-busy');
    }
  }

  #queueReload(): void {
    if (!this.#connected || this.#reloadQueued) return;
    this.#reloadQueued = true;
    queueMicrotask(() => {
      this.#reloadQueued = false;
      if (!this.signal.aborted) void this.reload();
    });
  }

  async #load(): Promise<void> {
    const name = this.host.getAttribute(KpLookup.attribute) ?? '';
    const definition = getLookup(name);
    this.#waiting?.abort();
    if (!definition) {
      // Not registered yet (`KetPsiUI.use(...)` ran before `.lookup(...)`): load once it is, and keep `loaded`
      // pending until then. Warn only if it is still missing after startup code has run.
      const waiting = new AbortController();
      this.#waiting = waiting;
      this.signal.addEventListener('abort', () => waiting.abort(), { once: true, signal: waiting.signal });
      setTimeout(() => {
        if (!waiting.signal.aborted && !getLookup(name)) {
          console.warn(`KetPsi.UI: no lookup is registered as "${name}". Register it with KetPsiUI.lookup().`, this.host);
        }
      });
      return new Promise<void>(resolve => {
        onLookupRegistered(
          name,
          () => {
            resolve(this.#load()); // first, so the abort below does not resolve early
            waiting.abort();
          },
          waiting.signal,
        );
        // Replaced by a newer load, or detached.
        waiting.signal.addEventListener('abort', () => resolve(), { once: true });
      });
    }
    if (definition !== this.#definition) {
      this.#definition = definition;
      this.#updatePicker();
    }

    if (this.serverSearch) {
      await this.#loadChosen(definition);
      return;
    }

    const controller = this.#startLoad();

    this.host.setAttribute('aria-busy', 'true');
    this.#loadingItems = true;
    const release = markBusy(this.host, { interactive: true });
    this.host.removeAttribute('data-load-failed');
    this.#picker?.setStatus('loading');

    try {
      const items = await definition.load(this.#params as never, { signal: controller.signal });
      if (controller.signal.aborted) return;
      // Read after loading: a value may have been assigned while the items were on their way.
      const wanted = this.#pendingKey ?? this.host.value;
      const wantedKeys = this.#pendingKeys ?? this.#selectedKeys();
      this.#tree = isHierarchical(definition) ? buildLookupTree(items, definition as KpLookupTreeSource) : undefined;
      this.#items = this.#tree ? this.#tree.items : items;
      this.#itemsByKey = this.#tree
        ? new Map([...this.#tree.nodes].map(([key, node]) => [key, node.item]))
        : new Map(items.map(item => [String(definition.value(item as never)), item]));
      this.#renderOptions(wanted, wantedKeys);
      this.#picker?.setStatus('ready');
      this.host.dispatchEvent(new Event('kp-lookup-load', { bubbles: true }));
    } catch (error) {
      if (controller.signal.aborted) return;
      this.host.setAttribute('data-load-failed', '');
      this.#picker?.setStatus('failed');
      this.host.dispatchEvent(new CustomEvent('kp-lookup-error', { bubbles: true, detail: error }));
    } finally {
      release();
      if (this.#loadController === controller) {
        this.#loadingItems = false;
        // Still busy while the app's `loading` is on.
        if (!this.#releaseLoading) this.host.removeAttribute('aria-busy');
      }
    }
  }

  /**
   * With `server-search`, in place of loading everything: fetches only the chosen items whose text isn't known yet
   * (`context.values`). New params drop the last search.
   */
  async #loadChosen(definition: KpAnyLookup): Promise<void> {
    this.#results = null;
    this.#lastQuery = null;
    const wanted = this.#pendingKey ?? this.host.value;
    const wantedKeys = this.#pendingKeys ?? this.#selectedKeys();
    const missing = (this.host.multiple ? wantedKeys : [wanted]).filter(key => key !== '' && !this.#itemsByKey.has(key));
    if (missing.length === 0) {
      this.#keepChosenWith([]);
      this.#picker?.setStatus('ready');
      return;
    }
    const controller = this.#startLoad();
    this.host.setAttribute('aria-busy', 'true');
    this.#loadingItems = true;
    const release = markBusy(this.host, { interactive: true });
    this.host.removeAttribute('data-load-failed');
    try {
      const items = await definition.load(this.#params as never, { signal: controller.signal, values: missing });
      if (controller.signal.aborted) return;
      const keep = new Set(missing);
      this.#keepChosenWith(items.filter(item => keep.has(String(definition.value(item as never)))));
      this.#picker?.setStatus('ready');
      this.host.dispatchEvent(new Event('kp-lookup-load', { bubbles: true }));
    } catch (error) {
      if (controller.signal.aborted) return;
      this.host.setAttribute('data-load-failed', '');
      this.host.dispatchEvent(new CustomEvent('kp-lookup-error', { bubbles: true, detail: error }));
    } finally {
      release();
      if (this.#loadController === controller) {
        this.#loadingItems = false;
        if (!this.#releaseLoading) this.host.removeAttribute('aria-busy');
      }
    }
  }

  #renderOptions(wantedKey: string, wantedKeys: string[]): void {
    const definition = this.#definition!;
    this.host.querySelectorAll(`option[${GENERATED}="item"]`).forEach(option => option.remove());
    const fragment = document.createDocumentFragment();
    for (const [key, item] of this.#itemsByKey) {
      const option = new Option(toLocalDigits(definition.display(item as never), digitsFor(this.host)), key);
      option.setAttribute(GENERATED, 'item');
      fragment.append(option);
    }
    this.host.append(fragment);
    this.#renderSpecialOptions();
    if (this.host.multiple) this.#selectKeys(wantedKeys);
    else this.#select(wantedKey);
  }

  /** The leading empty option and the "All" option. */
  #renderSpecialOptions(): void {
    // Read before the options go away: removing the selected one changes the value.
    const keep = this.host.value;
    this.host.querySelectorAll(`option[${GENERATED}="empty"], option[${GENERATED}="all"]`).forEach(option => option.remove());
    if (this.host.multiple) {
      // No empty option: nothing selected already means no value. `all-value` doesn't apply to a list of values.
      this.#picker?.sync();
      return;
    }

    const allValue = this.host.getAttribute('all-value');
    if (allValue !== null) {
      const all = new Option(getLocale().text.all, allValue);
      all.setAttribute(GENERATED, 'all');
      this.host.prepend(all);
    }
    if (!this.host.hasAttribute('no-empty')) {
      const empty = new Option('', '');
      empty.setAttribute(GENERATED, 'empty');
      this.host.prepend(empty);
    }
    this.#select(keep);
  }

  #select(key: string): void {
    const exists = [...this.host.options].some(option => option.value === key);
    if (exists) {
      setPropertySilently(this.host, 'value', key);
      this.#pendingKey = null;
    } else if (!this.host.hasAttribute('no-empty')) {
      setPropertySilently(this.host, 'value', '');
    }
    this.#picker?.sync();
  }

  #selectedKeys(): string[] {
    return [...this.host.selectedOptions].map(option => option.value);
  }

  /** With `multiple`: selects exactly these option values, and remembers them if some aren't loaded yet. */
  #selectKeys(keys: string[]): void {
    const wanted = new Set(keys);
    const present = new Set<string>();
    for (const option of this.host.options) {
      option.selected = wanted.has(option.value);
      if (option.selected) present.add(option.value);
    }
    this.#pendingKeys = keys.some(key => !present.has(key)) ? keys : null;
    this.#picker?.sync();
    if (this.#pendingKeys !== null && this.serverSearch) this.#queueReload();
  }

  /** Someone assigned `select.value`: remember it when its option isn't loaded yet, so it is selected after loading. */
  #onValueAssigned(assigned: unknown): void {
    const key = assigned === null || assigned === undefined ? '' : String(assigned);
    const known = [...this.host.options].some(option => option.value === key);
    this.#pendingKey = known || key === '' ? null : key;
    this.#picker?.sync();
    if (this.#pendingKey !== null && this.serverSearch) this.#queueReload(); // fetch the item it names
  }

  #updatePicker(): void {
    // A tree always needs the popup: a native select cannot show a hierarchy.
    const tree = this.#definition !== undefined && isHierarchical(this.#definition);
    const wanted = tree || this.host.multiple || this.host.hasAttribute('searchable') || this.host.hasAttribute('server-search') || (this.#definition?.search?.length ?? 0) > 0;
    if (wanted && !this.#picker) this.#picker = new LookupPicker(this);
    else if (!wanted && this.#picker) {
      this.#picker.destroy();
      this.#picker = undefined;
    }
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
