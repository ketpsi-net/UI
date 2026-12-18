import { dayFromIso, defineBehavior, en, flushBehaviors, getBehavior, type KpLocale, setLocale, setPropertySilently } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpDate } from './date';

beforeAll(() => defineBehavior(KpDate));
beforeEach(() => setLocale(fa));
afterEach(() => {
  vi.useRealTimers();
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(attributes = '', wrapper = 'digits="latn"') {
  // The input itself is LTR (as kp-date's CSS makes it); the popup must follow the form around it. Most tests read
  // and write Latin text, so the wrapper keeps Latin digits unless a test passes another one.
  document.body.innerHTML = `<div dir="rtl" ${wrapper}><input type="text" kp-date style="direction: ltr" ${attributes}></div>`;
  flushBehaviors();
  const input = document.querySelector('input')!;
  return {
    input,
    date: getBehavior(input, KpDate)!,
    trigger: document.querySelector<HTMLButtonElement>('[kp-date-trigger]')!,
    popup: document.querySelector<HTMLElement>('[kp-date-popup]')!,
  };
}

/** What typing does: the text changes without the value setter (which code uses), then `input`. */
function type(input: HTMLInputElement, text: string) {
  setPropertySilently(input, 'value', text);
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
}

const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));

describe('kp-date', () => {
  it('shows the default value in its calendar again after the form is reset, and forgets the typed day', async () => {
    document.body.innerHTML = `<form><input type="text" kp-date calendar="islamic" value="2025-03-02"><input type="text" kp-date name="b"></form>`;
    flushBehaviors();
    const [hijri, empty] = [...document.querySelectorAll('input')];
    const hijriDate = getBehavior(hijri!, KpDate)!;
    const emptyDate = getBehavior(empty!, KpDate)!;
    const shown = hijri!.value;
    expect(shown).not.toBe('2025-03-02');
    type(hijri!, '1446/01/01');
    type(empty!, '۱۴۰۳/۵/۱۲');
    expect(emptyDate.value).toBe('2024-08-02');

    hijri!.form!.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(hijri!.value).toBe(shown);
    expect(hijriDate.value).toBe('2025-03-02');
    expect(empty!.value).toBe('');
    expect(emptyDate.value).toBeNull();
  });

  it('reads a typed Jalali date into an ISO value and writes it in full on blur', () => {
    const { input, date } = render();
    type(input, '۱۴۰۳/۵/۱۲');
    expect(date.formValue).toBe('2024-08-02');
    expect(date.date).toEqual(new Date(2024, 7, 2));
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('1403/05/12');
  });

  it('adds slashes while typing', () => {
    const { input } = render();
    type(input, '1403');
    expect(input.value).toBe('1403/');
    type(input, '1403/05');
    expect(input.value).toBe('1403/05/');
  });

  it('shows an ISO value set by code in the calendar of the locale, and follows locale changes', () => {
    const { input, date } = render();
    input.value = '2024-08-02';
    expect(input.value).toBe('1403/05/12');
    expect(date.value).toBe('2024-08-02');

    setLocale(en);
    expect(input.value).toBe('2024/08/02');
    date.setValue(new Date(2025, 2, 21));
    expect(input.value).toBe('2025/03/21');
    date.setValue(null);
    expect(input.value).toBe('');
    expect(date.formValue).toBeNull();
  });

  it('uses the calendar attribute over the locale', () => {
    const { input } = render('calendar="gregory" value="2024-08-02"');
    expect(input.value).toBe('2024/08/02');
  });

  it('reports invalid and out-of-range dates with localized messages', () => {
    const { input } = render('min="2024-03-20" max="2025-03-20"');
    type(input, '1403/13/01');
    expect(input.validationMessage).toBe(fa.text.invalidDate);
    type(input, '1402/12/29');
    expect(input.validationMessage).toBe('مقدار باید حداقل ۱۴۰۳/۰۱/۰۱ باشد');
    type(input, '1403/06/01');
    expect(input.validity.valid).toBe(true);
  });

  describe('calendar popup', () => {
    it('opens on the selected month, labels everything and marks the selected day', () => {
      const { input, trigger, popup } = render('value="2024-08-02"', ''); // the locale's digits, as by default
      expect(trigger.getAttribute('aria-label')).toBe(fa.text.chooseDate);
      trigger.click();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(popup.hidden).toBe(false);
      expect(popup.querySelector('[kp-date-title]')!.textContent).toBe('مرداد ۱۴۰۳');
      expect(popup.querySelectorAll('[data-day]')).toHaveLength(31);
      expect(popup.querySelectorAll('thead th')).toHaveLength(7);
      expect(popup.querySelector('thead th')!.getAttribute('abbr')).toBe('شنبه'); // weeks start on Saturday

      const selected = popup.querySelector('[aria-selected="true"] button')!;
      expect(selected.textContent).toBe('۱۲');
      expect(document.activeElement).toBe(selected);
      expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('moves with the keyboard across months and picks with a click', () => {
      const { input, date, trigger, popup } = render('value="2024-08-21"', ''); // 1403/05/31, in the locale's digits
      const onChange = vi.fn();
      input.addEventListener('change', onChange);
      trigger.click();

      key(document.activeElement!, 'ArrowDown'); // +7 days: 1403/06/07
      expect(popup.querySelector('[kp-date-title]')!.textContent).toBe('شهریور ۱۴۰۳');
      expect(document.activeElement!.textContent).toBe('۷');
      key(document.activeElement!, 'ArrowLeft'); // RTL: next day
      expect(document.activeElement!.textContent).toBe('۸');
      key(document.activeElement!, 'PageUp'); // previous month, same day
      expect(popup.querySelector('[kp-date-title]')!.textContent).toBe('مرداد ۱۴۰۳');

      (document.activeElement as HTMLButtonElement).click();
      expect(date.value).toBe('2024-07-29'); // 1403/05/08
      expect(input.value).toBe('۱۴۰۳/۰۵/۰۸');
      expect(onChange).toHaveBeenCalledOnce();
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(input);
    });

    it('cannot pick days outside min and max, and closes on Escape', () => {
      const min = dayFromIso('2024-08-10')!;
      const { input, date, trigger, popup } = render('value="2024-08-12" min="2024-08-10"');
      trigger.click();
      const early = popup.querySelector<HTMLButtonElement>(`[data-day="${min - 1}"]`)!;
      expect(early.getAttribute('aria-disabled')).toBe('true');
      early.click();
      expect(date.value).toBe('2024-08-12');

      key(document.activeElement!, 'Escape');
      expect(popup.hidden).toBe(true);
      expect(document.activeElement).toBe(input);
    });

    it('opens with Alt+ArrowDown and removes its parts when detached', () => {
      const { input, popup } = render();
      key(input, 'ArrowDown', { altKey: true });
      expect(popup.hidden).toBe(false);
      input.removeAttribute('kp-date');
      flushBehaviors();
      expect(document.querySelector('[kp-date-trigger]')).toBeNull();
      expect(document.querySelector('[kp-date-popup]')).toBeNull();
    });
  });

  describe('digits', () => {
    it('keeps Latin digits for one input with digits="latn" (a Gregorian date in a Persian page)', () => {
      const { input, trigger, popup } = render('calendar="gregory" digits="latn" value="2024-08-02"', '');
      expect(input.value).toBe('2024/08/02');
      trigger.click();
      expect(popup.querySelector('[data-day]')!.textContent).toMatch(/^[0-9]+$/);
    });

    it('follows the locale by default, in the input, the popup and the time fields', () => {
      const { input, date, trigger, popup } = render('time value="2024-08-02T09:05"', '');
      expect(input.value).toBe('۱۴۰۳/۰۵/۱۲ ۰۹:۰۵');
      trigger.click();
      expect(popup.querySelector<HTMLInputElement>('[kp-date-time-part="hour"]')!.value).toBe('۰۹');
      expect(popup.querySelector('[data-day]')!.textContent).toMatch(/^[۰-۹]+$/);

      setLocale(en);
      expect(input.value).toBe('2024/08/02 09:05');
      expect(popup.querySelector<HTMLInputElement>('[kp-date-time-part="minute"]')!.value).toBe('05');
      expect(popup.querySelector('[data-day]')!.textContent).toMatch(/^[0-9]+$/);
      expect(date.value).toBe('2024-08-02T09:05');
    });

    it('writes typed digits, slashes and colons in the chosen digits, and reads any digits', () => {
      const { input, date } = render('digits="arab" time', '');
      type(input, '1403');
      expect(input.value).toBe('١٤٠٣/');
      type(input, '١٤٠٣/٠٥/12');
      expect(input.value).toBe('١٤٠٣/٠٥/١٢ ');
      type(input, '۱۴۰۳/۰۵/۱۲ 14:30');
      expect(input.value).toBe('١٤٠٣/٠٥/١٢ ١٤:٣٠');
      expect(date.value).toBe('2024-08-02T14:30');

      input.setAttribute('digits', 'latn');
      flushBehaviors();
      expect(input.value).toBe('1403/05/12 14:30');
    });

    it('takes Persian or Arabic digits in the time fields', () => {
      const { date, trigger, popup } = render('time value="2024-08-02T09:05"');
      trigger.click();
      const hour = popup.querySelector<HTMLInputElement>('[kp-date-time-part="hour"]')!;
      hour.focus();
      hour.value = '١٧';
      hour.dispatchEvent(new Event('input', { bubbles: true }));
      expect(date.value).toBe('2024-08-02T17:05');
    });

    it('uses Arabic digits in a locale that asks for them', () => {
      const ar: KpLocale = { ...en, code: 'ar', dir: 'rtl', digits: 'arab' };
      setLocale(ar);
      const { input } = render('value="2024-08-02"', '');
      expect(input.value).toBe('٢٠٢٤/٠٨/٠٢');
    });
  });

  describe('with time', () => {
    it('reads a typed date and time into a local ISO date-time, adding the space and colon while typing', () => {
      const { input, date } = render('time');
      type(input, '1403/05/12');
      expect(input.value).toBe('1403/05/12 ');
      type(input, '1403/05/12 14');
      expect(input.value).toBe('1403/05/12 14:');
      type(input, '۱۴۰۳/۰۵/۱۲ ۱۴:۳۰');
      expect(date.value).toBe('2024-08-02T14:30');
      expect(date.date).toEqual(new Date(2024, 7, 2, 14, 30));
    });

    it('takes midnight when the time is left out, and writes it in full on blur', () => {
      const { input, date } = render('time');
      type(input, '1403/05/12');
      input.dispatchEvent(new Event('blur'));
      expect(date.value).toBe('2024-08-02T00:00');
      expect(input.value).toBe('1403/05/12 00:00');
    });

    it('shows values set by code, with seconds when asked, and drops the time without the attribute', () => {
      const { input, date } = render('time="seconds" value="2024-08-02T09:05:07"');
      expect(input.value).toBe('1403/05/12 09:05:07');
      date.setValue(new Date(2024, 7, 2, 18, 0, 30));
      expect(date.value).toBe('2024-08-02T18:00:30');
      input.removeAttribute('time');
      flushBehaviors();
      expect(input.value).toBe('1403/05/12');
      expect(date.value).toBe('2024-08-02');
    });

    it('reports a bad time and checks min and max with their time', () => {
      const { input } = render('time min="2024-08-02T08:00" max="2024-08-02"');
      type(input, '1403/05/12 25:00');
      expect(input.validationMessage).toBe(fa.text.invalidTime);
      type(input, '1403/05/12 07:59');
      expect(input.validationMessage).toBe('مقدار باید حداقل ۱۴۰۳/۰۵/۱۲ ۰۸:۰۰ باشد');
      type(input, '1403/05/12 23:59'); // a max without a time includes its whole day
      expect(input.validity.valid).toBe(true);
      type(input, '1403/05/13 00:00');
      expect(input.validationMessage).toBe('مقدار باید حداکثر ۱۴۰۳/۰۵/۱۲ ۲۳:۵۹ باشد');
    });

    it('keeps the popup open when a day is picked, sets the time with its fields, and closes on Done', () => {
      const { input, date, trigger, popup } = render('time value="2024-08-02T14:30"');
      const onChange = vi.fn();
      input.addEventListener('change', onChange);
      trigger.click();
      const row = popup.querySelector<HTMLElement>('[kp-date-time]')!;
      const hour = popup.querySelector<HTMLInputElement>('[kp-date-time-part="hour"]')!;
      const minute = popup.querySelector<HTMLInputElement>('[kp-date-time-part="minute"]')!;
      expect(row.hidden).toBe(false);
      expect(popup.querySelector<HTMLInputElement>('[kp-date-time-part="second"]')!.hidden).toBe(true);
      expect([hour.value, minute.value]).toEqual(['14', '30']);
      expect(hour.getAttribute('aria-label')).toBe(fa.text.hour);
      expect(popup.querySelector('[kp-date-today]')!.textContent).toBe(fa.text.now);

      popup.querySelector<HTMLButtonElement>(`[data-day="${dayFromIso('2024-08-05')}"]`)!.click();
      expect(date.value).toBe('2024-08-05T14:30');
      expect(popup.hidden).toBe(false);
      expect(document.activeElement!.getAttribute('data-day')).toBe(String(dayFromIso('2024-08-05')));

      key(hour, 'ArrowUp');
      expect(date.value).toBe('2024-08-05T15:30');
      key(minute, 'ArrowDown');
      key(minute, 'ArrowDown');
      expect(date.value).toBe('2024-08-05T15:28');
      minute.value = '5';
      minute.dispatchEvent(new Event('input', { bubbles: true }));
      expect(date.value).toBe('2024-08-05T15:28'); // one digit: still typing
      minute.value = '45';
      minute.dispatchEvent(new Event('input', { bubbles: true }));
      expect(date.value).toBe('2024-08-05T15:45');
      expect(input.value).toBe('1403/05/15 15:45');
      expect(onChange).toHaveBeenCalledTimes(5);

      popup.querySelector<HTMLButtonElement>('[kp-date-done]')!.click();
      expect(popup.hidden).toBe(true);
      expect(document.activeElement).toBe(input);
    });

    it('moves focus to the next time field once one is complete, and to OK after the last', async () => {
      const { date, trigger, popup } = render('time="seconds" value="2024-08-02T00:00:00"');
      trigger.click();
      const part = (name: string) => popup.querySelector<HTMLInputElement>(`[kp-date-time-part="${name}"]`)!;
      const typeInto = async (input: HTMLInputElement, text: string) => {
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve));
      };
      part('hour').focus();
      await typeInto(part('hour'), '1');
      expect(document.activeElement).toBe(part('hour')); // 1 can still become 10 to 19
      await typeInto(part('hour'), '14');
      expect(document.activeElement).toBe(part('minute'));
      await typeInto(part('minute'), '7'); // no minute starts with 7: it is 07
      expect(document.activeElement).toBe(part('second'));
      await typeInto(part('second'), '05');
      expect(document.activeElement).toBe(popup.querySelector('[kp-date-done]'));
      expect(date.value).toBe('2024-08-02T14:07:05');
    });

    it('picks the current moment with Now', () => {
      vi.useFakeTimers({ now: new Date(2024, 7, 2, 9, 41, 12), toFake: ['Date'] });
      const { date, trigger, popup } = render('time');
      trigger.click();
      popup.querySelector<HTMLButtonElement>('[kp-date-today]')!.click();
      expect(date.value).toBe('2024-08-02T09:41');
      expect(popup.hidden).toBe(true);
    });
  });
});
