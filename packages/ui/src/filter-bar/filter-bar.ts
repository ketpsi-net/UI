import { ensureId, formatText, getBehavior, getFormValue, getLocale, KpBehavior, onLocaleChange } from '@ketpsi/ui-core';
import { KpDataTable } from '../data-table/data-table';
import { falseIsEmpty, isEmptyValue, sameValue, writeValue } from './filter-values';

/** A named set of filter values. `values` is plain data (what `getFormValue` returned, without files). */
export interface KpSavedFilter {
  readonly name: string;
  readonly values: Readonly<Record<string, unknown>>;
}

/** What produced a `kp-filter-change`: the Apply button (or Enter), the Clear button, or a saved-filter chip. */
export type KpFilterSource = 'apply' | 'clear' | 'saved';

/** `detail` of `kp-filter-change`. `filter` is the chip, for `source: 'saved'`. */
export interface KpFilterChangeDetail {
  readonly values: Record<string, unknown>;
  readonly source: KpFilterSource;
  readonly filter?: KpSavedFilter;
}

/** `detail` of `kp-filter-saved` and `kp-filter-removed`: the filter and the whole list after the change. */
export interface KpFilterListDetail {
  readonly filter: KpSavedFilter;
  readonly filters: KpSavedFilter[];
}

/** Values as plain data: files dropped, dates and the like through JSON. */
function plain(values: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values)) {
    if (value instanceof File || (Array.isArray(value) && value.some(item => item instanceof File))) continue;
    result[name] = JSON.parse(JSON.stringify(value ?? null)) as unknown;
  }
  return result;
}

/** What a data table's filter box would hold for a value: empty for "no filter", the day for a date, else the text. */
function filterText(value: unknown, falseMeansEmpty: boolean): string {
  if (isEmptyValue(value, falseMeansEmpty)) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.length === 1 ? String(value[0]) : '';
  return String(value);
}

function isSavedFilter(value: unknown): value is KpSavedFilter {
  if (typeof value !== 'object' || value === null) return false;
  const { name, values } = value as { name?: unknown; values?: unknown };
  return typeof name === 'string' && name.trim() !== '' && typeof values === 'object' && values !== null && !Array.isArray(values);
}

/**
 * `<div kp-filter-bar>`: a filter bar around a `<form>` of filter fields, with Apply and Clear buttons and a row of
 * saved filters (chips) that apply on a click. The fields are ordinary controls with a `name`: `kp-number`,
 * `kp-lookup`, `kp-date`, selects, checkboxes and so on. Values are read with `getFormValue` and written back through
 * each control's own setter, so a lookup shows its item again. Without a `<form>` inside, the bar does nothing.
 *
 * - **Buttons:** the behavior adds, after the fields in the form, Apply (the form's submit; Enter in a field applies),
 *   Clear (empties every field and fires the change) and "Save filter", which asks for a name in a small inline input
 *   (Enter saves, Escape cancels). Saving a name that exists replaces that filter.
 * - **Saved filters:** `<div kp-filter-saved>` after the form, one `<span kp-filter-chip>` per filter with a
 *   `button[aria-pressed]` (pressed while the applied values equal the filter's) and a remove button. A click on the
 *   pressed chip clears the filter.
 * - **Narrow screens** (container narrower than `40rem`): the form is hidden and a "Filters" button with a count badge
 *   (fields with a value in the last applied filter) opens it as a panel; Escape or Apply closes the panel.
 * - `storage-key`: the saved filters are kept in `localStorage` under this key. For a server, leave it out and use
 *   the `filters` property and the events.
 * - `for="tableId"`: after every `kp-filter-change` the values are set on that `kp-data-table` through its public
 *   `setFilter(column, text)`. A field's `name` must be the column id; empty values clear the column's filter.
 *
 * Events (bubble): `kp-filter-change` (`detail: { values, source, filter? }`), `kp-filter-saved` and
 * `kp-filter-removed` (`detail: { filter, filters }`). Setting `filters` from code fires nothing and writes no storage.
 *
 * ```html
 * <div kp-filter-bar for="inbox" storage-key="inbox-filters">
 *   <form>
 *     <div kp-field><label>Title</label><input name="title"></div>
 *     <div kp-field><label>Amount</label><input kp-number name="amount"></div>
 *   </form>
 * </div>
 * ```
 */
