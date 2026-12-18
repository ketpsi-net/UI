import {
  digitsFor,
  ensureId,
  formatText,
  getLocale,
  KpBehavior,
  matchesSearch,
  observeProperty,
  onFormReset,
  onLocaleChange,
  toLocalDigits,
} from '@ketpsi-net/ui-core';

type Side = 'source' | 'target';

interface Pane {
  readonly side: Side;
  readonly element: HTMLElement;
  readonly header: HTMLElement;
  readonly filter: HTMLInputElement;
  readonly list: HTMLUListElement;
}

type Command = 'to-target' | 'all-to-target' | 'to-source' | 'all-to-source' | 'up' | 'down' | 'top' | 'bottom';

const MOVE_COMMANDS: readonly Command[] = ['to-target', 'all-to-target', 'to-source', 'all-to-source'];
const ORDER_COMMANDS: readonly Command[] = ['up', 'down', 'top', 'bottom'];

/**
 * A pick list: `<select multiple kp-pick-list>` shown as two lists, the options still to choose and the chosen ones,
 * with buttons, double click, the keyboard and drag and drop to move options between them.
 *
 * The native select stays the form control (hidden like an enhanced lookup's): the chosen options are its selected
 * options, so `name`, `required`, `FormData`, `getFormValue`, form reset, `kp-field` and Angular's multiple-select
 * binding work as for any `<select multiple>`.
 *
 * - `source-label` / `target-label`: the lists' titles (default: the localized `pickListSource` / `pickListTarget`).
 * - `ordered`: the chosen options keep the order the user gives them (buttons, Alt+Up/Down, dragging); the select's
 *   option order is that order, so the form gets the values in it.
 * - `filter="false"`: no search boxes.
 * - An option's `data-description` is a second, smaller line under its text. Disabled options stay where they are.
 *
 * Keyboard in a list: Up/Down move, Shift extends, Space selects, Ctrl+A selects all shown, Enter moves the selected
 * items (or the current one) to the other list, Home/End; in an `ordered` chosen list Alt+Up/Down move them.
 */
export class KpPickList extends KpBehavior<HTMLSelectElement> {
  static readonly attribute = 'kp-pick-list';
  static readonly hosts = ['select'];
  static readonly observedAttributes = ['source-label', 'target-label', 'ordered', 'filter'];

  #panel: HTMLElement | undefined;
  #panes: Record<Side, Pane> | undefined;
  readonly #buttons = new Map<Command, HTMLButtonElement>();
  readonly #optionOf = new WeakMap<Element, HTMLOptionElement>();
  /** Each option's item, kept across renders so a click's target stays in the page (a double click needs it). */
  readonly #itemOf = new WeakMap<HTMLOptionElement, HTMLLIElement>();
  readonly #ids = new WeakMap<HTMLOptionElement, string>();
  /** The first order options were seen in: the order of the options still to choose. */
  readonly #rank = new WeakMap<HTMLOptionElement, number>();
  #nextRank = 0;
  readonly #watched = new WeakSet<HTMLOptionElement>();
  /** The items selected (highlighted) in each list, and the current item and range start of each. */
  readonly #picked: Record<Side, Set<HTMLOptionElement>> = { source: new Set(), target: new Set() };
  readonly #active: Record<Side, HTMLOptionElement | undefined> = { source: undefined, target: undefined };
  readonly #anchor: Record<Side, HTMLOptionElement | undefined> = { source: undefined, target: undefined };
  #dragged: { side: Side; options: HTMLOptionElement[] } | undefined;
  #queued = false;
  #setLabelPosition = false;

