import { en, formatText } from '../locale/locale';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { getFormValue } from '../forms/form-value';
import { defineLookup, getLookup, registerLookup } from './lookup';

describe('lookup registry', () => {
  it('registers and returns a lookup, and a later registration replaces it', () => {
    const definition = defineLookup({ load: () => [{ id: 1 }], value: item => item.id, display: item => String(item.id) });
    registerLookup('registry-test', definition);
    expect(getLookup('registry-test')).toBe(definition);

    const other = defineLookup({ load: () => [], value: () => 0, display: () => '' });
    registerLookup('registry-test', other);
    expect(getLookup('registry-test')).toBe(other);
  });
});

describe('formatText', () => {
  it('fills placeholders and writes numbers with the locale digits', () => {
    expect(formatText(en.text.tooShort, { min: 3 }, en)).toBe('Enter at least 3 characters');
    expect(formatText(fa.text.tooShort, { min: 3 }, fa)).toBe('حداقل ۳ نویسه وارد کنید');
    expect(formatText('{missing} stays', {})).toBe('{missing} stays');
  });
});

describe('getFormValue', () => {
  it('reads native controls with their types', () => {
    const form = document.createElement('form');
    form.innerHTML = `
      <input name="name" value="Ali">
      <input type="number" name="age" value="30">
      <input type="number" name="empty">
      <input type="checkbox" name="tags" value="a" checked><input type="checkbox" name="tags" value="b">
      <input type="radio" name="kind" value="x">
      <select name="many" multiple><option selected>1</option><option selected>2</option></select>
      <textarea name="note">hi</textarea>
      <input type="submit" name="go" value="Go">`;
    expect(getFormValue(form)).toEqual({ name: 'Ali', age: 30, empty: null, tags: ['a'], kind: null, many: ['1', '2'], note: 'hi' });
  });
});
