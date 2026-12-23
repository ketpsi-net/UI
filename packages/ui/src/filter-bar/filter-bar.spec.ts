import { defineBehavior, defineLookup, defineTable, en, flushBehaviors, getBehavior, registerLookup, registerTable, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpDataTable } from '../data-table/data-table';
import { KpLookup } from '../lookup/lookup';
import { KpNumber } from '../number/number';
import { KpTriStateCheckbox } from '../tristate/tristate';
import { KpFilterBar, type KpFilterChangeDetail, type KpFilterListDetail, type KpSavedFilter } from './filter-bar';

beforeAll(() => {
  defineBehavior(KpFilterBar);
  defineBehavior(KpNumber);
  defineBehavior(KpLookup);
  defineBehavior(KpDataTable);
  registerLookup(
    'fb-status',
    defineLookup({
      load: () => [
        { id: 1, title: 'Open' },
        { id: 2, title: 'Done' },
      ],
      value: item => item.id,
      display: item => item.title,
    }),
  );
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  localStorage.clear();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));

async function render(attributes = '', extra = '') {
  document.body.innerHTML = `
    ${extra}
    <div kp-filter-bar ${attributes}>
      <form>
        <input name="title">
        <input kp-number name="amount">
        <select kp-lookup="fb-status" name="status"></select>
        <input type="checkbox" name="mine">
      </form>
    </div>`;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-filter-bar]')!;
  const form = host.querySelector('form')!;
  const behavior = getBehavior(host, KpFilterBar)!;
  const lookup = getBehavior(form.elements.namedItem('status') as HTMLSelectElement, KpLookup)!;
  await lookup.loaded;
  const number = getBehavior(form.elements.namedItem('amount') as HTMLInputElement, KpNumber)!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const changes: KpFilterChangeDetail[] = [];
  host.addEventListener('kp-filter-change', event => changes.push((event as CustomEvent<KpFilterChangeDetail>).detail));
  const saved: KpFilterListDetail[] = [];
  host.addEventListener('kp-filter-saved', event => saved.push((event as CustomEvent<KpFilterListDetail>).detail));
  const removed: KpFilterListDetail[] = [];
  host.addEventListener('kp-filter-removed', event => removed.push((event as CustomEvent<KpFilterListDetail>).detail));
  const click = (selector: string) => host.querySelector<HTMLElement>(selector)!.click();
  const chips = () => [...host.querySelectorAll<HTMLElement>('[kp-filter-chip-apply]')];
  /** Types a name into the inline editor and saves. */
  const saveAs = (name: string) => {
    click('[kp-filter-save]');
    const input = host.querySelector<HTMLInputElement>('[kp-filter-name-input]')!;
    input.value = name;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  };
  return { host, form, behavior, lookup, number, field, changes, saved, removed, click, chips, saveAs };
}

function fill(ctx: Awaited<ReturnType<typeof render>>): void {
  ctx.field('title').value = 'invoice';
  ctx.number.setNumber(1200);
  ctx.lookup.setValue(2);
  ctx.field('mine').checked = true;
}

