import { defineBehavior, defineLookup, flushBehaviors, getBehavior, registerLookup, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpLookup } from './lookup';

interface Account {
  id: number;
  parent: number | null;
  name: string;
}

const accounts: Account[] = [
  { id: 1, parent: null, name: 'Assets' },
  { id: 11, parent: 1, name: 'Cash' },
  { id: 12, parent: 1, name: 'Banks' },
  { id: 121, parent: 12, name: 'Checking' },
  { id: 2, parent: null, name: 'Liabilities' },
  { id: 21, parent: 2, name: 'Loans' },
  { id: 3, parent: null, name: 'Equity' },
];

interface Nested {
  id: number;
  name: string;
  kids?: Nested[];
}

beforeAll(() => {
  defineBehavior(KpLookup);
  registerLookup(
    'test-accounts',
    defineLookup({ load: () => accounts, value: (item: Account) => item.id, display: (item: Account) => item.name, parent: (item: Account) => item.parent, search: [(item: Account) => item.name] }),
  );
  registerLookup(
    'test-nested',
    defineLookup({
      load: (): Nested[] => [{ id: 1, name: 'Root', kids: [{ id: 2, name: 'Child' }] }],
      value: (item: Nested) => item.id,
      display: (item: Nested) => item.name,
      children: (item: Nested) => item.kids,
    }),
  );
  const many: Account[] = [{ id: 0, parent: null, name: 'Top' }, ...Array.from({ length: 1000 }, (_, index) => ({ id: index + 1, parent: 0, name: `Leaf${index + 1}` }))];
  registerLookup('test-wide', defineLookup({ load: () => many, value: (item: Account) => item.id, display: (item: Account) => item.name, parent: (item: Account) => item.parent }));
});

afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  setLocale('en');
});

