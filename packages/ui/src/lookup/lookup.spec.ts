import { defineBehavior, defineLookup, en, flushBehaviors, getBehavior, registerLookup, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpField } from '../field/field';
import { KpLookup } from './lookup';

interface Currency {
  code: number;
  name: string;
}

const currencies: Currency[] = [
  { code: 1, name: 'ریال' },
  { code: 2, name: 'دلار' },
  { code: 3, name: 'يورو' }, // Arabic yeh on purpose
];

const loads: unknown[] = [];

beforeAll(() => {
  defineBehavior(KpLookup);
  defineBehavior(KpField);
  registerLookup(
    'test-currency',
    defineLookup({
      load: async (params: { year?: number } | undefined) => {
        loads.push(params);
        return currencies;
      },
      value: currency => currency.code,
      display: currency => `${currency.code} - ${currency.name}`,
    }),
  );
  registerLookup(
    'test-currency-search',
    defineLookup({
      load: () => currencies,
      value: currency => currency.code,
      display: currency => currency.name,
      search: [currency => currency.code, currency => currency.name],
    }),
  );
  registerLookup(
    'test-failing',
    defineLookup({
      load: (): Promise<Currency[]> => Promise.reject(new Error('offline')),
      value: currency => currency.code,
      display: currency => currency.name,
    }),
  );
});

afterEach(() => {
  setLocale(en);
  loads.length = 0;
  document.body.replaceChildren();
  flushBehaviors();
});

async function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const select = document.querySelector('select')!;
  const lookup = getBehavior(select, KpLookup)!;
  await lookup.loaded;
  return { select, lookup };
}

const optionTexts = (select: HTMLSelectElement) => [...select.options].map(option => option.text);

