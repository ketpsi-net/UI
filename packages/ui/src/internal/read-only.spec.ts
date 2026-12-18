import { defineBehavior, flushBehaviors } from '@ketpsi-net/ui-core';
import { KpField } from '../field/field';
import { KpForm } from '../form/form';

beforeAll(() => {
  defineBehavior(KpForm);
  defineBehavior(KpField);
});
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string): HTMLFormElement {
  document.body.innerHTML = html;
  flushBehaviors();
  return document.querySelector('form')!;
}

const settle = () => new Promise<void>(resolve => queueMicrotask(resolve));
const press = (target: Element, type: string) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};

describe('read-only controls', () => {
  it('takes a read-only text box out of the tab order and stops presses, keys and typing', () => {
    render('<form kp-form><div kp-field><label>Code</label><input name="code" value="A1" readonly><button kp-suffix type="button">x</button></div></form>');
    const input = document.querySelector('input')!;
    const field = document.querySelector('[kp-field]')!;
    expect(input.tabIndex).toBe(-1);
    expect(document.querySelector('button')!.tabIndex).toBe(-1);
    expect(field.hasAttribute('data-readonly')).toBe(true);
    expect(press(input, 'mousedown').defaultPrevented).toBe(true);
    const key = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
    input.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    input.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });

  it('keeps a read-only select and checkbox in the form data, unchangeable', () => {
    const form = render(`
      <form kp-form>
        <div kp-field><label>Status</label><select name="status" readonly><option value="1">Open</option><option value="2" selected>Paid</option></select></div>
        <label><input type="checkbox" name="inquiry" value="yes" checked readonly> Inquiry</label>
      </form>`);
    const select = form.querySelector('select')!;
    const checkbox = form.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(select.getAttribute('aria-readonly')).toBe('true');
    expect(checkbox.getAttribute('aria-readonly')).toBe('true');
    expect(select.tabIndex).toBe(-1);
    expect(checkbox.tabIndex).toBe(-1);
    expect(checkbox.closest('label')!.hasAttribute('data-readonly')).toBe(true);
    expect(press(select, 'mousedown').defaultPrevented).toBe(true);
    // Clicking the box or its label doesn't toggle it.
    checkbox.click();
    expect(checkbox.checked).toBe(true);
    checkbox.closest('label')!.click();
    expect(checkbox.checked).toBe(true);
    const data = new FormData(form);
    expect(data.get('status')).toBe('2');
    expect(data.get('inquiry')).toBe('yes');
  });

  it('makes a whole group read-only from the field, and gives everything back when readonly goes', async () => {
    const form = render(`
      <form kp-form>
        <fieldset kp-field readonly><legend>Kind</legend>
          <label><input type="radio" name="kind" value="a" checked> A</label>
          <label><input type="radio" name="kind" value="b" tabindex="0"> B</label>
        </fieldset>
      </form>`);
    const [a, b] = [...form.querySelectorAll<HTMLInputElement>('input')];
    b!.click();
    expect(a!.checked).toBe(true);
    expect(b!.tabIndex).toBe(-1);
    form.querySelector('fieldset')!.removeAttribute('readonly');
    await settle();
    expect(a!.hasAttribute('tabindex')).toBe(false);
    expect(b!.getAttribute('tabindex')).toBe('0');
    expect(form.querySelector('fieldset')!.hasAttribute('data-readonly')).toBe(false);
    b!.click();
    expect(b!.checked).toBe(true);
  });

  it('follows readonly added later, and leaves editable fields alone', async () => {
    const form = render('<form kp-form><div kp-field><label>A</label><input name="a"></div><div kp-field><label>B</label><input name="b"></div></form>');
    const [a, b] = [...form.querySelectorAll('input')];
    a!.setAttribute('readonly', '');
    await settle();
    expect(a!.tabIndex).toBe(-1);
    expect(b!.hasAttribute('tabindex')).toBe(false);
    expect(press(b!, 'mousedown').defaultPrevented).toBe(false);
  });

  it('works in a field outside a form', () => {
    render('<div kp-field><label>Status</label><select name="s" readonly><option>One</option></select></div>');
    const select = document.querySelector('select')!;
    expect(select.tabIndex).toBe(-1);
    expect(press(select, 'mousedown').defaultPrevented).toBe(true);
  });

  it('makes the fields inside a read-only container read-only', () => {
    render('<form kp-form><fieldset kp-fieldset readonly><div kp-field><label>From</label><input name="from"></div><div kp-field><label>To</label><input name="to"></div></fieldset></form>');
    for (const input of document.querySelectorAll('input')) {
      expect(input.tabIndex).toBe(-1);
      expect(press(input, 'mousedown').defaultPrevented).toBe(true);
    }
  });
});