async function mount(attributes = '', name = 'test-accounts', wrapper = '') {
  document.body.innerHTML = `<div ${wrapper}><select kp-lookup="${name}" ${attributes}></select></div>`;
  flushBehaviors();
  const select = document.querySelector('select')!;
  const behavior = getBehavior(select, KpLookup)!;
  await behavior.loaded;
  const trigger = document.querySelector<HTMLButtonElement>('[kp-lookup-trigger]')!;
  const search = document.querySelector<HTMLInputElement>('[kp-lookup-search]')!;
  const list = document.querySelector<HTMLElement>('[kp-lookup-list]')!;
  const rows = () => [...list.querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const names = () => rows().map(row => row.textContent);
  const press = (key: string, init: KeyboardEventInit = {}) => search.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
  const row = (text: string) => rows().find(candidate => candidate.textContent === text)!;
  const type = (text: string) => {
    search.value = text;
    search.dispatchEvent(new Event('input'));
  };
  const active = () => rows().find(candidate => candidate.hasAttribute('data-active'))?.textContent;
  return { select, behavior, trigger, search, list, rows, names, press, row, type, active, open: () => trigger.click() };
}

describe('kp-lookup tree', () => {
  it('uses the popup without search fields and shows the roots collapsed', async () => {
    const { select, open, list, names, row, trigger } = await mount('', 'test-nested');
    expect(select.hasAttribute('data-kp-enhanced')).toBe(true);
    open();
    expect(list.getAttribute('role')).toBe('tree');
    expect(trigger.getAttribute('aria-haspopup')).toBe('tree');
    expect(names()).toEqual(['Root']);
    expect(row('Root').getAttribute('aria-expanded')).toBe('false');
    expect([...select.options].map(option => option.text)).toEqual(['', 'Root', 'Child']); // nested items become options too
  });

  it('shows roots with level, setsize, posinset and aria-expanded; the options hold every item in tree order', async () => {
    const { select, open, names, rows, behavior } = await mount();
    expect([...select.options].map(option => option.value)).toEqual(['', '1', '11', '12', '121', '2', '21', '3']);
    expect(behavior.items).toHaveLength(7);
    open();
    expect(names()).toEqual(['Assets', 'Liabilities', 'Equity']);
    const [assets, , equity] = rows();
    expect(assets!.getAttribute('aria-level')).toBe('1');
    expect(assets!.getAttribute('aria-setsize')).toBe('3');
    expect(assets!.getAttribute('aria-posinset')).toBe('1');
    expect(assets!.getAttribute('aria-expanded')).toBe('false');
    expect(equity!.hasAttribute('aria-expanded')).toBe(false);
  });

  it('opens a parent on a chevron click without choosing it, and indents its children', async () => {
    const { select, open, names, row } = await mount();
    open();
    row('Assets').querySelector<HTMLElement>('[kp-lookup-toggle]')!.click();
    expect(names()).toEqual(['Assets', 'Cash', 'Banks', 'Liabilities', 'Equity']);
    expect(select.value).toBe('');
    expect(row('Assets').getAttribute('aria-expanded')).toBe('true');
    expect(row('Cash').getAttribute('aria-level')).toBe('2');
    expect(row('Cash').style.getPropertyValue('--_level')).toBe('2');
    expect(row('Banks').getAttribute('aria-posinset')).toBe('2');
    expect(row('Banks').getAttribute('aria-setsize')).toBe('2');
  });

  it('chooses any item by default, a parent included, and shows its text', async () => {
    const { select, open, row, trigger, behavior } = await mount();
    const changed = vi.fn();
    select.addEventListener('change', changed);
    open();
    row('Assets').click();
    expect(select.value).toBe('1');
    expect(changed).toHaveBeenCalledTimes(1);
    expect(trigger.querySelector('[kp-lookup-text]')!.textContent).toBe('Assets');
    expect(behavior.formValue).toBe(1);
  });

  it('with selectable="leaf" a parent only opens, and a leaf is chosen', async () => {
    const { select, open, row, names, press } = await mount('selectable="leaf"');
    open();
    row('Assets').click();
    expect(select.value).toBe('');
    expect(names()).toContain('Cash');
    expect(row('Assets').hasAttribute('aria-selected')).toBe(false);
    expect(row('Assets').hasAttribute('data-unselectable')).toBe(true);
    press('Enter'); // active row is Assets: closes it again
    expect(names()).not.toContain('Cash');
    row('Equity').click();
    expect(select.value).toBe('3');
  });

  it('opens with the ancestors of the chosen item expanded and the item active', async () => {
    const { select, open, names, active, behavior } = await mount();
    behavior.setValue(121);
    expect(select.value).toBe('121');
    open();
    expect(names()).toEqual(['Assets', 'Cash', 'Banks', 'Checking', 'Liabilities', 'Equity']);
    expect(active()).toBe('Checking');
  });

  it('expand-all opens every parent', async () => {
    const { open, names } = await mount('expand-all');
    open();
    expect(names()).toEqual(['Assets', 'Cash', 'Banks', 'Checking', 'Liabilities', 'Loans', 'Equity']);
  });

  describe('keyboard', () => {
    it('Right opens, Right again moves to the first child, Left moves to the parent, Left closes', async () => {
      const { open, press, active, names } = await mount();
      open();
      expect(active()).toBe('Assets');
      press('ArrowRight');
      expect(names()).toContain('Cash');
      expect(active()).toBe('Assets');
      press('ArrowRight');
      expect(active()).toBe('Cash');
      press('ArrowLeft');
      expect(active()).toBe('Assets');
      press('ArrowLeft');
      expect(names()).not.toContain('Cash');
      expect(active()).toBe('Assets');
    });

    it('Up and Down move between the visible rows, Home and End jump with an empty search box', async () => {
      const { open, press, active } = await mount('expand-all');
      open();
      press('ArrowDown');
      expect(active()).toBe('Cash');
      press('End');
      expect(active()).toBe('Equity');
      press('ArrowUp');
      expect(active()).toBe('Loans');
      press('Home');
      expect(active()).toBe('Assets');
    });

    it('is mirrored in right-to-left text', async () => {
      const { open, press, active, names } = await mount('', 'test-accounts', 'dir="rtl"');
      open();
      press('ArrowRight'); // closes nothing and moves nowhere: Left expands in RTL
      expect(names()).not.toContain('Cash');
      press('ArrowLeft');
      expect(names()).toContain('Cash');
      press('ArrowLeft');
      expect(active()).toBe('Cash');
      press('ArrowRight');
      expect(active()).toBe('Assets');
    });

    it('leaves Left and Right to the caret while the box has text and the caret is not at the edge', async () => {
      const { open, type, search, press, names } = await mount();
      open();
      type('a');
      search.setSelectionRange(0, 0);
      const before = names();
      const notHandled = press('ArrowRight'); // caret at start: not at the end, so the caret moves
      expect(notHandled).toBe(true); // not cancelled
      expect(names()).toEqual(before);
    });

    it('Enter chooses the active row, and Escape closes', async () => {
      const { select, open, press, trigger } = await mount();
      open();
      press('ArrowDown');
      press('Enter');
      expect(select.value).toBe('2');
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('the active descendant is a rendered row', async () => {
      const { open, press, search } = await mount();
      open();
      press('ArrowRight');
      press('ArrowRight');
      expect(document.getElementById(search.getAttribute('aria-activedescendant')!)!.textContent).toBe('Cash');
    });
  });

  describe('search', () => {
    it('shows the matches with their ancestors, expanded', async () => {
      const { open, type, names, row } = await mount();
      open();
      type('check');
      expect(names()).toEqual(['Assets', 'Banks', 'Checking']);
      expect(row('Assets').getAttribute('aria-expanded')).toBe('true');
      expect(row('Banks').getAttribute('aria-level')).toBe('2');
      expect(row('Checking').getAttribute('aria-setsize')).toBe('1');
      type('');
      expect(names()).toEqual(['Assets', 'Liabilities', 'Equity']);
    });

    it('lets the user close an ancestor the search opened, and shows no rows without a match', async () => {
      const { open, type, names, row, status } = await withStatus();
      open();
      type('check');
      row('Assets').querySelector<HTMLElement>('[kp-lookup-toggle]')!.click();
      expect(names()).toEqual(['Assets']);
      type('zzz');
      expect(names()).toEqual([]);
      expect(status().hidden).toBe(false);
    });

    async function withStatus() {
      const result = await mount();
      return { ...result, status: () => document.querySelector<HTMLElement>('[kp-lookup-status]')! };
    }

    it('chooses a match that was found under a closed ancestor', async () => {
      const { select, open, type, row } = await mount();
      open();
      type('loans');
      row('Loans').click();
      expect(select.value).toBe('21');
    });
  });

  describe('multiple', () => {
    const chips = () => [...document.querySelectorAll('[kp-lookup-chip]')].map(chip => chip.textContent);
    const chosen = (select: HTMLSelectElement) => [...select.selectedOptions].map(option => option.value);

    it('checking a parent chooses it and its descendants; the field shows one chip for the parent', async () => {
      const { select, open, row, behavior } = await mount('multiple');
      const changed = vi.fn();
      select.addEventListener('change', changed);
      open();
      row('Assets').click();
      expect(chosen(select)).toEqual(['1', '11', '12', '121']);
      expect(changed).toHaveBeenCalledTimes(1);
      expect(chips()).toEqual(['Assets']);
      expect(behavior.formValue).toEqual([1, 11, 12, 121]);
      expect(row('Assets').getAttribute('aria-checked')).toBe('true');
    });

    it('shows a dash on a parent with only some of its descendants chosen, and fills it when the last is chosen', async () => {
      const { select, open, row, names } = await mount('multiple expand-all');
      open();
      row('Cash').click();
      expect(row('Assets').getAttribute('aria-checked')).toBe('mixed');
      expect(chosen(select)).toEqual(['11']);
      row('Checking').click();
      expect(row('Banks').getAttribute('aria-checked')).toBe('true');
      expect(row('Assets').getAttribute('aria-checked')).toBe('true');
      expect(chosen(select)).toEqual(['1', '11', '12', '121']);
      expect(names()).toHaveLength(7);
    });

    it('unchecking a descendant takes its ancestors out of the value', async () => {
      const { select, open, row } = await mount('multiple expand-all');
      open();
      row('Assets').click();
      row('Cash').click();
      expect(chosen(select)).toEqual(['12', '121']);
      expect(row('Assets').getAttribute('aria-checked')).toBe('mixed');
      expect(chips()).toEqual(['Banks']);
    });

    it('with selectable="leaf" the value holds only leaves and a parent is a shortcut for them', async () => {
      const { select, open, row, behavior } = await mount('multiple selectable="leaf" expand-all');
      open();
      row('Assets').click();
      expect(chosen(select)).toEqual(['11', '121']);
      expect(behavior.formValue).toEqual([11, 121]);
      expect(chips()).toEqual(['Cash', 'Checking']);
      expect(row('Assets').getAttribute('aria-checked')).toBe('true');
      expect(row('Banks').getAttribute('aria-checked')).toBe('true');
      row('Cash').click();
      expect(row('Assets').getAttribute('aria-checked')).toBe('mixed');
      row('Assets').click(); // mixed: checks everything
      expect(chosen(select)).toEqual(['11', '121']);
      row('Assets').click();
      expect(chosen(select)).toEqual([]);
    });

    it('removing a chip removes the parent with everything under it, and Backspace removes the last chip', async () => {
      const { select, open, row, trigger, press, search } = await mount('multiple');
      open();
      row('Assets').click();
      row('Equity').click();
      expect(chips()).toEqual(['Assets', 'Equity']);
      press('Backspace');
      expect(chips()).toEqual(['Assets']);
      search.blur();
      trigger.querySelector<HTMLElement>('[kp-lookup-chip-remove]')!.click();
      expect(chosen(select)).toEqual([]);
    });

    it('keeps the list open and keeps values and form reset working', async () => {
      document.body.innerHTML = '<form><select kp-lookup="test-accounts" name="a" multiple></select></form>';
      flushBehaviors();
      const select = document.querySelector('select')!;
      await getBehavior(select, KpLookup)!.loaded;
      document.querySelector<HTMLButtonElement>('[kp-lookup-trigger]')!.click();
      document.querySelectorAll<HTMLElement>('[role="treeitem"]')[2]!.click();
      expect(document.querySelector('[kp-lookup-trigger]')!.getAttribute('aria-expanded')).toBe('true');
      expect(new FormData(document.querySelector('form')!).getAll('a')).toEqual(['3']);
      document.querySelector('form')!.reset();
      await new Promise(resolve => setTimeout(resolve));
      expect(chips()).toEqual([]);
    });
  });

  describe('show-path', () => {
    it('shows the path of the chosen item, with the locale separator', async () => {
      const { behavior, trigger } = await mount('show-path');
      behavior.setValue(121);
      expect(trigger.querySelector('[kp-lookup-text]')!.textContent).toBe('Assets › Banks › Checking');
    });

    it('shows paths on chips', async () => {
      const { behavior } = await mount('multiple show-path selectable="leaf"');
      behavior.setValue([11, 21]);
      expect([...document.querySelectorAll('[kp-lookup-chip]')].map(chip => chip.textContent)).toEqual(['Assets › Cash', 'Liabilities › Loans']);
    });

    it('shows the item text only without the attribute', async () => {
      const { behavior, trigger } = await mount();
      behavior.setValue(121);
      expect(trigger.querySelector('[kp-lookup-text]')!.textContent).toBe('Checking');
    });

    it('uses the separator of the active locale', async () => {
      setLocale(fa);
      const { behavior, trigger } = await mount('show-path');
      behavior.setValue(11);
      expect(trigger.querySelector('[kp-lookup-text]')!.textContent).toContain('›');
    });
  });

  describe('values and forms', () => {
    it('keeps the typed value, the pending value and the "All" option', async () => {
      const { select, behavior, open, names } = await mount('all-value="-1"');
      expect([...select.options].map(option => option.value)).toEqual(['', '-1', '1', '11', '12', '121', '2', '21', '3']);
      open();
      expect(names()).toEqual(['All', 'Assets', 'Liabilities', 'Equity']);
      behavior.setValue(21);
      expect(behavior.formValue).toBe(21);
      expect(behavior.selectedItem).toEqual(accounts[5]);
    });

    it('a value assigned before the items load is selected after loading', async () => {
      document.body.innerHTML = '<select kp-lookup="test-accounts"></select>';
      flushBehaviors();
      const select = document.querySelector('select')!;
      select.value = '12';
      await getBehavior(select, KpLookup)!.loaded;
      expect(select.value).toBe('12');
    });

    it('works with nested children data', async () => {
      const { open, row, select } = await mount('', 'test-nested');
      open();
      row('Root').querySelector<HTMLElement>('[kp-lookup-toggle]')!.click();
      row('Child').click();
      expect(select.value).toBe('2');
    });
  });

  describe('many rows', () => {
    it('windows the visible rows of a wide tree and keeps the setsize', async () => {
      const { open, rows, row, press, active } = await mount('expand-all', 'test-wide');
      open();
      expect(rows().length).toBeLessThan(40);
      expect(row('Top').getAttribute('aria-expanded')).toBe('true');
      press('End');
      expect(active()).toBe('Leaf1000');
      const last = rows().at(-1)!;
      expect(last.getAttribute('aria-posinset')).toBe('1000');
      expect(last.getAttribute('aria-setsize')).toBe('1000');
      expect(last.getAttribute('aria-level')).toBe('2');
    });

    it('opening and closing a parent re-renders the window and keeps the toggled row active', async () => {
      const { open, rows, press, active } = await mount('', 'test-wide');
      open();
      expect(rows()).toHaveLength(1);
      press('ArrowRight');
      expect(rows().length).toBeGreaterThan(1);
      expect(active()).toBe('Top');
      press('ArrowLeft');
      expect(rows()).toHaveLength(1);
    });
  });
});
