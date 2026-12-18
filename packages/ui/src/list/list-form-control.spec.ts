import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue } from '@ketpsi-net/ui-core';
import { KpField } from '../field/field';
import { KpList } from './list';

beforeAll(() => {
  defineBehavior(KpList);
  defineBehavior(KpField);
});
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

const ITEMS = '<li data-value="10">Central</li><li data-value="20" aria-selected="true">Vanak</li><li data-value="30">Karaj</li>';

function click(list: HTMLElement, value: string, init: MouseEventInit = {}) {
  list.querySelector<HTMLElement>(`[data-value="${value}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init }));
}

describe('kp-list in a form', () => {
  it('submits its selection under its name and puts it back on reset', async () => {
    document.body.innerHTML = `<form><ul kp-list multiple name="branches">${ITEMS}</ul></form>`;
    flushBehaviors();
    const form = document.querySelector('form')!;
    const list = document.querySelector<HTMLElement>('[kp-list]')!;
    const select = list.previousElementSibling as HTMLSelectElement;
    expect(select.matches('select[data-kp-list-control][data-kp-enhanced]')).toBe(true);
    expect(select.tabIndex).toBe(-1);
    expect(new FormData(form).getAll('branches')).toEqual(['20']);

    click(list, '30');
    expect(new FormData(form).getAll('branches')).toEqual(['20', '30']);
    expect(getFormValue(form)).toEqual({ branches: ['20', '30'] });

    getBehavior(list, KpList)!.values = ['10']; // from code: no event, the form still follows
    expect(new FormData(form).getAll('branches')).toEqual(['10']);

    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(getBehavior(list, KpList)!.values).toEqual(['20']);
  });

  it('is named by the field label and shows the required error on the list', async () => {
    document.body.innerHTML = `
      <form>
        <div kp-field>
          <label>Branches</label>
          <ul kp-list required>${ITEMS.replace(' aria-selected="true"', '')}</ul>
          <small kp-hint>One or more</small>
        </div>
      </form>`;
    flushBehaviors();
    const host = document.querySelector<HTMLElement>('[kp-field]')!;
    const label = host.querySelector('label')!;
    const list = host.querySelector<HTMLElement>('[kp-list]')!;
    const select = list.previousElementSibling as HTMLSelectElement;
    const field = getBehavior(host, KpField)!;
    await Promise.resolve(); // the label and descriptions are copied to the list by an observer

    expect(field.control).toBe(select);
    expect(label.htmlFor).toBe(select.id);
    expect(list.getAttribute('aria-labelledby')).toBe(label.id);
    expect(list.getAttribute('aria-required')).toBe('true');
    expect(list.getAttribute('aria-describedby')).toContain(host.querySelector('[kp-hint]')!.id);
    expect(document.querySelector('form')!.checkValidity()).toBe(false);

    field.validate();
    await Promise.resolve();
    expect(host.hasAttribute('data-invalid')).toBe(true);
    expect(list.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector('[kp-error]')!.textContent).toBe(en.text.required);

    click(list, '20');
    await Promise.resolve();
    expect(host.hasAttribute('data-invalid')).toBe(false);
    expect(list.hasAttribute('aria-invalid')).toBe(false);
    expect(host.hasAttribute('data-filled')).toBe(true);
  });

  it('focuses the list when its stand-in is focused, skips it while disabled, and cleans up', () => {
    document.body.innerHTML = `<form><div kp-field><label>Branches</label><ul kp-list required>${ITEMS}</ul></div></form>`;
    flushBehaviors();
    const list = document.querySelector<HTMLElement>('[kp-list]')!;
    const select = list.previousElementSibling as HTMLSelectElement;
    select.focus();
    expect(document.activeElement).toBe(list.querySelector('[data-value="20"]'));

    list.setAttribute('aria-disabled', 'true');
    flushBehaviors();
    return Promise.resolve().then(() => {
      expect(select.disabled).toBe(true);
      list.removeAttribute('kp-list');
      flushBehaviors();
      expect(document.querySelector('select')).toBeNull();
      expect(list.hasAttribute('aria-labelledby')).toBe(false);
      expect(list.hasAttribute('aria-required')).toBe(false);
    });
  });
});