export class KpFilterBar extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-filter-bar';
  static readonly hosts = ['div', 'section'];

  #form: HTMLFormElement | null = null;
  #saved: KpSavedFilter[] = [];
  /** The values of the last apply, clear or chip; `undefined` before any. */
  #applied: Record<string, unknown> | undefined;
  #toggle: HTMLButtonElement | undefined;
  #actions: HTMLElement | undefined;
  #row: HTMLElement | undefined;
  #editor: HTMLElement | undefined;
  #nameInput: HTMLInputElement | undefined;
  #saveButton: HTMLButtonElement | undefined;
  #clearButton: HTMLButtonElement | undefined;
  #applyButton: HTMLButtonElement | undefined;
  #nameButtons: HTMLButtonElement[] = [];
  #connected = false;

  /** The saved filters (a copy). Setting them from code renders the chips and fires nothing. */
  get filters(): KpSavedFilter[] {
    return this.#saved.map(filter => ({ name: filter.name, values: { ...filter.values } }));
  }

  set filters(value: readonly KpSavedFilter[]) {
    this.#saved = value.filter(isSavedFilter).map(filter => ({ name: filter.name.trim(), values: plain({ ...filter.values }) }));
    this.#renderChips();
  }

  /** The form's values now, applied or not. */
  get values(): Record<string, unknown> {
    return this.#form ? getFormValue(this.#form) : {};
  }

  /** The values of the last apply, clear or saved filter, or `{}` before any. */
  get applied(): Record<string, unknown> {
    return { ...this.#applied };
  }

  override connected(): void {
    const options = { signal: this.signal };
    const host = this.host;
    const form = host.querySelector('form');
    if (!form) return;
    this.#form = form;
    this.#connected = true;
    this.#build();
    this.#load();
    this.#render();

    form.addEventListener('submit', event => {
      event.preventDefault();
      this.apply();
    }, options);
    host.addEventListener('click', event => this.#onClick(event), options);
    host.addEventListener('keydown', event => this.#onKey(event), options);
    onLocaleChange(() => this.#render(), this.signal);
  }

  override disconnected(): void {
    if (!this.#connected) return;
    this.#toggle?.remove();
    this.#actions?.remove();
    this.#row?.remove();
    this.host.removeAttribute('data-open');
    this.#form = null;
    this.#connected = false;
  }

  /** Applies the values of the form (or writes `values` into it first) and fires `kp-filter-change` with `source: 'apply'`. */
  apply(values?: Record<string, unknown>): void {
    if (!this.#form) return;
    if (values) this.#write(values);
    this.#commit('apply');
  }

  /** Empties every field and fires `kp-filter-change` with `source: 'clear'`. */
  clear(): void {
    if (!this.#form) return;
    this.#write({});
    this.#commit('clear');
  }

  /** Writes the saved filter's values into the form and applies them. Returns `false` when no filter has that name. */
  applySaved(name: string): boolean {
    const filter = this.#saved.find(item => item.name === name);
    if (!filter || !this.#form) return false;
    this.#write(filter.values);
    this.#commit('saved', filter);
    return true;
  }

  /** Saves the current values under `name` (replacing a filter of that name). Fires `kp-filter-saved`. */
  save(name: string): KpSavedFilter | undefined {
    const trimmed = name.trim();
    if (!trimmed || !this.#form) return undefined;
    const filter: KpSavedFilter = { name: trimmed, values: plain(this.values) };
    const index = this.#saved.findIndex(item => item.name === trimmed);
    if (index >= 0) this.#saved[index] = filter;
    else this.#saved.push(filter);
    this.#store();
    this.#renderChips();
    this.#fire('kp-filter-saved', { filter, filters: this.filters } satisfies KpFilterListDetail);
    return filter;
  }

  /** Removes the saved filter called `name`. Fires `kp-filter-removed`. */
  remove(name: string): boolean {
    const index = this.#saved.findIndex(item => item.name === name);
    if (index < 0) return false;
    const [filter] = this.#saved.splice(index, 1);
    this.#store();
    this.#renderChips();
    this.#fire('kp-filter-removed', { filter: filter!, filters: this.filters } satisfies KpFilterListDetail);
    return true;
  }

  // ---- building -----------------------------------------------------------------------------------------------

  #build(): void {
    const host = this.host;
    const form = this.#form!;
    const panelId = ensureId(form, 'kp-filter-panel');

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.setAttribute('kp-filter-toggle', '');
    toggle.setAttribute('aria-controls', panelId);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.append(document.createElement('span'), document.createElement('span'));
    toggle.children[0]!.setAttribute('kp-filter-toggle-label', '');
    toggle.children[1]!.setAttribute('kp-badge', '');
    this.#toggle = toggle;
    host.prepend(toggle);

    const actions = document.createElement('div');
    actions.setAttribute('kp-filter-actions', '');
    this.#applyButton = this.#button('submit', 'filled');
    this.#clearButton = this.#button('button', 'outlined', 'neutral');
    this.#clearButton.setAttribute('kp-filter-clear', '');
    this.#saveButton = this.#button('button', 'text');
    this.#saveButton.setAttribute('kp-filter-save', '');

    const editor = document.createElement('span');
    editor.setAttribute('kp-filter-name', '');
    editor.hidden = true;
    const input = document.createElement('input');
    input.type = 'text';
    input.setAttribute('kp-filter-name-input', '');
    input.autocomplete = 'off';
    const confirm = this.#button('button', 'filled');
    confirm.setAttribute('kp-filter-name-save', '');
    const cancel = this.#button('button', 'text', 'neutral');
    cancel.setAttribute('kp-filter-name-cancel', '');
    editor.append(input, confirm, cancel);
    this.#editor = editor;
    this.#nameInput = input;
    this.#nameButtons = [confirm, cancel];

    actions.append(this.#applyButton, this.#clearButton, this.#saveButton, editor);
    this.#actions = actions;
    form.append(actions);

    const row = document.createElement('div');
    row.setAttribute('kp-filter-saved', '');
    row.setAttribute('role', 'group');
    this.#row = row;
    host.append(row);
  }

  #button(type: 'submit' | 'button', variant: 'filled' | 'outlined' | 'text', color?: 'neutral'): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = type;
    button.setAttribute('kp-button', '');
    if (variant !== 'filled') button.setAttribute('variant', variant);
    if (color) button.setAttribute('color', color);
    return button;
  }

  /** Texts, count badge, pressed state and chips: everything that depends on the locale or the state. */
  #render(): void {
    const { text } = getLocale();
    this.#applyButton!.textContent = text.applyFilter;
    this.#clearButton!.textContent = text.clearFilter;
    this.#saveButton!.textContent = text.saveFilter;
    this.#nameInput!.setAttribute('aria-label', text.filterName);
    this.#nameButtons[0]!.textContent = text.save;
    this.#nameButtons[1]!.textContent = text.cancel;
    this.#row!.setAttribute('aria-label', text.savedFilters);
    this.#toggle!.children[0]!.textContent = text.filters;
    this.#renderChips();
    this.#renderCount();
  }

  #renderCount(): void {
    const form = this.#form!;
    const count = this.#applied ? Object.entries(this.#applied).filter(([name, value]) => !isEmptyValue(value, falseIsEmpty(form, name))).length : 0;
    const badge = this.#toggle!.children[1] as HTMLElement;
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  #renderChips(): void {
    const row = this.#row;
    if (!row) return;
    const { text } = getLocale();
    row.replaceChildren(
      ...this.#saved.map(filter => {
        const chip = document.createElement('span');
        chip.setAttribute('kp-filter-chip', '');
        const apply = document.createElement('button');
        apply.type = 'button';
        apply.setAttribute('kp-filter-chip-apply', '');
        apply.textContent = filter.name;
        apply.setAttribute('aria-pressed', String(this.#isActive(filter)));
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.setAttribute('kp-filter-chip-remove', '');
        remove.setAttribute('aria-label', formatText(text.removeSavedFilter, { name: filter.name }));
        remove.textContent = '×';
        chip.append(apply, remove);
        return chip;
      }),
    );
    row.hidden = this.#saved.length === 0;
  }

  /** A saved filter is active while the applied values equal its values (empty fields count as missing). */
  #isActive(filter: KpSavedFilter): boolean {
    const applied = this.#applied;
    if (!applied) return false;
    const names = new Set([...Object.keys(applied), ...Object.keys(filter.values)]);
    for (const name of names) if (!sameValue(applied[name], filter.values[name], falseIsEmpty(this.#form!, name))) return false;
    return true;
  }

  // ---- values -------------------------------------------------------------------------------------------------

  /** Writes `values` into the form; every field the values do not mention is emptied. */
  #write(values: Readonly<Record<string, unknown>>): void {
    const form = this.#form!;
    const names = new Set([...Object.keys(getFormValue(form)), ...Object.keys(values)]);
    for (const name of names) writeValue(form, name, values[name] ?? null);
  }

  #commit(source: KpFilterSource, filter?: KpSavedFilter): void {
    const values = plain(getFormValue(this.#form!));
    // A pressed chip pressed again clears the filter.
    if (source === 'saved' && filter && this.#applied && this.#isActive(filter)) {
      this.#write({});
      this.#commit('clear');
      return;
    }
    this.#applied = values;
    this.#renderChips();
    this.#renderCount();
    this.#closePanel();
    const detail: KpFilterChangeDetail = filter ? { values, source, filter } : { values, source };
    this.#fire('kp-filter-change', detail);
    this.#updateTable(values);
  }

  /** Sets the values on the data table named by `for`, through its public `setFilter`. */
  #updateTable(values: Record<string, unknown>): void {
    const id = this.host.getAttribute('for');
    if (!id) return;
    const element = document.getElementById(id);
    const table = element ? getBehavior(element, KpDataTable) : undefined;
    if (!table) return;
    const current = new Map(table.filters.map(filter => [filter.column, filter.text]));
    const wanted = new Map<string, string>();
    for (const [name, value] of Object.entries(values)) wanted.set(name, filterText(value, falseIsEmpty(this.#form!, name)));
    for (const column of current.keys()) if (!wanted.has(column)) wanted.set(column, '');
    for (const [column, text] of wanted) {
      if ((current.get(column) ?? '') !== text) table.setFilter(column, text);
    }
  }

  // ---- storage ------------------------------------------------------------------------------------------------

  #store(): void {
    const key = this.host.getAttribute('storage-key');
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(this.#saved));
    } catch {
      // storage full or blocked: the filters are just not remembered
    }
  }

  #load(): void {
    const key = this.host.getAttribute('storage-key');
    if (!key) return;
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (Array.isArray(data)) this.#saved = data.filter(isSavedFilter).map(filter => ({ name: filter.name.trim(), values: plain({ ...filter.values }) }));
    } catch {
      // unreadable value: no saved filters
    }
  }

  // ---- input --------------------------------------------------------------------------------------------------

  #onClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const closest = (selector: string): HTMLElement | null => {
      const found = target.closest<HTMLElement>(selector);
      return found && this.host.contains(found) ? found : null;
    };
    if (closest('[kp-filter-toggle]')) return this.#togglePanel();
    if (closest('[kp-filter-clear]')) return this.clear();
    if (closest('[kp-filter-save]')) return this.#openEditor();
    if (closest('[kp-filter-name-save]')) return this.#confirmName();
    if (closest('[kp-filter-name-cancel]')) return this.#closeEditor();
    const remove = closest('[kp-filter-chip-remove]');
    if (remove) {
      const name = remove.previousElementSibling?.textContent;
      if (name) this.remove(name);
      return;
    }
    const chip = closest('[kp-filter-chip-apply]');
    if (chip?.textContent) this.applySaved(chip.textContent);
  }

  #onKey(event: KeyboardEvent): void {
    const target = event.target;
    if (target === this.#nameInput) {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.#confirmName();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.#closeEditor();
      }
      return;
    }
    if (event.key === 'Escape' && this.host.hasAttribute('data-open')) {
      event.preventDefault();
      this.#closePanel();
      this.#toggle?.focus();
    }
  }

  #togglePanel(): void {
    const open = !this.host.hasAttribute('data-open');
    this.host.toggleAttribute('data-open', open);
    this.#toggle!.setAttribute('aria-expanded', String(open));
  }

  #closePanel(): void {
    this.host.removeAttribute('data-open');
    this.#toggle?.setAttribute('aria-expanded', 'false');
  }

  #openEditor(): void {
    this.#editor!.hidden = false;
    this.#saveButton!.hidden = true;
    this.#nameInput!.value = '';
    this.#nameInput!.focus();
  }

  #closeEditor(): void {
    this.#editor!.hidden = true;
    this.#saveButton!.hidden = false;
    this.#saveButton!.focus();
  }

  #confirmName(): void {
    const name = this.#nameInput!.value.trim();
    if (!name) {
      this.#nameInput!.focus();
      return;
    }
    this.save(name);
    this.#closeEditor();
  }

  #fire(type: string, detail: KpFilterChangeDetail | KpFilterListDetail): void {
    this.host.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  }
}
