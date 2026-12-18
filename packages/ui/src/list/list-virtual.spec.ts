import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { KpList } from './list';

beforeAll(() => defineBehavior(KpList));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function mount(count: number, attributes = 'multiple'): { list: HTMLElement; behavior: KpList } {
  const items = Array.from({ length: count }, (_, index) => `<li data-value="${index}">Item${index}</li>`).join('');
  document.body.innerHTML = `<ul kp-list ${attributes} aria-label="Many">${items}</ul>`;
  flushBehaviors();
  const list = document.querySelector<HTMLElement>('[kp-list]')!;
  return { list, behavior: getBehavior(list, KpList)! };
}

const options = (list: HTMLElement) => [...list.querySelectorAll<HTMLElement>('[role="option"]')];

function key(target: HTMLElement, name: string, init: KeyboardEventInit = {}): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
}

describe('kp-list windowing', () => {
  it('renders a small window of 10,000 items with their real position', () => {
    const { list, behavior } = mount(10_000);
    expect(behavior.windowed).toBe(true);
    expect(behavior.items).toHaveLength(10_000);
    expect(options(list).length).toBeLessThan(40);
    const first = options(list)[0]!;
    expect(first.getAttribute('aria-setsize')).toBe('10000');
    expect(first.getAttribute('aria-posinset')).toBe('1');
    expect(first.tabIndex).toBe(0);
    expect(list.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it('does not window a short list, nor one forced off, and windows a short one forced on', () => {
    expect(mount(50).behavior.windowed).toBe(false);
    expect(mount(500, 'multiple virtual="off"').behavior.windowed).toBe(false);
    expect(options(mount(500, 'virtual="off"').list)).toHaveLength(500);
    const forced = mount(50, 'virtual');
    expect(forced.behavior.windowed).toBe(true);
    expect(mount(60, 'virtual-threshold="50"').behavior.windowed).toBe(true);
  });

  it('never windows a list with nested items', () => {
    const items = Array.from({ length: 300 }, (_, index) => `<li>Item${index}</li>`).join('');
    document.body.innerHTML = `<ul kp-list multiple virtual aria-label="Tree"><li>Parent<ul>${items}</ul></li></ul>`;
    flushBehaviors();
    expect(getBehavior(document.querySelector<HTMLElement>('[kp-list]')!, KpList)!.windowed).toBe(false);
  });

  it('End reaches the last item, which is scrolled in and focused', () => {
    const { list, behavior } = mount(10_000);
    const first = options(list)[0]!;
    first.focus();
    key(first, 'End');
    const last = options(list).at(-1)!;
    expect(last.textContent).toBe('Item9999');
    expect(document.activeElement).toBe(last);
    expect(last.getAttribute('aria-posinset')).toBe('10000');
    expect(last.tabIndex).toBe(0);
    expect(list.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    expect(options(list).length).toBeLessThan(40);

    key(last, 'Home');
    expect(document.activeElement?.textContent).toBe('Item0');
    expect(behavior.items).toHaveLength(10_000);
  });

  it('PageDown moves a screenful and ArrowDown past the window keeps going', () => {
    const { list } = mount(10_000);
    options(list)[0]!.focus();
    key(document.activeElement as HTMLElement, 'PageDown');
    const index = Number((document.activeElement as HTMLElement).dataset['value']);
    expect(index).toBeGreaterThan(5);
    expect(index).toBeLessThan(40);
    key(document.activeElement as HTMLElement, 'ArrowDown');
    expect((document.activeElement as HTMLElement).dataset['value']).toBe(String(index + 1));
    key(document.activeElement as HTMLElement, 'PageUp');
    expect(Number((document.activeElement as HTMLElement).dataset['value'])).toBeLessThan(index);
  });

  it('typeahead finds an item that is not rendered', () => {
    const { list, behavior } = mount(10_000);
    options(list)[0]!.focus();
    for (const character of 'item9999') key(document.activeElement as HTMLElement, character);
    expect(document.activeElement?.textContent).toBe('Item9999');
    expect(behavior.items[9999]).toBe(document.activeElement);
  });

  it('Ctrl+A and Shift+End select items that are not rendered; selection lives in the items', () => {
    const { list, behavior } = mount(10_000);
    const first = options(list)[0]!;
    first.focus();
    key(first, 'a', { ctrlKey: true });
    expect(behavior.values).toHaveLength(10_000);
    expect(options(list).length).toBeLessThan(40);

    key(first, ' '); // toggles item 0 off
    expect(behavior.values).toHaveLength(9_999);
    key(first, 'End', { shiftKey: true });
    expect(behavior.values).toHaveLength(10_000);
    expect(behavior.selectedItems.at(-1)!.textContent).toBe('Item9999');
    // Scrolling back renders the item with its selected state.
    key(document.activeElement as HTMLElement, 'Home');
    expect(options(list)[0]!.getAttribute('aria-selected')).toBe('true');
  });

  it('a click selects an item and shift+click extends over unrendered items', () => {
    const { list, behavior } = mount(10_000);
    options(list)[2]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(behavior.values).toEqual(['2']);
    behavior.scrollToIndex(5000);
    const target = behavior.items[5000]!;
    expect(target.isConnected).toBe(true);
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(behavior.values).toHaveLength(4999);
  });

  it('values can be set by code and setItems replaces the items', () => {
    const { list, behavior } = mount(1000);
    behavior.values = ['700', '3'];
    expect(behavior.values).toEqual(['3', '700']);
    const items = behavior.items.slice(0, 10);
    behavior.setItems(items);
    expect(behavior.windowed).toBe(false); // under the threshold again: everything is in the DOM
    expect(options(list)).toHaveLength(10);
  });

  it('puts every item back in the DOM when forced off', async () => {
    const { list, behavior } = mount(500);
    expect(behavior.windowed).toBe(true);
    list.setAttribute('virtual', 'off');
    await Promise.resolve();
    expect(behavior.windowed).toBe(false);
    expect(options(list)).toHaveLength(500);
    expect(list.hasAttribute('data-virtual')).toBe(false);
    expect(options(list)[0]!.hasAttribute('aria-setsize')).toBe(false);
  });

  it('items added by code join a windowed list', async () => {
    const { list, behavior } = mount(500);
    const extra = document.createElement('li');
    extra.dataset['value'] = 'extra';
    extra.textContent = 'Extra';
    list.append(extra);
    await Promise.resolve();
    expect(behavior.items).toHaveLength(501);
    expect(behavior.items.at(-1)).toBe(extra);
    expect(extra.isConnected).toBe(false); // far below the window
  });
});