describe('kp-filter-bar', () => {
  it('adds Apply, Clear, Save, the Filters toggle and the saved row', async () => {
    const { host, form } = await render();
    expect(form.querySelector('button[type="submit"]')!.textContent).toBe('Apply');
    expect(form.querySelector('[kp-filter-clear]')!.textContent).toBe('Clear');
    expect(form.querySelector('[kp-filter-save]')!.textContent).toBe('Save filter');
    const toggle = host.querySelector<HTMLElement>('[kp-filter-toggle]')!;
    expect(toggle.textContent).toContain('Filters');
    expect(toggle.getAttribute('aria-controls')).toBe(form.id);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector<HTMLElement>('[kp-filter-saved]')!.hidden).toBe(true);
  });

  it('applies the typed values (numbers and lookup values typed) on submit and fires kp-filter-change', async () => {
    const ctx = await render();
    fill(ctx);
    ctx.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(ctx.changes).toHaveLength(1);
    expect(ctx.changes[0]).toMatchObject({ source: 'apply', values: { title: 'invoice', amount: 1200, status: 2, mine: true } });
    expect(ctx.behavior.applied).toMatchObject({ amount: 1200 });
    const badge = ctx.host.querySelector<HTMLElement>('[kp-badge]')!;
    expect(badge.textContent).toBe('4');
    expect(badge.hidden).toBe(false);
  });

  it('clears every field and fires kp-filter-change with source clear', async () => {
    const ctx = await render();
    fill(ctx);
    ctx.click('[kp-filter-clear]');
    expect(ctx.field('title').value).toBe('');
    expect(ctx.field('amount').value).toBe('');
    expect(ctx.field('status').value).toBe('');
    expect(ctx.field('mine').checked).toBe(false);
    expect(ctx.changes).toHaveLength(1);
    expect(ctx.changes[0]!.source).toBe('clear');
    expect(ctx.changes[0]!.values['amount']).toBeNull();
    expect(ctx.host.querySelector<HTMLElement>('[kp-badge]')!.hidden).toBe(true);
  });

  it('saves a filter under a name, adds a chip, and fires kp-filter-saved', async () => {
    const ctx = await render();
    fill(ctx);
    ctx.saveAs('  Big invoices ');
    expect(ctx.chips().map(chip => chip.textContent)).toEqual(['Big invoices']);
    expect(ctx.saved).toHaveLength(1);
    expect(ctx.saved[0]!.filter).toEqual({ name: 'Big invoices', values: { title: 'invoice', amount: 1200, status: 2, mine: true } });
    expect(ctx.saved[0]!.filters).toHaveLength(1);
    expect(ctx.host.querySelector<HTMLElement>('[kp-filter-saved]')!.hidden).toBe(false);
    // the editor closed again
    expect(ctx.host.querySelector<HTMLElement>('[kp-filter-name]')!.hidden).toBe(true);
    expect(ctx.host.querySelector<HTMLElement>('[kp-filter-save]')!.hidden).toBe(false);
  });

  it('does not save an empty name, and Escape cancels the editor', async () => {
    const ctx = await render();
    ctx.click('[kp-filter-save]');
    const input = ctx.host.querySelector<HTMLInputElement>('[kp-filter-name-input]')!;
    expect(document.activeElement).toBe(input);
    ctx.click('[kp-filter-name-save]');
    expect(ctx.saved).toHaveLength(0);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(ctx.host.querySelector<HTMLElement>('[kp-filter-name]')!.hidden).toBe(true);
  });

  it('replaces a saved filter of the same name', async () => {
    const ctx = await render();
    ctx.field('title').value = 'a';
    ctx.saveAs('Mine');
    ctx.field('title').value = 'b';
    ctx.saveAs('Mine');
    expect(ctx.behavior.filters).toEqual([{ name: 'Mine', values: expect.objectContaining({ title: 'b' }) }]);
  });

  it('applies a chip: writes the values back into the controls through their components and marks it pressed', async () => {
    const ctx = await render();
    fill(ctx);
    ctx.saveAs('Big');
    ctx.click('[kp-filter-clear]');
    ctx.changes.length = 0;

    ctx.click('[kp-filter-chip-apply]');
    expect(ctx.field('title').value).toBe('invoice');
    expect(ctx.number.formValue).toBe(1200);
    expect(ctx.field('amount').value).not.toBe('');
    expect(ctx.lookup.formValue).toBe(2);
    expect(ctx.field('status').value).toBe('2');
    expect(ctx.field('mine').checked).toBe(true);
    expect(ctx.changes).toHaveLength(1);
    expect(ctx.changes[0]).toMatchObject({ source: 'saved', filter: { name: 'Big' }, values: { amount: 1200, status: 2 } });
    expect(ctx.chips()[0]!.getAttribute('aria-pressed')).toBe('true');
  });

  it('empties fields a chip does not mention, and unpresses the chip on Clear or when another chip is applied', async () => {
    const ctx = await render();
    ctx.field('title').value = 'x';
    ctx.saveAs('One');
    ctx.field('title').value = '';
    ctx.number.setNumber(5);
    ctx.saveAs('Two');
    ctx.chips()[0]!.click();
    expect(ctx.field('amount').value).toBe('');
    expect(ctx.field('title').value).toBe('x');
    expect(ctx.chips().map(chip => chip.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    ctx.chips()[1]!.click();
    expect(ctx.chips().map(chip => chip.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    ctx.click('[kp-filter-clear]');
    expect(ctx.chips().map(chip => chip.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
  });

  it('clears the filter when the pressed chip is pressed again', async () => {
    const ctx = await render();
    ctx.field('title').value = 'x';
    ctx.saveAs('One');
    ctx.chips()[0]!.click();
    ctx.chips()[0]!.click();
    expect(ctx.changes.map(change => change.source)).toEqual(['saved', 'clear']);
    expect(ctx.field('title').value).toBe('');
    expect(ctx.chips()[0]!.getAttribute('aria-pressed')).toBe('false');
  });

  it('removes a chip and fires kp-filter-removed', async () => {
    const ctx = await render();
    ctx.field('title').value = 'x';
    ctx.saveAs('One');
    const remove = ctx.host.querySelector<HTMLElement>('[kp-filter-chip-remove]')!;
    expect(remove.getAttribute('aria-label')).toBe('Remove filter One');
    remove.click();
    expect(ctx.chips()).toHaveLength(0);
    expect(ctx.removed).toHaveLength(1);
    expect(ctx.removed[0]!.filter.name).toBe('One');
    expect(ctx.removed[0]!.filters).toEqual([]);
    expect(ctx.changes).toHaveLength(0);
  });

  it('persists saved filters with storage-key and restores them', async () => {
    const first = await render('storage-key="inbox"');
    first.field('title').value = 'x';
    first.saveAs('One');
    expect(JSON.parse(localStorage.getItem('inbox')!)).toEqual([{ name: 'One', values: expect.objectContaining({ title: 'x' }) }]);

    document.body.replaceChildren();
    flushBehaviors();
    const second = await render('storage-key="inbox"');
    expect(second.chips().map(chip => chip.textContent)).toEqual(['One']);
    second.chips()[0]!.click();
    expect(second.field('title').value).toBe('x');

    second.host.querySelector<HTMLElement>('[kp-filter-chip-remove]')!.click();
    expect(JSON.parse(localStorage.getItem('inbox')!)).toEqual([]);
  });

  it('ignores unreadable or malformed stored filters', async () => {
    localStorage.setItem('inbox', '{broken');
    expect((await render('storage-key="inbox"')).chips()).toHaveLength(0);
    document.body.replaceChildren();
    flushBehaviors();
    localStorage.setItem('inbox', JSON.stringify([{ name: 'ok', values: { title: 'a' } }, { name: '', values: {} }, 5, { name: 'x' }]));
    expect((await render('storage-key="inbox"')).chips().map(chip => chip.textContent)).toEqual(['ok']);
  });

  it('lets the app get and set the saved list without events or storage', async () => {
    const ctx = await render('storage-key="inbox"');
    const filters: KpSavedFilter[] = [
      { name: 'My open tasks', values: { status: 1, mine: true } },
      { name: 'Overdue', values: { title: 'late' } },
    ];
    ctx.behavior.filters = filters;
    expect(ctx.chips().map(chip => chip.textContent)).toEqual(['My open tasks', 'Overdue']);
    expect(ctx.behavior.filters).toEqual(filters);
    expect(ctx.saved).toHaveLength(0);
    expect(localStorage.getItem('inbox')).toBeNull();
    ctx.chips()[0]!.click();
    expect(ctx.lookup.formValue).toBe(1);
    expect(ctx.field('mine').checked).toBe(true);
  });

  it('opens the form panel from the toggle and closes it on Escape, on Apply', async () => {
    const ctx = await render();
    const toggle = ctx.host.querySelector<HTMLElement>('[kp-filter-toggle]')!;
    toggle.click();
    expect(ctx.host.hasAttribute('data-open')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    ctx.field('title').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(ctx.host.hasAttribute('data-open')).toBe(false);
    expect(document.activeElement).toBe(toggle);
    toggle.click();
    ctx.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(ctx.host.hasAttribute('data-open')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows its texts in the current locale', async () => {
    const ctx = await render();
    setLocale(fa);
    expect(ctx.form.querySelector('button[type="submit"]')!.textContent).toBe('اعمال');
    expect(ctx.host.querySelector('[kp-filter-save]')!.textContent).toBe('ذخیرهٔ فیلتر');
  });

  it('keeps a tri-state\'s either apart from no, in applied and saved values', async () => {
    defineBehavior(KpTriStateCheckbox);
    document.body.innerHTML = `
      <div kp-filter-bar>
        <form><input name="title"><input type="checkbox" kp-tristate name="changed"></form>
      </div>`;
    flushBehaviors();
    const host = document.querySelector<HTMLElement>('[kp-filter-bar]')!;
    const form = host.querySelector('form')!;
    const tri = getBehavior(form.querySelector('input[kp-tristate]')!, KpTriStateCheckbox)!;
    const bar = getBehavior(host, KpFilterBar)!;
    const submit = () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    tri.state = false;
    submit();
    expect(bar.applied).toMatchObject({ changed: false });
    host.querySelector<HTMLElement>('[kp-filter-save]')!.click();
    const name = host.querySelector<HTMLInputElement>('[kp-filter-name-input]')!;
    name.value = 'Unchanged';
    name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(bar.filters[0]!.values).toMatchObject({ changed: false });

    tri.state = null;
    submit();
    expect(bar.applied['changed'] ?? null).toBeNull();
    expect(host.querySelector('[kp-filter-chip-apply]')!.getAttribute('aria-pressed')).not.toBe('true');

    host.querySelector<HTMLElement>('[kp-filter-chip-apply]')!.click();
    expect(tri.state).toBe(false);
    expect(host.querySelector('[kp-filter-chip-apply]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('does nothing when there is no form', () => {
    document.body.innerHTML = '<div kp-filter-bar><input name="x"></div>';
    flushBehaviors();
    expect(document.querySelector('[kp-filter-toggle]')).toBeNull();
  });

  describe('for="table"', () => {
    const rows = [
      { code: 1, name: 'alpha', amount: 10 },
      { code: 2, name: 'beta', amount: 1200 },
    ];

    async function withTable() {
      registerTable(
        'fb-table',
        defineTable({
          columns: [
            { field: 'code', title: 'Code', type: 'number' },
            { field: 'name', title: 'Name' },
            { field: 'amount', title: 'Amount', type: 'number' },
          ],
          load: () => rows,
        }),
      );
      const ctx = await render('for="grid"', '<table kp-data-table="fb-table" id="grid"></table>');
      await settle();
      const grid = getBehavior(document.getElementById('grid')!, KpDataTable)!;
      return { ...ctx, grid };
    }

    it('sets the values as column filters through setFilter, and clears them again', async () => {
      const ctx = await withTable();
      ctx.field('title').value = 'beta';
      ctx.number.setNumber(1200);
      const mapped = ctx.host.querySelector('form')!;
      mapped.querySelector<HTMLInputElement>('[name="title"]')!.name = 'name';
      mapped.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      expect(ctx.grid.filters.map(filter => [filter.column, filter.text])).toEqual([
        ['name', 'beta'],
        ['amount', '1200'],
      ]);
      expect(ctx.grid.rows).toEqual([rows[1]]);

      ctx.click('[kp-filter-clear]');
      expect(ctx.grid.filters).toEqual([]);
      expect(ctx.grid.rows).toHaveLength(2);
    });

    it('applies a chip to the table and drops filters the chip does not have', async () => {
      const ctx = await withTable();
      ctx.behavior.filters = [{ name: 'Big', values: { amount: 1200 } }];
      ctx.grid.setFilter('name', 'alpha');
      ctx.chips()[0]!.click();
      expect(ctx.grid.filters.map(filter => [filter.column, filter.text])).toEqual([['amount', '1200']]);
    });

    it('ignores a for that is not a data table', async () => {
      document.body.innerHTML = '<div id="plain"></div><div kp-filter-bar for="plain"><form><input name="a"></form></div>';
      flushBehaviors();
      const host = document.querySelector<HTMLElement>('[kp-filter-bar]')!;
      expect(() => getBehavior(host, KpFilterBar)!.apply({ a: 'x' })).not.toThrow();
    });
  });
});
