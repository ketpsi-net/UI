import { defineBehavior, defineLookup, flushBehaviors, getBehavior, type KpLookupContext, registerLookup } from '@ketpsi-net/ui-core';
import { KpField } from '../field/field';
import { KpLookup } from './lookup';

interface User {
  gid: string;
  name: string;
}

const users: User[] = Array.from({ length: 50 }, (_, index) => ({ gid: `u${index + 1}`, name: `User ${index + 1}` }));
const calls: KpLookupContext[] = [];

beforeAll(() => {
  defineBehavior(KpLookup);
  defineBehavior(KpField);
  registerLookup(
    'test-users',
    defineLookup({
      load: (_params: void, context: KpLookupContext) => {
        calls.push(context);
        if (context.values) return users.filter(user => context.values!.includes(user.gid));
        if (context.query === 'boom') return Promise.reject(new Error('offline'));
        if (context.query === 'slow') return new Promise<User[]>(() => {});
        const query = (context.query ?? '').toLowerCase();
        return users.filter(user => user.name.toLowerCase().includes(query)).slice(0, 5);
      },
      value: user => user.gid,
      display: user => user.name,
    }),
  );
});

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  vi.useRealTimers();
  calls.length = 0;
  document.body.replaceChildren();
  flushBehaviors();
});

async function render(attributes = '') {
  document.body.innerHTML = `<form><div kp-field><label>Assignee</label><select kp-lookup="test-users" server-search name="assignee" ${attributes}></select></div></form>`;
  flushBehaviors();
  const select = document.querySelector('select')!;
  const lookup = getBehavior(select, KpLookup)!;
  await lookup.loaded;
  const trigger = document.querySelector<HTMLButtonElement>('[kp-lookup-trigger]')!;
  const search = document.querySelector<HTMLInputElement>('[kp-lookup-search]')!;
  const listed = () => [...document.querySelectorAll<HTMLElement>('[kp-lookup-list] [role="option"]')].map(li => li.textContent);
  const status = () => document.querySelector<HTMLElement>('[kp-lookup-status]')!;
  return { select, lookup, trigger, search, listed, status };
}

async function type(search: HTMLInputElement, text: string) {
  search.value = text;
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(300);
}

describe('kp-lookup server-search', () => {
  it('loads nothing up front and asks the server after a pause in typing', async () => {
    const { lookup, trigger, search, listed, status } = await render();
    expect(calls).toEqual([]);
    expect(lookup.items).toEqual([]);

    trigger.click();
    expect(status().textContent).toBe('Type to search');

    search.value = 'User 1';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    search.value = 'User 12';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(300);
    expect(calls.map(call => call.query)).toEqual(['User 12']); // one request for the pause, not one per key
    expect(listed()).toEqual(['User 12']);
  });

  it('keeps the chosen item, its value and text, across later searches', async () => {
    const { select, lookup, trigger, search, listed } = await render();
    trigger.click();
    await type(search, 'User 3');
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(lookup.formValue).toBe('u3');

    trigger.click();
    await type(search, 'User 4');
    expect(listed()).toEqual(['User 4', 'User 40', 'User 41', 'User 42', 'User 43']);
    expect(select.value).toBe('u3');
    expect(document.querySelector('[kp-lookup-text]')!.textContent).toBe('User 3');
    expect(new FormData(select.form!).get('assignee')).toBe('u3');
  });

  it('fetches only the items of a value set before any search, with context.values', async () => {
    const { lookup } = await render('multiple');
    lookup.setValue(['u7', 'u9']);
    await vi.advanceTimersByTimeAsync(0);
    await lookup.loaded;
    expect(calls.at(-1)?.values).toEqual(['u7', 'u9']);
    expect(calls.at(-1)?.query).toBeUndefined();
    expect(lookup.formValue).toEqual(['u7', 'u9']);
    expect([...document.querySelectorAll('[kp-lookup-chip]')].map(chip => chip.textContent)).toEqual([
      expect.stringContaining('User 7'),
      expect.stringContaining('User 9'),
    ]);
  });

  it('a single value assigned from code fetches its item too', async () => {
    const { select, lookup } = await render();
    select.value = 'u20';
    await vi.advanceTimersByTimeAsync(0);
    await lookup.loaded;
    expect(calls.at(-1)?.values).toEqual(['u20']);
    expect(select.value).toBe('u20');
    expect(lookup.selectedItem).toEqual({ gid: 'u20', name: 'User 20' });
  });

  it('with min-length 0 searches on opening; a failed search says so and can be tried again', async () => {
    const { trigger, search, listed, status } = await render('min-length="0"');
    trigger.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.map(call => call.query)).toEqual(['']);
    expect(listed()).toHaveLength(5);

    await type(search, 'boom');
    expect(status().textContent).toBe("Couldn't load the items");
    await type(search, 'User 2');
    expect(listed()[0]).toBe('User 2');
  });

  it('aborts the search that a newer one replaces', async () => {
    const { trigger, search } = await render();
    trigger.click();
    await type(search, 'slow');
    await type(search, 'User 2');
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(calls[1]!.signal.aborted).toBe(false);
  });
});
