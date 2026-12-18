import { flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ensureDefined } from '../internal/ensure-defined';
import { KpList } from '../list/list';
import { KpTree } from './tree';

beforeAll(() => {
  ensureDefined(KpTree);
  ensureDefined(KpList);
});
afterEach(() => document.body.replaceChildren());

function key(target: Element, name: string, init: KeyboardEventInit = {}): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
}

describe('kp-tree', () => {
  function mount(dir = 'ltr'): { tree: HTMLUListElement; behavior: KpTree; item: (value: string) => HTMLLIElement } {
    document.body.innerHTML = `
      <ul kp-tree dir="${dir}" aria-label="Accounts">
        <li data-value="1"><span>Assets</span>
          <ul><li data-value="11">Cash</li><li data-value="12">Banks</li></ul>
        </li>
        <li data-value="2"><span>Liabilities</span>
          <ul><li data-value="21">Loans</li></ul>
        </li>
        <li data-value="3">Equity</li>
      </ul>`;
    flushBehaviors();
    const tree = document.querySelector<HTMLUListElement>('[kp-tree]')!;
    return { tree, behavior: getBehavior(tree, KpTree)!, item: value => tree.querySelector<HTMLLIElement>(`li[data-value="${value}"]`)! };
  }

  it('sets roles, levels and one tab stop, with branches closed', () => {
    const { tree, item } = mount();
    expect(tree.getAttribute('role')).toBe('tree');
    expect(item('11').getAttribute('role')).toBe('treeitem');
    expect(item('11').getAttribute('aria-level')).toBe('2');
    expect(item('1').getAttribute('aria-expanded')).toBe('false');
    expect(item('3').hasAttribute('aria-expanded')).toBe(false);
    expect(item('1').querySelector('ul')!.hidden).toBe(true);
    expect([...tree.querySelectorAll('li')].filter(li => li.tabIndex === 0)).toEqual([item('1')]);
  });

  it('opens with the inline-end arrow, walks in, and closes back to the parent (RTL aware)', () => {
    const { item, behavior } = mount('rtl');
    item('1').focus();
    key(item('1'), 'ArrowLeft');
    expect(item('1').getAttribute('aria-expanded')).toBe('true');
    expect(behavior.visibleItems.map(li => li.dataset['value'])).toEqual(['1', '11', '12', '2', '3']);
    key(item('1'), 'ArrowLeft');
    expect(document.activeElement).toBe(item('11'));
    key(item('11'), 'ArrowDown');
    expect(document.activeElement).toBe(item('12'));
    key(item('12'), 'ArrowRight');
    expect(document.activeElement).toBe(item('1'));
    key(item('1'), 'ArrowRight');
    expect(item('1').getAttribute('aria-expanded')).toBe('false');
  });

  it('selects with Enter and click, and fires events', () => {
    const { tree, item } = mount();
    const selected: string[][] = [];
    const toggled: boolean[] = [];
    tree.addEventListener('kp-tree-select', event => selected.push((event as CustomEvent<{ values: string[] }>).detail.values));
    tree.addEventListener('kp-tree-toggle', event => toggled.push((event as CustomEvent<{ expanded: boolean }>).detail.expanded));
    item('3').focus();
    key(item('3'), 'Enter');
    item('1').querySelector('span')!.click();
    expect(selected).toEqual([['3'], ['1']]);
    expect(toggled).toEqual([true]);
    expect(item('1').getAttribute('aria-selected')).toBe('true');
    expect(item('3').getAttribute('aria-selected')).toBe('false');
  });

  it('selects by value and opens the parents, and jumps by typed letters', () => {
    const { behavior, item } = mount();
    behavior.select(['21']);
    expect(item('2').getAttribute('aria-expanded')).toBe('true');
    expect(behavior.values).toEqual(['21']);
    item('1').focus();
    key(item('1'), 'e');
    expect(document.activeElement).toBe(item('3'));
    key(item('3'), '*');
    expect(item('1').getAttribute('aria-expanded')).toBe('true');
  });
});

