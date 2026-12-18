import { KetPsiUI } from '../plugins/ketpsi-ui';
import { applyLocaleToDocument, defineLocale, digitsFor, en, findLocale, getLocale, getLocales, onLocaleChange, setLocale } from './locale';
import { fa } from '@ketpsi-net/ui-locale-fa';

afterEach(() => setLocale(en));

describe('locale', () => {
  it("finds an element's digits on it or the nearest ancestor with digits, else the locale's", () => {
    document.body.innerHTML = '<form digits="latn"><input id="a"><input id="b" digits="arab"></form><input id="c"><input id="d" digits="locale">';
    const byId = (id: string) => document.getElementById(id);
    setLocale(fa);
    expect(digitsFor(byId('a'))).toBe('latn');
    expect(digitsFor(byId('b'))).toBe('arab');
    expect(digitsFor(byId('c'))).toBe('arabext');
    expect(digitsFor(byId('d'))).toBe('arabext');
    expect(digitsFor(null)).toBe('arabext');
    setLocale(en);
    expect(digitsFor(byId('c'))).toBe('latn');
    document.body.replaceChildren();
  });

  it('defaults to English', () => {
    expect(getLocale()).toBe(en);
  });

  it('notifies listeners until their signal aborts', () => {
    const seen: string[] = [];
    const controller = new AbortController();
    onLocaleChange(locale => seen.push(locale.code), controller.signal);

    setLocale(fa);
    setLocale(fa); // same locale: no event
    controller.abort();
    setLocale(en);

    expect(seen).toEqual(['fa-IR']);
  });

  it('applies lang and dir to the document', () => {
    applyLocaleToDocument(fa);
    expect(document.documentElement.lang).toBe('fa-IR');
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('defines a locale from a code and a few texts, filling the rest from Intl and English', () => {
    const de = defineLocale({ code: 'de-DE', text: { cancel: 'Abbrechen' } });
    expect(de.dir).toBe('ltr');
    expect(de.digits).toBe('latn');
    expect(de.calendar).toBe('gregory');
    expect(de.firstDayOfWeek).toBe(1);
    expect(de.weekdayNames.long[0]).toBe('Sonntag');
    expect(de.text.cancel).toBe('Abbrechen');
    expect(de.text.ok).toBe(en.text.ok);
    expect(defineLocale({ code: 'he-IL' }).dir).toBe('rtl');
  });

  it('registers locales as plugins and sets one by code or language', () => {
    const de = defineLocale({ code: 'de-DE' });
    KetPsiUI.use(de);
    expect(getLocales()).toContain(de);
    expect(findLocale('de')).toBe(de);
    KetPsiUI.locale = 'de-DE';
    expect(getLocale()).toBe(de);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setLocale('xx');
    expect(getLocale()).toBe(de);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
