import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpField } from '../field/field';
import { KpNumber } from '../number/number';
import { KpForm } from './form';

beforeAll(() => {
  defineBehavior(KpForm);
  defineBehavior(KpField);
  defineBehavior(KpNumber);
});
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const form = document.querySelector('form')!;
  return { form, kpForm: getBehavior(form, KpForm)! };
}

const pressEnter = (target: Element, shiftKey = false) => {
  const event = new KeyboardEvent('keydown', { key: 'Enter', shiftKey, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};

describe('kp-form', () => {
  it('moves focus with Enter and Shift+Enter, skipping disabled and read-only fields', () => {
    const { form } = render(`
      <form kp-form>
        <input name="a">
        <input name="b" disabled>
        <input name="c" readonly>
        <select name="d"><option>x</option></select>
        <textarea name="e"></textarea>
      </form>`);
    const [a, , , d, e] = [...form.elements] as HTMLElement[];

    a!.focus();
    expect(pressEnter(a!).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(d);

    pressEnter(d!);
    expect(document.activeElement).toBe(e);

    expect(pressEnter(e!).defaultPrevented).toBe(false); // a textarea keeps its Enter
    pressEnter(d!, true);
    expect(document.activeElement).toBe(a);
  });

  it('submits on Enter in the last field unless enter-submit="false"', () => {
    const { form } = render('<form kp-form><input name="a"><input name="b"></form>');
    const submit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener('submit', submit);

    pressEnter(form.elements[1]!);
    expect(submit).toHaveBeenCalledOnce();

    form.setAttribute('enter-submit', 'false');
    pressEnter(form.elements[1]!);
    expect(submit).toHaveBeenCalledOnce();
  });

  it('blocks an invalid submit, shows the messages and focuses the first invalid field', () => {
    const { form } = render(`
      <form kp-form>
        <div kp-field><label>A</label><input name="a"></div>
        <div kp-field><label>B</label><input name="b" required></div>
      </form>`);
    const submit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener('submit', submit);

    form.requestSubmit();

    expect(submit).not.toHaveBeenCalled();
    expect(form.noValidate).toBe(true);
    expect(document.activeElement).toBe(form.elements.namedItem('b'));
    expect(document.querySelectorAll('[kp-field][data-invalid]')).toHaveLength(1);
  });

  it('reads typed values', () => {
    const { kpForm } = render(`
      <form kp-form>
        <input name="title" value="Cash">
        <input type="text" kp-number name="amount" group-separator="," value="1250000">
        <input type="checkbox" name="active" checked>
        <input type="radio" name="kind" value="cash"><input type="radio" name="kind" value="bank" checked>
        <input name="skipped" disabled value="x">
      </form>`);
    expect(kpForm.formValue).toEqual({ title: 'Cash', amount: 1250000, active: true, kind: 'bank' });
  });
});