describe('kp-list', () => {
  function mount(multiple = false): { list: HTMLUListElement; behavior: KpList; items: HTMLLIElement[] } {
    document.body.innerHTML = `
      <ul kp-list ${multiple ? 'multiple' : ''} aria-label="Branches">
        <li data-value="10">Central</li>
        <li data-value="20">Vanak</li>
        <li data-value="30" aria-disabled="true">Closed</li>
        <li data-value="40">Tajrish</li>
      </ul>`;
    flushBehaviors();
    const list = document.querySelector<HTMLUListElement>('[kp-list]')!;
    return { list, behavior: getBehavior(list, KpList)!, items: [...list.querySelectorAll('li')] };
  }

  it('single choice follows focus and skips disabled items', () => {
    const { list, behavior, items } = mount();
    const changes: string[][] = [];
    list.addEventListener('kp-list-change', event => changes.push((event as CustomEvent<{ values: string[] }>).detail.values));
    expect(list.getAttribute('role')).toBe('listbox');
    expect(items[0]!.tabIndex).toBe(0);
    items[0]!.focus();
    key(items[0]!, 'ArrowDown');
    key(items[1]!, 'ArrowDown');
    expect(document.activeElement).toBe(items[3]);
    expect(behavior.value).toBe('40');
    expect(changes).toEqual([['20'], ['40']]);
  });

  it('multiple: Space toggles, Shift+click extends, Ctrl+A selects all enabled', () => {
    const { behavior, items } = mount(true);
    items[0]!.focus();
    key(items[0]!, ' ');
    expect(behavior.values).toEqual(['10']);
    items[3]!.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(behavior.values).toEqual(['10', '20', '40']);
    key(items[3]!, ' ');
    expect(behavior.values).toEqual(['10', '20']);
    key(items[3]!, 'a', { ctrlKey: true });
    expect(behavior.values).toEqual(['10', '20', '40']);
  });

  it('multiple: a plain click toggles the item, like a checkbox; single: a click selects only that item', () => {
    const { list, behavior, items } = mount(true);
    const changes: string[][] = [];
    list.addEventListener('kp-list-change', event => changes.push((event as CustomEvent<{ values: string[] }>).detail.values));
    const click = (index: number) => items[index]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    click(0);
    click(1);
    expect(behavior.values).toEqual(['10', '20']);
    click(0);
    expect(behavior.values).toEqual(['20']);
    expect(changes.length).toBe(3);

    const single = mount();
    single.items[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    single.items[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(single.behavior.values).toEqual(['20']);
  });

  it('sets values from code and jumps by typed letters', () => {
    const { behavior, items } = mount();
    behavior.values = ['20'];
    expect(items[1]!.getAttribute('aria-selected')).toBe('true');
    items[0]!.focus();
    key(items[0]!, 't');
    expect(document.activeElement).toBe(items[3]);
  });

  describe('with children', () => {
    function mountTree() {
      document.body.innerHTML = `
        <form>
          <ul kp-list multiple name="branches" aria-label="Branches">
            <li data-value="teh">Tehran
              <ul>
                <li data-value="10">Central</li>
                <li data-value="20">Vanak</li>
                <li data-value="30" aria-disabled="true">Closed</li>
              </ul>
            </li>
            <li data-value="40">Isfahan</li>
          </ul>
        </form>`;
      flushBehaviors();
      const list = document.querySelector<HTMLUListElement>('[kp-list]')!;
      const item = (value: string) => list.querySelector<HTMLLIElement>(`[data-value="${value}"]`)!;
      return { list, behavior: getBehavior(list, KpList)!, item, form: document.querySelector('form')! };
    }
    const click = (element: Element) => element.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    it('shows a parent as checked, mixed or empty from its children, and values hold only the children', () => {
      const { list, behavior, item } = mountTree();
      const parent = item('teh');
      expect(parent.getAttribute('role')).toBe('option');
      expect(parent.querySelector('ul')!.getAttribute('role')).toBe('group');
      expect(parent.getAttribute('aria-checked')).toBe('false');
      expect(behavior.items.map(element => element.dataset['value'])).toEqual(['teh', '10', '20', '30', '40']);

      click(item('10'));
      expect(parent.getAttribute('aria-checked')).toBe('mixed');
      expect(parent.getAttribute('aria-selected')).toBe('false');
      expect(behavior.values).toEqual(['10']);
      item('30').setAttribute('aria-selected', 'true');
      click(item('20'));
      expect(parent.getAttribute('aria-checked')).toBe('true');
      expect(behavior.values).toEqual(['10', '20', '30']);
      expect(list.querySelectorAll('[aria-checked]').length).toBe(1);
    });

    it('selects or clears all enabled children from the parent, with click and Space', () => {
      const { behavior, item } = mountTree();
      const parent = item('teh');
      const changes: string[][] = [];
      parent.closest('[kp-list]')!.addEventListener('kp-list-change', event => changes.push((event as CustomEvent<{ values: string[] }>).detail.values));
      click(parent);
      expect(behavior.values).toEqual(['10', '20']);
      expect(parent.getAttribute('aria-checked')).toBe('mixed'); // the disabled child stays unselected
      click(parent); // every enabled child is selected: clears them
      expect(behavior.values).toEqual([]);
      expect(parent.getAttribute('aria-checked')).toBe('false');
      click(item('20'));
      expect(parent.getAttribute('aria-checked')).toBe('mixed');
      parent.focus();
      key(parent, ' '); // some selected: selects the rest
      expect(behavior.values).toEqual(['10', '20']);
      expect(changes).toEqual([['10', '20'], [], ['20'], ['10', '20']]);
    });

    it('follows values set by code, types by its own text, and submits only the children', async () => {
      const { behavior, item, form } = mountTree();
      behavior.values = ['10', '20', 'teh'];
      expect(item('teh').getAttribute('aria-checked')).toBe('mixed');
      expect(new FormData(form).getAll('branches')).toEqual(['10', '20']);
      item('30').setAttribute('aria-selected', 'true');
      await new Promise(resolve => setTimeout(resolve));
      expect(item('teh').getAttribute('aria-checked')).toBe('true');
      item('40').focus();
      key(item('40'), 't');
      expect(document.activeElement).toBe(item('teh'));
    });
  });
});

