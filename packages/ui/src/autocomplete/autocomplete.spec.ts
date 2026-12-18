import { defineBehavior, defineLookup, flushBehaviors, getBehavior, registerLookup, type KpLookupContext } from '@ketpsi-net/ui-core';
import { KpAutocomplete } from './autocomplete';

interface Bank {
  id: number;
  name: string;
}

const banks: Bank[] = [
  { id: 1, name: 'Melli' },
  { id: 2, name: 'Mellat' },
  { id: 3, name: 'Saderat' },
];
const serverCalls: (string | undefined)[] = [];

beforeAll(() => {
  defineBehavior(KpAutocomplete);
  registerLookup('test-bank', defineLookup({ load: () => banks, value: bank => bank.id, display: bank => bank.name }));
  registerLookup(
    'test-bank-server',
    defineLookup({
      load: (_params: void, context: KpLookupContext) => {
        serverCalls.push(context.query);
        return banks.filter(bank => bank.name.toLowerCase().startsWith(context.query?.toLowerCase() ?? ''));
      },
      value: bank => bank.id,
      display: bank => bank.name,
    }),
  );
});

afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  vi.useRealTimers();
});

const tick = () => new Promise(resolve => setTimeout(resolve));

function render(attributes = 'kp-autocomplete="test-bank"') {
  document.body.innerHTML = `<form><label for="bank">Bank</label><input id="bank" ${attributes}></form>`;
  flushBehaviors();
  const input = document.querySelector('input')!;
  const type = async (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await tick();
  };
  const key = (name: string) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    input.dispatchEvent(event);
    return event;
  };
  const options = () => [...document.querySelectorAll<HTMLElement>('[kp-lookup-list] [role="option"]')].map(option => option.textContent);
  return { input, type, key, options, behavior: getBehavior(input, KpAutocomplete)! };
}

describe('kp-autocomplete', () => {
  it('runs the busy ring while the app sets loading', () => {
    document.body.innerHTML = '<input kp-autocomplete="test-bank" loading>';
    flushBehaviors();
    const input = document.querySelector('input')!;
    expect(input.hasAttribute('kp-busy')).toBe(true);
    input.removeAttribute('loading');
    flushBehaviors();
    expect(input.hasAttribute('kp-busy')).toBe(false);
  });

  it('is a combobox that suggests matching items while typing', async () => {
    const { input, type, options, behavior } = render();
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('autocomplete')).toBe('off');
    await type('mel');
    expect(behavior.isOpen).toBe(true);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(options()).toEqual(['Melli', 'Mellat']);
    await type('');
    expect(behavior.isOpen).toBe(false);
  });

  it('chooses with the keyboard, fills the text and reports the item', async () => {
    const { input, type, key, behavior } = render();
    const events: string[] = [];
    let detail: unknown;
    input.addEventListener('input', () => events.push('input'));
    input.addEventListener('change', () => events.push('change'));
    input.addEventListener('kp-autocomplete-select', event => (detail = (event as CustomEvent).detail));

    await type('mel');
    events.length = 0;
    key('ArrowDown');
    key('ArrowDown');
    expect(input.getAttribute('aria-activedescendant')).toMatch(/-1$/);
    const enter = key('Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(input.value).toBe('Mellat');
    expect(events).toEqual(['input', 'change']);
    expect(detail).toEqual({ item: banks[1], value: 2 });
    expect(behavior.selectedItem).toBe(banks[1]);
    expect(behavior.isOpen).toBe(false);

    // Editing the text forgets the chosen item; any text is allowed.
    await type('Mellat Bank');
    expect(behavior.selectedItem).toBeNull();
    expect(input.value).toBe('Mellat Bank');
  });

  it('leaves Enter and Escape to the form when no suggestion is highlighted', async () => {
    const { type, key, behavior } = render();
    await type('zzz');
    expect(key('Enter').defaultPrevented).toBe(false);
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(behavior.isOpen).toBe(false);
    expect(key('Escape').defaultPrevented).toBe(false);
  });

  it('asks the server with the typed text after a pause, with server-search', async () => {
    vi.useFakeTimers();
    serverCalls.length = 0;
    const { input, options } = render('kp-autocomplete="test-bank-server" server-search');
    input.value = 'me';
    input.dispatchEvent(new Event('input'));
    input.value = 'mel';
    input.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(300);
    expect(serverCalls).toEqual(['mel']);
    expect(options()).toEqual(['Melli', 'Mellat']);
  });

  it('removes its list and the attributes it added when detached', () => {
    const { input } = render();
    input.removeAttribute('kp-autocomplete');
    flushBehaviors();
    expect(document.querySelector('[kp-lookup-popup]')).toBeNull();
    expect(input.hasAttribute('role')).toBe(false);
    expect(input.hasAttribute('autocomplete')).toBe(false);
  });
});
