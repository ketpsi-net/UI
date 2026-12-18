import { defineBehavior, en, flushBehaviors, getBehavior, getControlValue, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { KpField } from '../field/field';
import { KpOtp } from './otp';

beforeAll(() => {
  defineBehavior(KpOtp);
  defineBehavior(KpField);
});
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  setLocale(en);
});

function render(attributes = 'length="6"') {
  document.body.innerHTML = `<form><div kp-field><label>Code</label><input type="text" name="code" kp-otp ${attributes}></div></form>`;
  flushBehaviors();
  const input = document.querySelector('input')!;
  return { input, form: document.querySelector('form')!, otp: getBehavior(input, KpOtp)! };
}

function type(input: HTMLInputElement, text: string) {
  input.focus();
  for (const char of text) {
    input.dispatchEvent(new InputEvent('beforeinput', { data: char, inputType: 'insertText', bubbles: true, cancelable: true }));
    input.setRangeText(char, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function paste(input: HTMLInputElement, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
  input.dispatchEvent(event);
}

const boxTexts = () => [...document.querySelectorAll('[kp-otp-boxes] > *')].map(box => box.textContent);

describe('kp-otp', () => {
  it('keeps one real input, sets autofill attributes and draws one box per character', () => {
    const { input } = render();
    expect(document.querySelectorAll('input')).toHaveLength(1);
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.hasAttribute('data-kp-bare')).toBe(true);
    expect(input.nextElementSibling?.hasAttribute('kp-otp-boxes')).toBe(true);
    expect(boxTexts()).toEqual(['', '', '', '', '', '']);
  });

  it('fills the boxes as you type, drops what does not fit and fires kp-otp-complete once full', () => {
    const { input, form } = render();
    let completed = '';
    input.addEventListener('kp-otp-complete', event => (completed = (event as CustomEvent<{ value: string }>).detail.value));
    type(input, '12a34');
    expect(input.value).toBe('1234');
    expect(boxTexts()).toEqual(['1', '2', '3', '4', '', '']);
    expect(document.querySelectorAll('[data-active]')).toHaveLength(1);
    expect(completed).toBe('');
    type(input, '5678');
    expect(input.value).toBe('123456');
    expect(completed).toBe('123456');
    expect(new FormData(form).get('code')).toBe('123456');
  });

  it('replaces the character under the caret when typing in the middle', () => {
    const { input } = render();
    type(input, '123456');
    input.setSelectionRange(2, 2);
    type(input, '9');
    expect(input.value).toBe('129456');
    expect(input.selectionStart).toBe(3);
  });

  it('fills every box from a pasted code with spaces or dashes, or from autofill', () => {
    const { input } = render();
    input.focus();
    paste(input, ' 123-456 ');
    expect(input.value).toBe('123456');
    expect(boxTexts().join('')).toBe('123456');
    input.value = '';
    input.value = '987 654 321';
    expect(input.value).toBe('987654');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(input.value).toBe('987654');
  });

  it('reports an unfinished code, valid when empty or complete', () => {
    const { input } = render();
    expect(input.validationMessage).toBe('');
    type(input, '123');
    expect(input.validationMessage).toBe('Enter the whole value');
    type(input, '456');
    expect(input.validationMessage).toBe('');
  });

  it('supports alphanumeric codes in upper case and any length', () => {
    const { input } = render('length="4" kind="alphanumeric" transform="upper"');
    expect(input.getAttribute('inputmode')).toBe('text');
    type(input, 'a-b1c2d3');
    expect(input.value).toBe('AB1C');
    expect(boxTexts()).toEqual(['A', 'B', '1', 'C']);
  });

  it('shows Persian digits in the boxes but keeps Latin digits in the value; converts typed Persian digits', () => {
    setLocale(fa);
    document.documentElement.lang = 'fa';
    const { input, otp } = render();
    type(input, '۱۲3');
    expect(input.value).toBe('123');
    expect(boxTexts().slice(0, 3)).toEqual(['۱', '۲', '۳']);
    expect(getControlValue(input)).toBe('123');
    expect(otp.value).toBe('123');
    expect(input.hasAttribute('data-kp-local-digits')).toBe(false);
    document.documentElement.removeAttribute('lang');
  });

  it('resets with the form, follows disabled and cleans up on disconnect', async () => {
    const { input, form } = render();
    type(input, '123456');
    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(input.value).toBe('');
    expect(boxTexts().join('')).toBe('');
    input.disabled = true;
    input.setAttribute('readonly', '');
    await new Promise(resolve => setTimeout(resolve));
    expect(document.querySelector('[kp-otp-boxes]')?.hasAttribute('data-disabled')).toBe(true);
    input.remove();
    flushBehaviors();
    expect(document.querySelector('[kp-otp-boxes]')).toBeNull();
  });
});
