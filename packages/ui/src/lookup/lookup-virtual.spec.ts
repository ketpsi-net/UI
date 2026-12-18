import { defineBehavior, defineLookup, flushBehaviors, getBehavior, registerLookup } from '@ketpsi-net/ui-core';
import { KpLookup } from './lookup';

interface Item {
  code: number;
  name: string;
}

const many: Item[] = Array.from({ length: 10_000 }, (_, index) => ({ code: index, name: `Name${index}` }));

beforeAll(() => {
  defineBehavior(KpLookup);
  registerLookup('test-many', defineLookup({ load: () => many, value: (item: Item) => item.code, display: (item: Item) => item.name, search: [(item: Item) => item.name] }));
  registerLookup('test-few', defineLookup({ load: () => many.slice(0, 20), value: (item: Item) => item.code, display: (item: Item) => item.name, search: [(item: Item) => item.name] }));
});

afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

async function open(name: string, attributes = '') {
  document.body.innerHTML = `<select kp-lookup="${name}" ${attributes}></select>`;
  flushBehaviors();
  const select = document.querySelector('select')!;
  await getBehavior(select, KpLookup)!.loaded;
  const trigger = document.querySelector<HTMLButtonElement>('[kp-lookup-trigger]')!;
  const search = document.querySelector<HTMLInputElement>('[kp-lookup-search]')!;
  trigger.click();
  const options = () => [...document.querySelectorAll<HTMLElement>('[kp-lookup-list] [role="option"]')];
  const press = (key: string, init: KeyboardEventInit = {}) => search.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
  return { select, search, options, press };
}

describe('kp-lookup popup windowing', () => {
  it('renders a small window of 10,000 options', async () => {
    const { options, select } = await open('test-many');
    expect(select.options.length).toBeGreaterThan(10_000 - 1);
    expect(options().length).toBeLessThan(40);
    expect(options()[0]!.getAttribute('aria-setsize')).toBe('10000');
    expect(options()[0]!.getAttribute('aria-posinset')).toBe('1');
  });

  it('does not window a short list unless forced', async () => {
    expect((await open('test-few')).options()).toHaveLength(20);
    document.body.replaceChildren();
    flushBehaviors();
    const forced = await open('test-few', 'virtual');
    expect(forced.options()[0]!.hasAttribute('aria-setsize')).toBe(true);
  });

  it('Ctrl+End reaches the last option and the active descendant points at it', async () => {
    const { options, press, search } = await open('test-many');
    press('End', { ctrlKey: true });
    const last = options().at(-1)!;
    expect(last.textContent).toBe('Name9999');
    expect(last.hasAttribute('data-active')).toBe(true);
    expect(search.getAttribute('aria-activedescendant')).toBe(last.id);
    expect(options().length).toBeLessThan(40);
    press('PageUp');
    const active = options().find(option => option.hasAttribute('data-active'))!;
    expect(active.getAttribute('aria-posinset')).not.toBe('10000');
    expect(search.getAttribute('aria-activedescendant')).toBe(active.id);
  });

  it('Enter chooses an option that was not rendered at first', async () => {
    const { press, select } = await open('test-many');
    press('End', { ctrlKey: true });
    press('Enter');
    expect(select.value).toBe('9999');
  });

  it('searching renders the matching options again', async () => {
    const { options, search } = await open('test-many');
    search.value = 'name9';
    search.dispatchEvent(new Event('input'));
    expect(options().length).toBeLessThan(40);
    expect(options()[0]!.getAttribute('aria-setsize')).toBe('1111');
    search.value = 'name9999';
    search.dispatchEvent(new Event('input'));
    expect(options()).toHaveLength(1);
  });
});
