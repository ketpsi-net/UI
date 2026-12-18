import { defineBehavior, en, flushBehaviors, getBehavior, getControlValue, registerMask, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { KpField } from '../field/field';
import { KpMask } from './mask';

beforeAll(() => {
  defineBehavior(KpMask);
  defineBehavior(KpField);
});
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  setLocale(en);
});

function render(attributes: string) {
  document.body.innerHTML = `<form><div kp-field><label>Code</label><input type="text" name="code" ${attributes}></div></form>`;
  flushBehaviors();
  const input = document.querySelector('input')!;
  return { input, form: document.querySelector('form')!, mask: getBehavior(input, KpMask)! };
}

function type(input: HTMLInputElement, text: string) {
  input.focus();
  for (const char of text) {
    // Like a keystroke: not through the value setter, which counts as code.
    input.setRangeText(char, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

describe('kp-mask', () => {
  it('fits typed text to a pattern written in place and gives the typed characters as the value', () => {
    const { input, form, mask } = render('kp-mask="aaa-9999" transform="upper"');
    type(input, 'ab1c12345');
    expect(input.value).toBe('ABC-1234');
    expect(input.selectionStart).toBe(8);
    expect(mask.formValue).toBe('ABC1234');
    expect(getControlValue(input)).toBe('ABC1234');
    const data = new FormData();
    data.set('code', input.value);
    form.dispatchEvent(Object.assign(new Event('formdata'), { formData: data }));
    expect(data.get('code')).toBe('ABC1234');
    expect(input.hasAttribute('inputmode')).toBe(false);
  });

  it('reports an unfinished value, and is valid when empty or complete', () => {
    const { input } = render('kp-mask="9999 9999"');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.validationMessage).toBe('');
    type(input, '123');
    expect(input.validationMessage).toBe('Enter the whole value');
    type(input, '45678');
    expect(input.value).toBe('1234 5678');
    expect(input.validationMessage).toBe('');
  });

  it('uses a registered mask, its validate result and keepLiterals, and picks it up when registered later', () => {
    const { input, mask } = render('kp-mask="even-code"');
    registerMask('even-code', {
      pattern: '99-99',
      keepLiterals: true,
      validate: value => (Number(value.replace('-', '')) % 2 === 0 ? true : 'Must be even'),
    });
    input.value = '1235';
    expect(input.value).toBe('12-35');
    expect(input.validationMessage).toBe('Must be even');
    expect(mask.formValue).toBe('12-35');
    mask.setValue('1234');
    expect(input.validationMessage).toBe('');
    registerMask('even-code', { pattern: '99-99', validate: () => false });
    expect(input.validationMessage).toBe('This value is not valid');
    expect(mask.formValue).toBe('1234');
  });

  it('shows Persian digits in a Persian page but keeps Latin digits in the value, and kp-field leaves it alone', () => {
    setLocale(fa);
    document.documentElement.lang = 'fa';
    const { input, mask } = render('kp-mask="9999-99"');
    type(input, '123456');
    expect(input.value).toBe('۱۲۳۴-۵۶');
    expect(mask.formValue).toBe('123456');
    expect(input.hasAttribute('data-kp-local-digits')).toBe(false);
    document.documentElement.removeAttribute('lang');
  });
});
