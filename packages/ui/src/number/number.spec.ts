import { defineBehavior, en, flushBehaviors, getBehavior, type KpLocale, setLocale, setPropertySilently } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpField } from '../field/field';
import { KpNumber } from './number';

beforeAll(() => {
  defineBehavior(KpNumber);
  defineBehavior(KpField);
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(attributes = '') {
  document.body.innerHTML = `<input type="text" kp-number ${attributes}>`;
  flushBehaviors();
  const input = document.querySelector('input')!;
  return { input, number: getBehavior(input, KpNumber)! };
}

function type(input: HTMLInputElement, text: string) {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('kp-number', () => {
  it('keeps whole numbers only by default and converts Persian digits', () => {
    const { input, number } = render();
    type(input, '۱۲a3.4');
    expect(input.value).toBe('1234');
    expect(number.formValue).toBe(1234);
    expect(input.inputMode).toBe('numeric');
  });

  it('accepts decimals up to the precision, with the locale\'s / or ٫ typed as the decimal mark in fa', () => {
    setLocale(fa);
    onTestFinished(() => setLocale(en));
    const { input, number } = render('precision="2" digits="latn"');
    type(input, '12/345');
    expect(input.value).toBe('12.34');
    type(input, '٫5');
    expect(input.value).toBe('0.5');
    expect(number.number).toBe(0.5);
    expect(input.inputMode).toBe('decimal');
  });

  it('takes only a dot as the decimal mark in en', () => {
    const { input } = render('precision="2"');
    type(input, '12/345');
    expect(input.value).toBe('12345');
    type(input, '1.5');
    expect(input.value).toBe('1.5');
  });

  it('groups thousands with the configured separator and group size', () => {
    const { input, number } = render('group-separator="," precision="2"');
    type(input, '1234567.891');
    expect(input.value).toBe('1,234,567.89');
    expect(number.formValue).toBe(1234567.89);

    input.setAttribute('group-size', '4');
    flushBehaviors();
    expect(input.value).toBe('123,4567.89');
  });

  it('supports a dot group separator with a comma decimal separator', () => {
    const { input, number } = render('group-separator="." decimal-separator="," precision="2"');
    type(input, '1234567,5');
    expect(input.value).toBe('1.234.567,5');
    expect(number.number).toBe(1234567.5);
  });

  it('uses the options property over the attributes and rewrites the value', () => {
    const { input, number } = render('group-separator=","');
    number.setNumber(1234567);
    expect(input.value).toBe('1,234,567');

    number.options = { grouping: { separator: ' ', size: 3 }, decimal: { precision: 1, separator: '/' } };
    expect(input.value).toBe('1 234 567');
    type(input, '1234/56');
    expect(input.value).toBe('1 234/5');

    number.options = { grouping: false }; // precision back to 0: the number is rounded
    expect(input.value).toBe('1235');
  });

  it('allows a leading minus only with the negative attribute', () => {
    expect((() => { const { input } = render(); type(input, '-12'); return input.value; })()).toBe('12');
    const { input, number } = render('negative');
    type(input, '-12');
    expect(number.number).toBe(-12);
  });

  it('formats a value assigned by code, including a number', () => {
    const { input } = render('group-separator=","');
    (input as unknown as { value: unknown }).value = 1250000;
    expect(input.value).toBe('1,250,000');
    input.value = '98765';
    expect(input.value).toBe('98,765');
  });

  it('reports min and max with localized messages', () => {
    const { input } = render('min="10" max="100"');
    type(input, '5');
    expect(input.validationMessage).toBe('The value must be at least 10');
    setLocale(fa);
    expect(input.validationMessage).toBe('مقدار باید حداقل ۱۰ باشد');
    type(input, '50');
    expect(input.validity.valid).toBe(true);
  });

  it('drops a trailing decimal separator on blur', () => {
    const { input } = render('precision="2"');
    type(input, '12.');
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('12');
  });

  describe('digits', () => {
    const ar: KpLocale = { ...en, code: 'ar', dir: 'rtl', digits: 'arab' };

    it('keeps Latin digits with digits="latn" on the input or an ancestor, whatever the locale', () => {
      setLocale(fa);
      const { input } = render('group-separator="," digits="latn"');
      type(input, '۱۲۳۴');
      expect(input.value).toBe('1,234');
      document.body.innerHTML = '<form digits="latn"><input type="text" kp-number></form>';
      flushBehaviors();
      const inForm = document.querySelector('input')!;
      type(inForm, '۵۶');
      expect(inForm.value).toBe('56');
    });

    it('follows the locale by default, and rewrites the value when the locale changes', () => {
      setLocale(fa);
      const { input, number } = render('group-separator="," precision="2"');
      type(input, '1234.5');
      expect(input.value).toBe('۱,۲۳۴.۵');
      expect(number.formValue).toBe(1234.5);
      setLocale(ar);
      expect(input.value).toBe('١,٢٣٤.٥');
      setLocale(en);
      expect(input.value).toBe('1,234.5');
      setLocale(fa);
      number.setNumber(42);
      expect(input.value).toBe('۴۲');
    });

    it('fixes the digits with latn, arabext or arab, and accepts any digits typed', () => {
      const { input, number } = render('digits="arab"');
      type(input, '1۲٣');
      expect(input.value).toBe('١٢٣');
      expect(number.number).toBe(123);
      input.setAttribute('digits', 'arabext');
      flushBehaviors();
      expect(input.value).toBe('۱۲۳');
      number.options = { digits: 'latn' };
      expect(input.value).toBe('123');
    });

    it('keeps the caret after the same digit when grouping adds a separator', () => {
      const { input } = render('digits="arabext" group-separator=","');
      input.focus();
      setPropertySilently(input, 'value', '۱۲۳۴'); // as typing does: no setter call
      input.setSelectionRange(4, 4);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(input.value).toBe('۱,۲۳۴');
      expect(input.selectionStart).toBe(5);
    });
  });

  it('updates the surrounding kp-field when the number is set from code, without marking it touched', () => {
    document.body.innerHTML = '<div kp-field><label>Amount</label><input type="text" kp-number max="100"></div>';
    flushBehaviors();
    const host = document.querySelector<HTMLElement>('[kp-field]')!;
    const input = host.querySelector('input')!;
    const number = getBehavior(input, KpNumber)!;
    number.setNumber(50);
    expect(host.hasAttribute('data-filled')).toBe(true);
    number.setNumber(500);
    expect(input.validity.valid).toBe(false);
    expect(host.hasAttribute('data-invalid')).toBe(false); // not touched yet: the error waits
    getBehavior(host, KpField)!.validate();
    expect(host.hasAttribute('data-invalid')).toBe(true);
    number.setNumber(null);
    expect(host.hasAttribute('data-filled')).toBe(false);
    expect(host.hasAttribute('data-invalid')).toBe(false);
  });
});
