import { describe, expect, it } from 'vitest';
import { applyMask, parseMaskPattern, typedCount } from './mask';

const fit = (text: string, pattern: string, transform?: 'upper' | 'lower', before?: number) => applyMask(text, parseMaskPattern(pattern), transform, before);

describe('masks', () => {
  it('parses digits, letters, both, literals and escapes', () => {
    expect(parseMaskPattern('9a*-\\9')).toEqual([
      { accepts: 'digit' },
      { accepts: 'letter' },
      { accepts: 'alphanumeric' },
      { literal: '-' },
      { literal: '9' },
    ]);
  });

  it('adds literals between typed characters, drops what does not fit and cuts the rest', () => {
    expect(fit('12345678', '9999 9999')).toMatchObject({ text: '1234 5678', raw: '12345678', complete: true });
    expect(fit('12x3', '9999 9999')).toMatchObject({ text: '123', raw: '123', complete: false });
    expect(fit('1234', '9999 9999').text).toBe('1234');
    expect(fit('1234 5678 9', '9999 9999').text).toBe('1234 5678');
  });

  it('takes typed literals and Persian digits, and changes case', () => {
    expect(fit('1234 56', '9999 9999').text).toBe('1234 56');
    expect(fit('۱۲۳۴۵', '9999-9').raw).toBe('12345');
    expect(fit('ab1', 'aa-9', 'upper')).toMatchObject({ text: 'AB-1', raw: 'AB1' });
    expect(fit('ID12', 'ID-99')).toMatchObject({ text: 'ID-12', raw: '12' });
    expect(fit('12', 'ID-99').text).toBe('ID-12');
  });

  it('puts the caret after the same number of typed characters', () => {
    const slots = parseMaskPattern('9999 9999');
    expect(typedCount('1234 5', 6, slots)).toBe(5);
    expect(fit('12345', '9999 9999', undefined, 5).caret).toBe(6);
    expect(fit('12345', '9999 9999', undefined, 4).caret).toBe(4);
    expect(fit('12345', '9999 9999', undefined, 0).caret).toBe(0);
  });
});