describe('kp-lookup', () => {
  it('runs the busy ring and stays aria-busy while the app sets loading, also after its own load ends', async () => {
    const { select } = await render('<select kp-lookup="test-currency"></select>');
    expect(select.hasAttribute('kp-busy')).toBe(false);

    select.setAttribute('loading', '');
    flushBehaviors();
    expect(select.hasAttribute('kp-busy')).toBe(true);
    expect(select.getAttribute('aria-busy')).toBe('true');

    await getBehavior(select, KpLookup)!.reload();
    expect(select.hasAttribute('kp-busy')).toBe(true);
    expect(select.getAttribute('aria-busy')).toBe('true');

    select.removeAttribute('loading');
    flushBehaviors();
    expect(select.hasAttribute('kp-busy')).toBe(false);
    expect(select.hasAttribute('aria-busy')).toBe(false);
  });

  it('fills the select with an empty option and the items', async () => {
    const { select, lookup } = await render('<select kp-lookup="test-currency" name="arz"></select>');
    expect(optionTexts(select)).toEqual(['', '1 - ریال', '2 - دلار', '3 - يورو']);
    expect(lookup.formValue).toBeNull();

    select.value = '2';
    expect(lookup.formValue).toBe(2);
    expect(lookup.selectedItem).toEqual(currencies[1]);
  });

  it('applies a value assigned before the items were loaded', async () => {
    document.body.innerHTML = '<select kp-lookup="test-currency"></select>';
    flushBehaviors();
    const select = document.querySelector('select')!;
    const lookup = getBehavior(select, KpLookup)!;

    lookup.setValue(3);
    await lookup.loaded;

    expect(select.value).toBe('3');
    expect(lookup.formValue).toBe(3);
  });

  it('passes lookup-params to load and reloads when they change', async () => {
    const { select, lookup } = await render(`<select kp-lookup="test-currency" lookup-params='{"year":1403}'></select>`);
    expect(loads).toEqual([{ year: 1403 }]);

    select.setAttribute('lookup-params', '{"year":1404}');
    flushBehaviors();
    await Promise.resolve();
    await lookup.loaded;
    expect(loads).toEqual([{ year: 1403 }, { year: 1404 }]);

    lookup.params = { year: 1405 };
    await Promise.resolve();
    await lookup.loaded;
    expect(loads.at(-1)).toEqual({ year: 1405 });
  });

  it('adds a localized "All" option with a typed value, and can drop the empty option', async () => {
    const { select, lookup } = await render('<select kp-lookup="test-currency" all-value="-1" no-empty></select>');
    expect(optionTexts(select)[0]).toBe(en.text.all);
    expect(select.options).toHaveLength(4);

    select.value = '-1';
    expect(lookup.formValue).toBe(-1);

    setLocale(fa);
    expect(optionTexts(select)[0]).toBe(fa.text.all);
    expect(select.value).toBe('-1');
  });

  it('loads once a lookup registered after the select is attached', async () => {
    document.body.innerHTML = '<select kp-lookup="test-late"></select>';
    flushBehaviors();
    const select = document.querySelector('select')!;
    const lookup = getBehavior(select, KpLookup)!;
    void lookup.reload(); // a second reload while waiting must not add a second waiter
    const loaded = lookup.loaded;
    const loads = vi.fn(() => currencies);
    registerLookup('test-late', defineLookup({ load: loads, value: c => c.code, display: c => c.name }));
    await loaded;
    expect(loads).toHaveBeenCalledOnce();
    expect(select.options).toHaveLength(4);
  });

  it('marks a failed load', async () => {
    const onError = vi.fn();
    document.addEventListener('kp-lookup-error', onError);
    const { select } = await render('<select kp-lookup="test-failing"></select>');
    expect(select.hasAttribute('data-load-failed')).toBe(true);
    expect(onError).toHaveBeenCalledOnce();
    document.removeEventListener('kp-lookup-error', onError);
  });

  describe('searchable popup', () => {
    async function renderSearchable() {
      const result = await render(`
        <div kp-field>
          <label>Currency</label>
          <select kp-lookup="test-currency-search" name="arz" required></select>
        </div>`);
      const trigger = document.querySelector<HTMLButtonElement>('[kp-lookup-trigger]')!;
      const search = document.querySelector<HTMLInputElement>('[kp-lookup-search]')!;
      const options = () => [...document.querySelectorAll<HTMLElement>('[kp-lookup-list] [role="option"]')].map(li => li.textContent);
      return { ...result, trigger, search, options };
    }

    it('replaces the native list with a button labelled like the select', async () => {
      const { select, trigger } = await renderSearchable();
      await Promise.resolve(); // attribute mirroring runs in a MutationObserver
      expect(select.hasAttribute('data-kp-enhanced')).toBe(true);
      expect(select.tabIndex).toBe(-1);
      const label = document.querySelector('label')!;
      expect(trigger.getAttribute('aria-labelledby')).toContain(label.id);
      expect(trigger.getAttribute('aria-required')).toBe('true');
    });

    it('shows the default choice again after the form is reset', async () => {
      document.body.innerHTML = `<form><div kp-field><label>Currency</label><select kp-lookup="test-currency-search" name="arz"></select></div></form>`;
      flushBehaviors();
      const select = document.querySelector('select')!;
      await getBehavior(select, KpLookup)!.loaded;
      const trigger = document.querySelector<HTMLButtonElement>('[kp-lookup-trigger]')!;
      select.value = '2';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      expect(trigger.textContent).toContain('دلار');

      select.form!.reset();
      await new Promise(resolve => setTimeout(resolve));
      expect(select.value).toBe('');
      expect(trigger.textContent).not.toContain('دلار');
    });

    it('opens, filters with Persian-aware search, and selects with the keyboard', async () => {
      setLocale(fa);
      onTestFinished(() => setLocale(en));
      const { select, lookup, trigger, search, options } = await renderSearchable();
      const onChange = vi.fn();
      select.addEventListener('change', onChange);

      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(options()).toEqual(['ریال', 'دلار', 'يورو']);

      search.value = 'یورو'; // Persian yeh finds the Arabic-yeh item
      search.dispatchEvent(new Event('input', { bubbles: true }));
      expect(options()).toEqual(['يورو']);

      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(select.value).toBe('3');
      expect(lookup.formValue).toBe(3);
      expect(onChange).toHaveBeenCalledOnce();
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      expect(document.querySelector('[kp-lookup-text]')!.textContent).toBe('يورو');
    });

    it('starts a search with the typed character and shows "no results"', async () => {
      const { trigger, search, options } = await renderSearchable();
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }));
      expect(search.value).toBe('x');
      expect(options()).toEqual([]);
      expect(document.querySelector('[kp-lookup-status]')!.textContent).toBe(en.text.noResults);
    });

    it('closes on Escape and shows a value set by code', async () => {
      const { select, trigger, search } = await renderSearchable();
      trigger.click();
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(trigger.getAttribute('aria-expanded')).toBe('false');

      select.value = '2';
      expect(document.querySelector('[kp-lookup-text]')!.textContent).toBe('دلار');
    });

    it('follows the button while the page scrolls and closes once it is scrolled out of sight', async () => {
      const { trigger } = await renderSearchable();
      const popup = document.querySelector<HTMLElement>('[kp-lookup-popup]')!;
      const box = (top: number) => ({ left: 10, top, right: 210, bottom: top + 30, width: 200, height: 30, x: 10, y: top, toJSON: () => ({}) });
      trigger.getBoundingClientRect = () => box(100);
      trigger.click();
      trigger.getBoundingClientRect = () => box(60);
      dispatchEvent(new Event('scroll'));
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(popup.style.top).toBe('94px');

      trigger.getBoundingClientRect = () => box(-40);
      document.dispatchEvent(new Event('scroll', { bubbles: true }));
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('removes the popup when the attribute goes away', async () => {
      const { select } = await renderSearchable();
      select.removeAttribute('kp-lookup');
      flushBehaviors();
      expect(document.querySelector('[kp-lookup-trigger]')).toBeNull();
      expect(select.hasAttribute('data-kp-enhanced')).toBe(false);
    });
  });

  describe('multiple', () => {
    async function renderMultiple() {
      const result = await render('<div kp-field><label>Currencies</label><select kp-lookup="test-currency" name="arz" multiple></select></div>');
      const trigger = document.querySelector<HTMLButtonElement>('[kp-lookup-trigger]')!;
      const search = document.querySelector<HTMLInputElement>('[kp-lookup-search]')!;
      const chips = () => [...trigger.querySelectorAll('[kp-lookup-chip]')].map(chip => chip.textContent);
      const changes: unknown[] = [];
      result.select.addEventListener('change', () => changes.push(result.lookup.formValue));
      return { ...result, trigger, search, chips, changes };
    }

    it('uses the popup, has no empty option, and gives an array of typed values', async () => {
      const { select, lookup, trigger, chips } = await renderMultiple();
      expect(trigger).not.toBeNull();
      expect(optionTexts(select)).toEqual(['1 - ریال', '2 - دلار', '3 - يورو']);
      expect(lookup.formValue).toEqual([]);
      lookup.setValue([3, 1]);
      expect(lookup.formValue).toEqual([1, 3]);
      expect(lookup.selectedItems).toEqual([currencies[0], currencies[2]]);
      expect(chips()).toEqual(['1 - ریال', '3 - يورو']);
      expect(trigger.hasAttribute('data-empty')).toBe(false);
    });

    it('applies values set before the items were loaded', async () => {
      document.body.innerHTML = '<select kp-lookup="test-currency" multiple></select>';
      flushBehaviors();
      const select = document.querySelector('select')!;
      const lookup = getBehavior(select, KpLookup)!;
      lookup.setValue([2]);
      await lookup.loaded;
      expect(lookup.formValue).toEqual([2]);
    });

    it('checks items in the open list without closing it, and removes them with Backspace or a chip', async () => {
      const { lookup, trigger, search, chips, changes } = await renderMultiple();
      trigger.click();
      const list = document.querySelector('[kp-lookup-list]')!;
      expect(list.getAttribute('aria-multiselectable')).toBe('true');
      (list.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
      (list.querySelectorAll('[role="option"]')[0] as HTMLElement).click();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(changes).toEqual([[2], [1, 2]]);
      expect(list.querySelectorAll('[aria-selected="true"]')).toHaveLength(2);

      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
      expect(lookup.formValue).toEqual([1]);

      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      trigger.querySelector<HTMLElement>('[kp-lookup-chip-remove]')!.click();
      expect(lookup.formValue).toEqual([]);
      expect(chips()).toEqual([]);
      // Removing a chip doesn't open the list.
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });
  });
});

