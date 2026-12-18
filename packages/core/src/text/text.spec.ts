import { en } from '../locale/locale';
import { digitCharacters, isDigitSystem, toLatinDigits, toLocalDigits } from './digits';
import { matchesSearch, normalizeSearch } from './normalize-search';

describe('digits', () => {
  it('writes digits in the Arabic numbering system, from any digits', () => {
    expect(toLocalDigits('1۲3.5', 'arab')).toBe('١٢٣.٥');
    expect(toLocalDigits('١٢٣', 'arabext')).toBe('۱۲۳');
    expect(toLatinDigits('٠١٢')).toBe('012');
  });

  it('converts Persian and Arabic-Indic digits to Latin', () => {
    expect(toLatinDigits('۱۴۰۳ / ٢٠٢٥ / 42')).toBe('1403 / 2025 / 42');
  });

  it('writes any decimal numbering system Intl knows, and reads all of them back', () => {
    expect(toLocalDigits('2025', 'deva')).toBe('२०२५');
    expect(toLatinDigits('२०२५ ๒๕')).toBe('2025 25');
    expect(isDigitSystem('thai')).toBe(true);
    expect(isDigitSystem('roman')).toBe(false);
    expect(digitCharacters('nonsense')).toBeNull();
    expect(toLocalDigits('12', 'nonsense')).toBe('12');
  });

  it('converts to Persian digits', () => {
    expect(toLocalDigits('Code 1403', 'arabext')).toBe('Code ۱۴۰۳');
    expect(toLocalDigits('۱۲', 'latn')).toBe('12');
  });
});

describe('normalizeSearch', () => {
  const persianLike = { ...en, normalizeSearch: (text: string) => text.replace(/ي/g, 'ی') };

  it('uses the locale rules', () => {
    expect(normalizeSearch('علي', persianLike)).toBe(normalizeSearch('علی', persianLike));
    expect(normalizeSearch('علي', en)).not.toBe(normalizeSearch('علی', en));
  });

  it('normalizes digits, spacing and case', () => {
    expect(normalizeSearch('  Cash   Box ۱۲ ')).toBe('cash box 12');
  });

  it('matches when the normalized query is contained', () => {
    expect(matchesSearch('صندوق مرکزي ۱', 'مرکزی 1', persianLike)).toBe(true);
    expect(matchesSearch('صندوق', 'بانک')).toBe(false);
    expect(matchesSearch('anything', '  ')).toBe(true);
  });
});
