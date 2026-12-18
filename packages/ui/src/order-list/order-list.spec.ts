import { flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ensureDefined } from '../internal/ensure-defined';
import { KpOrderList, type KpReorderDetail } from './order-list';

beforeAll(() => ensureDefined(KpOrderList));
afterEach(() => document.body.replaceChildren());

function mount() {
  document.body.innerHTML = `
    <form>
      <ol kp-order-list name="gateways" aria-label="Gateways">
        <li data-value="a">Mellat <button type="button">Edit</button></li>
        <li data-value="b"><b kp-order-list-label>Saman</b> <small>terminal 2</small></li>
        <li data-value="c">Pasargad</li>
      </ol>
    </form>`;
  flushBehaviors();
  const list = document.querySelector<HTMLOListElement>('[kp-order-list]')!;
  const item = (value: string) => list.querySelector<HTMLLIElement>(`[data-value="${value}"]`)!;
  const button = (command: string) => document.querySelector<HTMLButtonElement>(`[kp-order-list-command="${command}"]`)!;
  return { list, behavior: getBehavior(list, KpOrderList)!, item, button, form: document.querySelector('form')! };
}

function key(target: Element, name: string, init: KeyboardEventInit = {}): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
}

function entries(form: HTMLFormElement): string[] {
  const formData = new FormData();
  form.dispatchEvent(Object.assign(new Event('formdata'), { formData }));
  return formData.getAll('gateways') as string[];
}

describe('kp-order-list', () => {
  it('moves the current item with the buttons and announces its place', () => {
    const { behavior, item, button } = mount();
    expect(item('a').tabIndex).toBe(0);
    expect(button('up').disabled).toBe(true); // nothing current yet
    item('b').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(button('up').disabled).toBe(false);
    button('up').click();
    expect(behavior.values).toEqual(['b', 'a', 'c']);
    expect(button('up').disabled).toBe(true);
    button('bottom').click();
    expect(behavior.values).toEqual(['a', 'c', 'b']);
    expect(document.querySelector('[kp-order-list-status]')!.textContent).toBe('Saman: 3 of 3');
    expect(button('down').getAttribute('aria-label')).toBe('Move down');
  });

  it('announces an item by its label, else by its text without buttons', () => {
    const { behavior, item } = mount();
    behavior.move(item('a'), 2);
    expect(document.querySelector('[kp-order-list-status]')!.textContent).toBe('Mellat: 3 of 3');
  });

  it('moves with Alt+arrows and focuses with arrows; keys in a button inside stay its own', () => {
    const { behavior, item } = mount();
    item('a').focus();
    key(item('a'), 'ArrowDown');
    expect(document.activeElement).toBe(item('b'));
    key(item('b'), 'ArrowDown', { altKey: true });
    expect(behavior.values).toEqual(['a', 'c', 'b']);
    expect(document.activeElement).toBe(item('b'));
    key(item('b'), 'Home', { altKey: true });
    expect(behavior.values).toEqual(['b', 'a', 'c']);
    key(item('a').querySelector('button')!, 'ArrowDown', { altKey: true });
    expect(behavior.values).toEqual(['b', 'a', 'c']);
  });

  it('fires a cancelable kp-reorder, submits the values in order, and stops when disabled', () => {
    const { list, behavior, item, form } = mount();
    const seen: KpReorderDetail[] = [];
    list.addEventListener('kp-reorder', event => {
      seen.push((event as CustomEvent<KpReorderDetail>).detail);
      if (seen.length === 1) event.preventDefault();
    });
    expect(behavior.move(item('c'), 0)).toBe(false);
    expect(behavior.values).toEqual(['a', 'b', 'c']);
    expect(seen[0]).toMatchObject({ from: 2, to: 0, values: ['c', 'a', 'b'] });
    expect(behavior.move(item('c'), 0)).toBe(true);
    expect(entries(form)).toEqual(['c', 'a', 'b']);
    list.setAttribute('aria-disabled', 'true');
    expect(behavior.move(item('c'), 2)).toBe(false);
  });

  it('drops a dragged item before or after another', () => {
    const { behavior, item } = mount();
    const drag = (type: string, target: Element, clientY = 0) =>
      target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientY, dataTransfer: null }));
    drag('dragstart', item('a'));
    drag('dragover', item('c'), 1); // jsdom boxes are 0 high: below the middle, so after
    expect(item('c').hasAttribute('data-drop-after')).toBe(true);
    drag('drop', item('c'), 1);
    expect(behavior.values).toEqual(['b', 'c', 'a']);
    expect(document.querySelector('[data-drop-after], [data-dragging]')).toBeNull();
  });
});
