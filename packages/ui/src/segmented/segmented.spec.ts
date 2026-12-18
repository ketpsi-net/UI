import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpField } from '../field/field';
import { KpSegmented } from './segmented';

beforeAll(() => {
  defineBehavior(KpSegmented);
  defineBehavior(KpField);
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = `<form>${html}</form>`;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-segmented]')!;
  return { host, form: document.querySelector('form')!, segmented: getBehavior(host, KpSegmented)!, inputs: [...host.querySelectorAll('input')] };
}

const click = (input: HTMLInputElement) => input.click();

describe('kp-segmented', () => {
  it('gives one choice with radios, and sets it from code', () => {
    const { segmented, inputs, form } = render(`
      <fieldset kp-segmented><legend>View</legend>
        <label><input type="radio" name="view" value="sheet" checked> Sheet</label>
        <label><input type="radio" name="view" value="calendar"> Calendar</label>
      </fieldset>`);
    expect(segmented.mode).toBe('single');
    expect(segmented.value).toBe('sheet');
    click(inputs[1]!);
    expect(segmented.value).toBe('calendar');
    expect(getFormValue(form)).toEqual({ view: 'calendar' });
    segmented.value = 'sheet';
    expect(inputs[0]!.checked).toBe(true);
    segmented.value = null;
    expect(segmented.value).toBeNull();
  });

  it('gives several choices with checkboxes, in order, and takes numbers as text', () => {
    const { segmented, inputs, form } = render(`
      <fieldset kp-segmented>
        <label><input type="checkbox" name="status" value="1"> Open</label>
        <label><input type="checkbox" name="status" value="2"> Done</label>
        <label><input type="checkbox" name="status" value="3"> Failed</label>
      </fieldset>`);
    expect(segmented.mode).toBe('multiple');
    click(inputs[2]!);
    click(inputs[0]!);
    expect(segmented.value).toEqual(['1', '3']);
    expect(getFormValue(form)).toEqual({ status: ['1', '3'] });
    segmented.value = [2];
    expect(inputs.map(input => input.checked)).toEqual([false, true, false]);
    segmented.value = '3';
    expect(segmented.value).toEqual(['3']);
  });

  it('is an on/off toggle with one checkbox, and gets a group role on a div', () => {
    const { host, segmented, inputs, form } = render(`<div kp-segmented><label><input type="checkbox" name="percent"> %</label></div>`);
    expect(host.getAttribute('role')).toBe('group');
    expect(segmented.mode).toBe('toggle');
    expect(segmented.value).toBe(false);
    click(inputs[0]!);
    expect(segmented.value).toBe(true);
    expect(getFormValue(form)).toEqual({ percent: true });
    segmented.value = false;
    expect(inputs[0]!.checked).toBe(false);
  });

  it('asks for a choice with required, in the locale, until one is checked from a click or from code', async () => {
    setLocale(fa);
    const { host, segmented, inputs } = render(`
      <fieldset kp-segmented required>
        <label><input type="checkbox" name="kind" value="a"> A</label>
        <label><input type="checkbox" name="kind" value="b"> B</label>
      </fieldset>`);
    expect(inputs[0]!.validationMessage).toBe(fa.text.required);
    expect(inputs[1]!.validity.valid).toBe(true);
    click(inputs[1]!);
    expect(inputs[0]!.validity.valid).toBe(true);
    inputs[1]!.checked = false;
    await Promise.resolve();
    expect(inputs[0]!.validity.valid).toBe(false);
    segmented.value = ['a'];
    expect(inputs[0]!.validity.valid).toBe(true);
    host.removeAttribute('required');
    inputs[0]!.checked = false;
    await Promise.resolve();
    expect(inputs[0]!.validity.valid).toBe(true);
  });

  it('picks up inputs added later and clears its message when removed', async () => {
    const { host, inputs } = render(`<fieldset kp-segmented required></fieldset>`);
    expect(inputs).toHaveLength(0);
    host.innerHTML = `<label><input type="radio" name="x" value="1"> 1</label><label><input type="radio" name="x" value="2"> 2</label>`;
    await new Promise(resolve => setTimeout(resolve));
    const first = host.querySelector('input')!;
    expect(first.validity.valid).toBe(false);
    host.removeAttribute('kp-segmented');
    flushBehaviors();
    expect(first.validity.valid).toBe(true);
  });

  it('is valid again before a kp-field on the same fieldset reads it', () => {
    const { host, inputs } = render(`
      <fieldset kp-field kp-segmented required><legend>Kind</legend>
        <label><input type="radio" name="k" value="a"> A</label>
        <label><input type="radio" name="k" value="b"> B</label>
      </fieldset>`);
    inputs[0]!.dispatchEvent(new Event('invalid'));
    expect(host.hasAttribute('data-invalid') || host.querySelector('[kp-error]')?.textContent).toBeTruthy();
    click(inputs[1]!);
    expect(host.querySelector('[kp-error]')?.textContent ?? '').toBe('');
    expect(host.hasAttribute('data-invalid')).toBe(false);
  });
});
