import { flushBehaviors, getBehavior } from '@ketpsi/ui-core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { hasLateKpItems, readKpValue, writeKpValue } from '../form/control-value';
import { ensureDefined } from '../internal/ensure-defined';
import { KpTree } from './tree';

beforeAll(() => ensureDefined(KpTree));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));

/** Users (view, edit) and Sales > Refunds (approve, pay [locked]), plus a top leaf. */
function mount(attributes = '', dir = 'ltr') {
  document.body.innerHTML = `<form><ul kp-tree checkboxes ${attributes} dir="${dir}" aria-label="Permissions">
    <li data-value="users" aria-expanded="true"><span>Users</span>
      <ul><li data-value="view" aria-checked="true">View</li><li data-value="edit">Edit</li></ul></li>
    <li data-value="sales"><span>Sales</span>
      <ul><li data-value="refunds"><span>Refunds</span>
        <ul><li data-value="approve">Approve</li><li data-value="pay" aria-disabled="true">Pay</li></ul></li></ul></li>
    <li data-value="reports">Reports</li>
  </ul></form>`;
  flushBehaviors();
  const host = document.querySelector<HTMLUListElement>('[kp-tree]')!;
  const tree = getBehavior(host, KpTree)!;
  const item = (value: string) => host.querySelector<HTMLLIElement>(`li[data-value="${value}"]`)!;
  const state = (value: string) => item(value).getAttribute('aria-checked');
  const events: string[][] = [];
  host.addEventListener('kp-tree-select', event => events.push((event as CustomEvent<{ values: string[] }>).detail.values));
  return { host, tree, item, state, events, form: document.querySelector('form')! };
}

describe('kp-tree checkboxes', () => {
  it('gives every item a checkbox, and branches the state of what is under them', () => {
    const { host, tree, state } = mount();
    expect(['users', 'view', 'edit', 'sales', 'reports'].map(state)).toEqual(['mixed', 'true', 'false', 'false', 'false']);
    expect(host.querySelector('[aria-selected]')).toBeNull();
    expect(tree.values).toEqual(['view']);
  });

  it('checks everything under a branch, then clears it, without opening it', () => {
    const { item, state, events } = mount();
    item('users').querySelector('span')!.click();
    expect(['users', 'view', 'edit'].map(state)).toEqual(['true', 'true', 'true']);
    item('users').querySelector('span')!.click();
    expect(['users', 'view', 'edit'].map(state)).toEqual(['false', 'false', 'false']);
    expect(events).toEqual([['view', 'edit'], []]);
    expect(item('users').getAttribute('aria-expanded')).toBe('true');
    item('sales').querySelector('span')!.click();
    expect(item('sales').getAttribute('aria-expanded')).toBe('false');
  });

  it('leaves locked items as they are, so their branch shows a dash', () => {
    const { item, state, events } = mount();
    item('sales').querySelector('span')!.click();
    expect(['sales', 'refunds', 'approve', 'pay'].map(state)).toEqual(['mixed', 'mixed', 'true', 'false']);
    item('pay').click();
    expect(events).toHaveLength(1);
    item('sales').querySelector('span')!.click();
    expect(state('approve')).toBe('false');
  });

  it.each([['ltr', 110], ['rtl', 290]])('opens and closes with a click on the chevron only (%s)', (dir, x) => {
    const { item, state } = mount('', dir);
    const label = item('users').querySelector('span')!;
    vi.spyOn(label, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 200, 30));
    label.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x }));
    expect(item('users').getAttribute('aria-expanded')).toBe('false');
    expect(state('users')).toBe('mixed');
    label.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: 200 }));
    expect(item('users').getAttribute('aria-expanded')).toBe('false');
    expect(state('users')).toBe('true');
  });

  it('ignores a click in the blank space beside nested items', () => {
    const { item, events } = mount();
    item('users').querySelector('ul')!.click();
    expect(events).toEqual([]);
  });

  it('checks with Space and Enter, and everything with Ctrl+A', () => {
    const { item, tree } = mount();
    item('reports').focus();
    key(item('reports'), ' ');
    expect(tree.values).toEqual(['view', 'reports']);
    key(item('reports'), 'Enter');
    expect(tree.values).toEqual(['view']);
    key(item('reports'), 'a', { ctrlKey: true });
    expect(tree.values).toEqual(['view', 'edit', 'approve', 'reports']);
  });

  it('blocks every change while the tree is disabled, but still opens', () => {
    const { host, item, events } = mount('aria-disabled="true"');
    item('reports').click();
    key(item('reports'), 'a', { ctrlKey: true });
    expect(events).toEqual([]);
    item('sales').focus();
    key(item('sales'), 'ArrowRight');
    expect(item('sales').getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it('takes values from code: leaves only, no event, branches stay closed', () => {
    const { tree, item, state, events } = mount();
    tree.values = ['approve', 'users'];
    expect(tree.values).toEqual(['approve']);
    expect([state('users'), state('sales')]).toEqual(['false', 'mixed']);
    expect(item('sales').getAttribute('aria-expanded')).toBe('false');
    expect(events).toEqual([]);
  });

  it('follows items and states written by a framework', async () => {
    const { item, state } = mount();
    item('edit').setAttribute('aria-checked', 'true');
    await settle();
    expect(state('users')).toBe('true');
    const added = document.createElement('li');
    added.textContent = 'Delete';
    item('users').querySelector('ul')!.append(added);
    await settle();
    expect(added.getAttribute('aria-checked')).toBe('false');
    expect(state('users')).toBe('mixed');
  });

  it('is part of its form with name and required, and follows a reset', async () => {
    const { form, item, tree } = mount('name="permissions" required');
    expect(new FormData(form).getAll('permissions')).toEqual(['view']);
    item('view').click();
    expect(new FormData(form).getAll('permissions')).toEqual([]);
    expect(form.checkValidity()).toBe(false);
    item('sales').querySelector('span')!.click();
    expect(new FormData(form).getAll('permissions')).toEqual(['approve']);
    expect(form.checkValidity()).toBe(true);
    form.reset();
    await settle();
    expect(tree.values).toEqual(['view']);
    expect(item('users').getAttribute('aria-checked')).toBe('mixed');
  });

  it('switches back to a plain tree when the attribute goes', () => {
    const { host, tree } = mount('name="permissions"');
    host.removeAttribute('checkboxes');
    tree.attributeChanged('checkboxes');
    expect(host.querySelector('li[aria-checked]')).toBeNull();
    expect(host.querySelectorAll('li[aria-selected="false"]')).toHaveLength(8);
    expect(document.querySelector('select')).toBeNull();
  });

  it('is a control for the framework adapters; a plain tree is not', () => {
    const { host } = mount();
    writeKpValue(host, ['edit']);
    expect(readKpValue(host)).toEqual(['edit']);
    expect(hasLateKpItems(host)).toBe(true);
    writeKpValue(host, null);
    expect(readKpValue(host)).toEqual([]);
    document.body.innerHTML = '<ul kp-tree><li>One</li></ul>';
    flushBehaviors();
    expect(readKpValue(document.querySelector('ul')!)).toBeUndefined();
  });
});
