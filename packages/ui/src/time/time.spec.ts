import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue, setLocale, setPropertySilently } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpTime } from './time';

beforeAll(() => defineBehavior(KpTime));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(attributes = '') {
  document.body.innerHTML = `<form><input type="text" kp-time name="opens" ${attributes}></form>`;
  flushBehaviors();
  const input = document.querySelector('input')!;
  return { input, form: input.form!, behavior: getBehavior(input, KpTime)! };
}

// Like typing: not through the value setter, which counts as code.
function type(input: HTMLInputElement, text: string) {
  setPropertySilently(input, 'value', text);
  input.setSelectionRange(text.length, text.length);
  input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
}

function key(input: HTMLInputElement, name: string, caret: number) {
  input.setSelectionRange(caret, caret);
  input.dispatchEvent(new KeyboardEvent('keydown', { key: name, cancelable: true }));
}

describe('kp-time', () => {
  it('adds the colon after the hour and reads the typed time', () => {
    const { input, behavior } = render();
    type(input, '14');
    expect(input.value).toBe('14:');
    type(input, '14:30');
    expect(behavior.formValue).toBe('14:30');
    expect(behavior.seconds).toBe(14 * 3600 + 30 * 60);
  });

  it('takes a first digit above 2 as the hour when the time is typed key by key', () => {
    // Each key adds to what the field shows, as typing does.
    const keys = (input: HTMLInputElement, digits: string) => {
      for (const digit of digits) type(input, input.value + digit);
    };
    const { input, behavior } = render();
    keys(input, '9');
    keys(input, '3');
    expect(input.value).toBe('09:3');
    keys(input, '0');
    expect(input.value).toBe('09:30');
    expect(behavior.formValue).toBe('09:30');
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('09:30');

    const withSeconds = render('seconds');
    keys(withSeconds.input, '1745');
    expect(withSeconds.input.value).toBe('17:45:');
    withSeconds.input.value = '';
    keys(withSeconds.input, '1775');
    // 77 can't be a minute: 7 was it.
    expect(withSeconds.input.value).toBe('17:07:5');
  });

  it('writes a short time in full when the field is left', () => {
    const { input, behavior } = render();
    type(input, '930');
    expect(behavior.formValue).toBe('09:30');
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('09:30');
  });

  it('shows the locale digits and gives Latin ones to forms', () => {
    setLocale(fa);
    const { input, form, behavior } = render('value="08:05"');
    expect(input.value).toBe('۰۸:۰۵');
    type(input, '۱۷:۴۵');
    expect(behavior.formValue).toBe('17:45');
    expect(getFormValue(form)).toMatchObject({ opens: '17:45' });
    // Submitted in full even when the field wasn't left after typing a short form.
    // (jsdom fires no formdata event, so the test fires it as a submit would.)
    type(input, '۹۳۰');
    const data = new FormData(form);
    form.dispatchEvent(Object.assign(new Event('formdata'), { formData: data }));
    expect(data.get('opens')).toBe('09:30');
  });

  it('says a time is not valid, or outside min and max', () => {
    const { input } = render('min="08:00" max="18:00"');
    type(input, '25:00');
    expect(input.validationMessage).toBe('Enter a valid time');
    type(input, '07:30');
    expect(input.validationMessage).toContain('08:00');
    type(input, '18:30');
    expect(input.validationMessage).toContain('18:00');
    type(input, '12:00');
    expect(input.validity.valid).toBe(true);
  });

  it('steps the part under the caret with the arrows, by step, around midnight', () => {
    const { input, behavior } = render('value="23:50" step="900"');
    key(input, 'ArrowUp', 4); // minutes: +15
    expect(behavior.formValue).toBe('00:05');
    key(input, 'ArrowDown', 1); // hour: -1
    expect(behavior.formValue).toBe('23:05');
    expect(input.selectionStart).toBe(2);
  });

  it('handles seconds with the seconds attribute', () => {
    const { input, behavior } = render('seconds');
    type(input, '14');
    type(input, '14:30');
    expect(input.value).toBe('14:30:');
    type(input, '14:30:05');
    expect(behavior.formValue).toBe('14:30:05');
    input.removeAttribute('seconds');
    flushBehaviors();
    expect(behavior.formValue).toBe('14:30');
  });

  it('takes text, seconds or a Date from code, and goes back to the value attribute on reset', async () => {
    const { input, form, behavior } = render('value="10:00"');
    behavior.setValue(new Date(2024, 0, 1, 6, 15));
    expect(input.value).toBe('06:15');
    behavior.setValue(3600);
    expect(input.value).toBe('01:00');
    input.value = '20:20';
    expect(behavior.formValue).toBe('20:20');
    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(behavior.formValue).toBe('10:00');
  });
});