  /** The options still to choose, in their first order. */
  get source(): HTMLOptionElement[] {
    return this.#options()
      .filter(option => !option.selected)
      .sort((a, b) => this.#rankOf(a) - this.#rankOf(b));
  }

  /** The chosen options, in their order. */
  get target(): HTMLOptionElement[] {
    return this.#options().filter(option => option.selected);
  }

  /** Moves options to the chosen list, or back with `side: 'source'`. Fires `input` and `change` on the select. */
  move(options: readonly HTMLOptionElement[], side: Side): void {
    const moving = options.filter(option => !option.disabled && option.selected !== (side === 'target'));
    if (!moving.length || this.host.disabled) return;
    for (const option of moving) option.selected = side === 'target';
    // Chosen options go last in an ordered list: the select's option order is the chosen order.
    if (side === 'target' && this.#ordered) this.host.append(...moving);
    const from = side === 'target' ? 'source' : 'target';
    for (const option of moving) this.#picked[from].delete(option);
    this.#picked[side] = new Set(moving);
    this.#active[side] = moving[0];
    this.#anchor[side] = moving[0];
    this.#changed();
  }

  override connected(): void {
    const host = this.host;
    host.multiple = true;
    host.setAttribute('data-kp-enhanced', '');
    host.setAttribute('aria-hidden', 'true');
    host.tabIndex = -1;
    const field = host.parentElement?.closest('[kp-field]');
    if (field && host.parentElement === field && !field.hasAttribute('label-position')) {
      // The lists are not a box a label could float in.
      field.setAttribute('label-position', 'above');
      this.#setLabelPosition = true;
    }
    this.#build();

    const options = { signal: this.signal };
    // A click on the field's label, or a form showing its first invalid control, focuses the select.
    host.addEventListener('focus', () => this.#panes?.source.list.focus(), options);
    onLocaleChange(() => this.#render(), this.signal);
    onFormReset(host, () => this.#render(), this.signal);
    observeProperty(host, 'value', () => this.#queue(), this.signal);
    const observer = new MutationObserver(() => this.#queue());
    observer.observe(host, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'required', 'label', 'data-description', 'aria-invalid', 'aria-describedby'] });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    this.#render();
  }

  override attributeChanged(): void {
    if (this.#panel) this.#render();
  }

  override disconnected(): void {
    this.#panel?.remove();
    this.#panel = undefined;
    this.#panes = undefined;
    this.#buttons.clear();
    const host = this.host;
    host.removeAttribute('data-kp-enhanced');
    host.removeAttribute('aria-hidden');
    host.removeAttribute('tabindex');
    if (this.#setLabelPosition) host.parentElement?.closest('[kp-field]')?.removeAttribute('label-position');
    this.#setLabelPosition = false;
  }

  // ---- building ------------------------------------------------------------------------------------------------

  #build(): void {
    const panel = document.createElement('div');
    panel.setAttribute('kp-pick-list-panel', '');
    const source = this.#pane('source');
    const target = this.#pane('target');
    const moves = this.#controls(MOVE_COMMANDS, 'move');
    const order = this.#controls(ORDER_COMMANDS, 'order');
    // The panel is the size container; the body inside it is what stacks on a narrow width.
    const body = document.createElement('div');
    body.setAttribute('kp-pick-list-body', '');
    body.append(source.element, moves, target.element, order);
    panel.append(body);
    this.host.after(panel);
    this.#panel = panel;
    this.#panes = { source, target };

    const options = { signal: this.signal };
    panel.addEventListener('click', event => this.#onClick(event), options);
    panel.addEventListener('dblclick', event => this.#onDoubleClick(event), options);
    panel.addEventListener('keydown', event => this.#onKey(event), options);
    panel.addEventListener('input', event => (event.target as Element).matches('[kp-pick-list-filter]') && this.#render(), options);
    panel.addEventListener('dragstart', event => this.#onDragStart(event), options);
    panel.addEventListener('dragover', event => this.#onDragOver(event), options);
    panel.addEventListener('dragleave', event => this.#clearDropMark(event), options);
    panel.addEventListener('drop', event => this.#onDrop(event), options);
    panel.addEventListener('dragend', () => this.#endDrag(), options);
  }

  #pane(side: Side): Pane {
    const element = document.createElement('div');
    element.setAttribute('kp-pick-list-pane', side);
    const header = document.createElement('div');
    header.setAttribute('kp-pick-list-header', '');
    ensureId(header, 'kp-pick-list-header');
    const filter = document.createElement('input');
    filter.type = 'search';
    filter.autocomplete = 'off';
    filter.setAttribute('kp-pick-list-filter', '');
    filter.setAttribute('data-kp-bare', ''); // a part of this control: the field and themes leave it unstyled
    const list = document.createElement('ul');
    list.setAttribute('kp-pick-list-items', '');
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-multiselectable', 'true');
    list.tabIndex = 0;
    element.append(header, filter, list);
    return { side, element, header, filter, list };
  }

  #controls(commands: readonly Command[], kind: string): HTMLElement {
    const group = document.createElement('div');
    group.setAttribute('kp-pick-list-controls', kind);
    group.setAttribute('role', 'group');
    for (const command of commands) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('kp-button', '');
      button.setAttribute('variant', 'outlined');
      button.setAttribute('size', 'sm');
      button.setAttribute('kp-pick-list-command', command);
      this.#buttons.set(command, button);
      group.append(button);
    }
    return group;
  }

  // ---- state ---------------------------------------------------------------------------------------------------

  get #ordered(): boolean {
    return this.host.hasAttribute('ordered') && this.host.getAttribute('ordered') !== 'false';
  }

  #options(): HTMLOptionElement[] {
    const options = [...this.host.options];
    for (const option of options) {
      if (!this.#rank.has(option)) this.#rank.set(option, this.#nextRank++);
      if (!this.#watched.has(option)) {
        // Code (Angular's multiple-select binding) sets `selected` without an event.
        this.#watched.add(option);
        observeProperty(option, 'selected', () => this.#queue(), this.signal);
      }
    }
    return options;
  }

  #rankOf(option: HTMLOptionElement): number {
    return this.#rank.get(option) ?? 0;
  }

  /** The items of a list that the filter leaves showing. */
  #shown(side: Side): HTMLOptionElement[] {
    const query = this.#panes?.[side].filter.value ?? '';
    return (side === 'source' ? this.source : this.target).filter(option => matchesSearch(`${option.text} ${option.dataset['description'] ?? ''}`, query));
  }

  #queue(): void {
    if (this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => {
      this.#queued = false;
      this.#render();
    });
  }

  #changed(): void {
    this.host.dispatchEvent(new Event('input', { bubbles: true }));
    this.host.dispatchEvent(new Event('change', { bubbles: true }));
    this.#render();
  }

  // ---- rendering -----------------------------------------------------------------------------------------------

  #render(): void {
    const panes = this.#panes;
    if (!panes) return;
    const host = this.host;
    const { text } = getLocale();
    const digits = digitsFor(host);
    const disabled = host.disabled;
    const label = host.labels?.[0];
    const showFilter = host.getAttribute('filter') !== 'false';
    this.#panel!.toggleAttribute('data-disabled', disabled);
    this.#panel!.toggleAttribute('data-ordered', this.#ordered);

    for (const side of ['source', 'target'] as const) {
      const pane = panes[side];
      const title = host.getAttribute(`${side}-label`) ?? (side === 'source' ? text.pickListSource : text.pickListTarget);
      pane.header.textContent = title;
      pane.filter.hidden = !showFilter;
      if (!showFilter) pane.filter.value = '';
      pane.filter.placeholder = text.search;
      pane.filter.setAttribute('aria-label', formatText(text.filterList, { list: title }));
      pane.filter.disabled = disabled;

      const all = side === 'source' ? this.source : this.target;
      const shown = new Set(this.#shown(side));
      // Picked and current items that left this list (moved, removed, filtered out) are forgotten.
      for (const option of this.#picked[side]) if (!shown.has(option)) this.#picked[side].delete(option);
      if (this.#active[side] && !shown.has(this.#active[side]!)) this.#active[side] = undefined;

      const items: HTMLLIElement[] = all.map(option => this.#item(option, side, shown.has(option), disabled, digits));
      if (!shown.size && all.length) {
        const empty = document.createElement('li');
        empty.setAttribute('role', 'presentation');
        empty.setAttribute('kp-pick-list-empty', '');
        empty.textContent = text.noResults;
        items.push(empty);
      }
      // Only a changed set or order of items is put in again; a selection change updates the items in place.
      const current = [...pane.list.children];
      if (current.length !== items.length || items.some((item, index) => current[index] !== item)) pane.list.replaceChildren(...items);

      const list = pane.list;
      list.tabIndex = disabled ? -1 : 0;
      list.toggleAttribute('aria-disabled', disabled);
      list.setAttribute('aria-labelledby', [label ? ensureId(label, 'kp-label') : '', pane.header.id].filter(Boolean).join(' '));
      const active = this.#active[side];
      if (active) list.setAttribute('aria-activedescendant', this.#idOf(active));
      else list.removeAttribute('aria-activedescendant');
      // The field's state (set on the select) belongs to the chosen list, which is what `required` is about.
      for (const name of ['aria-describedby', 'aria-invalid'] as const) {
        const value = side === 'target' ? host.getAttribute(name) : null;
        if (value === null) list.removeAttribute(name);
        else list.setAttribute(name, value);
      }
      if (side === 'target' && host.required) list.setAttribute('aria-required', 'true');
      else list.removeAttribute('aria-required');
    }
    this.#renderButtons(text, disabled);
  }

  #renderButtons(text = getLocale().text, disabled = this.host.disabled): void {
    const movable = (side: Side, picked: boolean) => (picked ? [...this.#picked[side]] : this.#shown(side)).some(option => !option.disabled);
    const ordered = this.#ordered;
    const picked = this.#pickedInOrder('target');
    const target = this.target;
    const first = picked.length > 0 && picked.every((option, index) => target[index] === option);
    const last = picked.length > 0 && picked.every((option, index) => target[target.length - picked.length + index] === option);
    const states: Record<Command, [string, boolean]> = {
      'to-target': [text.moveToTarget, movable('source', true)],
      'all-to-target': [text.moveAllToTarget, movable('source', false)],
      'to-source': [text.moveToSource, movable('target', true)],
      'all-to-source': [text.moveAllToSource, movable('target', false)],
      up: [text.moveUp, picked.length > 0 && !first],
      down: [text.moveDown, picked.length > 0 && !last],
      top: [text.moveToTop, picked.length > 0 && !first],
      bottom: [text.moveToBottom, picked.length > 0 && !last],
    };
    for (const [command, button] of this.#buttons) {
      const [label, enabled] = states[command];
      button.setAttribute('aria-label', label);
      button.title = label;
      button.disabled = disabled || !enabled;
    }
    const order = this.#panel?.querySelector<HTMLElement>('[kp-pick-list-controls="order"]');
    if (order) order.hidden = !ordered;
  }

  /** The item of an option, made once and brought up to date. */
  #item(option: HTMLOptionElement, side: Side, shown: boolean, disabled: boolean, digits: ReturnType<typeof digitsFor>): HTMLLIElement {
    let li = this.#itemOf.get(option);
    if (!li) {
      li = document.createElement('li');
      li.id = this.#idOf(option);
      li.setAttribute('role', 'option');
      const name = document.createElement('span');
      name.setAttribute('kp-pick-list-text', '');
      li.append(name, document.createElement('small'));
      this.#itemOf.set(option, li);
      this.#optionOf.set(li, option);
    }
    li.setAttribute('aria-selected', String(this.#picked[side].has(option)));
    li.hidden = !shown;
    li.draggable = !disabled && !option.disabled;
    li.toggleAttribute('data-active', option === this.#active[side]);
    if (option.disabled) li.setAttribute('aria-disabled', 'true');
    else li.removeAttribute('aria-disabled');
    li.firstElementChild!.textContent = toLocalDigits(option.text, digits);
    const small = li.lastElementChild as HTMLElement;
    const description = option.dataset['description'];
    small.textContent = description ? toLocalDigits(description, digits) : '';
    small.hidden = !description;
    return li;
  }

  #idOf(option: HTMLOptionElement): string {
    let id = this.#ids.get(option);
    if (!id) {
      id = ensureId(document.createElement('li'), 'kp-pick-list-item');
      this.#ids.set(option, id);
    }
    return id;
  }

  /** The picked items of a list in the list's order. */
  #pickedInOrder(side: Side): HTMLOptionElement[] {
    return (side === 'source' ? this.source : this.target).filter(option => this.#picked[side].has(option));
  }

  // ---- order ---------------------------------------------------------------------------------------------------

  /** Puts the chosen options in `order`: the select's option order. */
  #applyOrder(order: readonly HTMLOptionElement[]): void {
    const current = this.target;
    if (order.every((option, index) => current[index] === option)) return;
    this.host.append(...order);
    this.#changed();
  }

  #reorder(command: Command): void {
    if (!this.#ordered || this.host.disabled) return;
    const target = this.target;
    const picked = new Set(this.#pickedInOrder('target'));
    if (!picked.size) return;
    const rest = target.filter(option => !picked.has(option));
    let order: HTMLOptionElement[];
    if (command === 'top') order = [...picked, ...rest];
    else if (command === 'bottom') order = [...rest, ...picked];
    else {
      order = [...target];
      const step = command === 'up' ? -1 : 1;
      const indexes = order.map((option, index) => (picked.has(option) ? index : -1)).filter(index => index >= 0);
      for (const index of step < 0 ? indexes : indexes.reverse()) {
        const next = index + step;
        if (next < 0 || next >= order.length || picked.has(order[next]!)) continue;
        [order[index], order[next]] = [order[next]!, order[index]!];
      }
    }
    this.#applyOrder(order);
  }

  /** Puts options among the chosen ones before `before` (the end when undefined). */
  #placeInTarget(options: readonly HTMLOptionElement[], before: HTMLOptionElement | undefined): void {
    const moving = new Set(options);
    const order = this.target.filter(option => !moving.has(option));
    const at = before && !moving.has(before) ? order.indexOf(before) : -1;
    order.splice(at < 0 ? order.length : at, 0, ...options);
    this.#applyOrder(order);
  }

  // ---- events --------------------------------------------------------------------------------------------------

  #sideOf(element: Element): Side | undefined {
    return (element.closest('[kp-pick-list-pane]')?.getAttribute('kp-pick-list-pane') as Side | null) ?? undefined;
  }

  #run(command: Command): void {
    const opposite: Record<string, Side> = { 'to-target': 'source', 'all-to-target': 'source', 'to-source': 'target', 'all-to-source': 'target' };
    const from = opposite[command];
    if (!from) {
      this.#reorder(command);
      return;
    }
    const options = command.startsWith('all') ? this.#shown(from) : this.#pickedInOrder(from);
    this.move(options, from === 'source' ? 'target' : 'source');
  }

  #onClick(event: MouseEvent): void {
    const target = event.target as Element;
    const button = target.closest<HTMLButtonElement>('[kp-pick-list-command]');
    if (button) {
      this.#run(button.getAttribute('kp-pick-list-command') as Command);
      return;
    }
    const li = target.closest('li');
    const option = li ? this.#optionOf.get(li) : undefined;
    const side = li ? this.#sideOf(li) : undefined;
    if (!option || !side || this.host.disabled) return;
    this.#pick(side, option, event.shiftKey ? 'range' : event.ctrlKey || event.metaKey ? 'toggle' : 'only');
    this.#panes![side].list.focus();
  }

  #onDoubleClick(event: MouseEvent): void {
    const li = (event.target as Element).closest('li');
    const option = li ? this.#optionOf.get(li) : undefined;
    const side = li ? this.#sideOf(li) : undefined;
    if (option && side) this.move([option], side === 'source' ? 'target' : 'source');
  }

  /** Selects items in a list: just this one, toggles it, or the range from the anchor. */
  #pick(side: Side, option: HTMLOptionElement, how: 'only' | 'toggle' | 'range'): void {
    const picked = this.#picked[side];
    if (how === 'range' && this.#anchor[side]) {
      const shown = this.#shown(side);
      const [a, b] = [shown.indexOf(this.#anchor[side]!), shown.indexOf(option)].sort((x, y) => x - y);
      this.#picked[side] = new Set(shown.slice(Math.max(0, a!), b! + 1));
    } else if (how === 'toggle') {
      if (picked.has(option)) picked.delete(option);
      else picked.add(option);
      this.#anchor[side] = option;
    } else {
      this.#picked[side] = new Set([option]);
      this.#anchor[side] = option;
    }
    this.#active[side] = option;
    this.#render();
  }

  #onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.matches('[kp-pick-list-filter]')) {
      if (event.key === 'Escape' && target instanceof HTMLInputElement && target.value) {
        target.value = '';
        this.#render();
        event.preventDefault();
        event.stopPropagation();
      } else if (event.key === 'ArrowDown') {
        const side = this.#sideOf(target);
        if (side) this.#panes![side].list.focus();
        event.preventDefault();
      }
      return;
    }
    if (!target.matches('[kp-pick-list-items]') || this.host.disabled) return;
    const side = this.#sideOf(target)!;
    const shown = this.#shown(side);
    const active = this.#active[side];
    const index = active ? shown.indexOf(active) : -1;
    const go = (next: number, extend: boolean) => {
      const option = shown[Math.min(Math.max(0, next), shown.length - 1)];
      if (!option) return;
      if (extend) {
        this.#anchor[side] ??= active ?? option;
        this.#pick(side, option, 'range');
      } else {
        this.#active[side] = option;
        this.#render();
      }
      document.getElementById(this.#idOf(option))?.scrollIntoView?.({ block: 'nearest' });
    };
    let handled = true;
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      if (side === 'target' && this.#ordered) {
        if (!this.#picked.target.size && active) this.#picked.target = new Set([active]);
        this.#reorder(event.key === 'ArrowUp' ? 'up' : 'down');
      }
    } else if (event.key === 'ArrowDown') go(index + 1, event.shiftKey);
    else if (event.key === 'ArrowUp') go(index < 0 ? shown.length - 1 : index - 1, event.shiftKey);
    else if (event.key === 'Home') go(0, event.shiftKey);
    else if (event.key === 'End') go(shown.length - 1, event.shiftKey);
    else if (event.key === ' ') {
      if (active) this.#pick(side, active, 'toggle');
      else go(0, false);
    } else if (event.key === 'a' && (event.ctrlKey || event.metaKey)) {
      this.#picked[side] = new Set(shown);
      this.#render();
    } else if (event.key === 'Enter') {
      const options = this.#picked[side].size ? this.#pickedInOrder(side) : active ? [active] : [];
      this.move(options, side === 'source' ? 'target' : 'source');
    } else handled = false;
    if (handled) {
      event.preventDefault();
      event.stopPropagation(); // not also a kp-form's Enter navigation
    }
  }

  // ---- drag and drop -------------------------------------------------------------------------------------------

  #onDragStart(event: DragEvent): void {
    const li = (event.target as Element).closest?.('li');
    const option = li ? this.#optionOf.get(li) : undefined;
    const side = li ? this.#sideOf(li) : undefined;
    if (!option || !side || option.disabled || this.host.disabled) {
      event.preventDefault();
      return;
    }
    const options = this.#picked[side].has(option) ? this.#pickedInOrder(side).filter(item => !item.disabled) : [option];
    this.#dragged = { side, options };
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', options.map(item => item.text).join('\n'));
    }
  }

  #onDragOver(event: DragEvent): void {
    const dragged = this.#dragged;
    const side = this.#sideOf(event.target as Element);
    if (!dragged || !side || (side === dragged.side && !(side === 'target' && this.#ordered))) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    this.#clearDropMark();
    const list = this.#panes![side].list;
    list.setAttribute('data-drop', '');
    if (side === 'target' && this.#ordered) {
      const li = this.#dropItem(event);
      if (li) li.setAttribute('data-drop-before', '');
    }
  }

  /** The item a drop goes before: the one under the pointer, or the next one past its middle. */
  #dropItem(event: DragEvent): HTMLLIElement | undefined {
    const li = (event.target as Element).closest<HTMLLIElement>('li[role="option"]');
    if (!li) return undefined;
    const rect = li.getBoundingClientRect();
    if (rect.height && event.clientY > rect.top + rect.height / 2) {
      let next = li.nextElementSibling as HTMLLIElement | null;
      while (next && next.hidden) next = next.nextElementSibling as HTMLLIElement | null;
      return next?.matches('[role="option"]') ? next : undefined;
    }
    return li;
  }

  #clearDropMark(event?: DragEvent): void {
    // Leaving one item for the next inside the same list is not leaving the list.
    const from = (event?.target as Element | undefined)?.closest?.('[kp-pick-list-items]');
    if (from && event?.relatedTarget instanceof Node && from.contains(event.relatedTarget)) return;
    for (const element of this.#panel?.querySelectorAll('[data-drop], [data-drop-before]') ?? []) {
      element.removeAttribute('data-drop');
      element.removeAttribute('data-drop-before');
    }
  }

  #onDrop(event: DragEvent): void {
    const dragged = this.#dragged;
    const side = this.#sideOf(event.target as Element);
    if (!dragged || !side) return;
    event.preventDefault();
    const before = side === 'target' && this.#ordered ? this.#dropItem(event) : undefined;
    const beforeOption = before ? this.#optionOf.get(before) : undefined;
    this.#endDrag();
    if (side !== dragged.side) this.move(dragged.options, side);
    if (side === 'target' && this.#ordered) {
      this.#picked.target = new Set(dragged.options);
      this.#placeInTarget(dragged.options, beforeOption);
    }
  }

  #endDrag(): void {
    this.#dragged = undefined;
    this.#clearDropMark();
  }
}
