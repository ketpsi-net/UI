import { dayFromIso, defineBehavior, en, flushBehaviors, getBehavior, getCalendar, setLocale, setPropertySilently } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpDate } from './date';
import { KpDateRange, presetRange } from './date-range';

beforeAll(() => {
  defineBehavior(KpDate);
  defineBehavior(KpDateRange);
});
beforeEach(() => setLocale(fa));
afterEach(() => {
  vi.useRealTimers();
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

async function render(attributes = '', values = { from: '', to: '' }) {
  document.body.innerHTML = `
    <form digits="latn" dir="rtl">
      <fieldset kp-date-range ${attributes}>
        <input type="text" kp-date name="from" value="${values.from}">
        <input type="text" kp-date name="to" value="${values.to}">
      </fieldset>
    </form>`;
  flushBehaviors();
  await Promise.resolve(); // the range links its dates in a microtask
  const [from, to] = [...document.querySelectorAll<HTMLInputElement>('input[kp-date]')] as [HTMLInputElement, HTMLInputElement];
  const host = document.querySelector<HTMLElement>('[kp-date-range]')!;
  return { host, from, to, range: getBehavior(host, KpDateRange)!, start: getBehavior(from, KpDate)!, end: getBehavior(to, KpDate)! };
}

function type(input: HTMLInputElement, text: string) {
  setPropertySilently(input, 'value', text);
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
}

describe('kp-date-range', () => {
  it('keeps the end on or after the start, with the other date in the message', async () => {
    const { from, to } = await render();
    type(from, '1403/05/12');
    type(to, '1403/05/01');
    expect(to.validity.customError).toBe(true);
    expect(to.validationMessage).toContain('۱۴۰۳/۰۵/۱۲'); // messages use the locale's digits
    expect(from.validationMessage).toContain('۱۴۰۳/۰۵/۰۱'); // the pair is wrong: both say so

    type(to, '1403/05/12'); // the same day is a range of one day
    expect(to.validity.valid).toBe(true);
    expect(from.validity.valid).toBe(true);
    type(from, '1403/06/01'); // the start after the end: both dates say so, each with the other's date
    expect(from.validationMessage).toContain('۱۴۰۳/۰۵/۱۲');
    expect(to.validationMessage).toContain('۱۴۰۳/۰۶/۰۱');
  });

  it('keeps the tighter of its own min and the start, and follows values set from code', async () => {
    const { to, end } = await render('', { from: '', to: '' });
    to.setAttribute('min', '2024-08-10');
    const from = document.querySelector<HTMLInputElement>('input[name=from]')!;
    from.value = '2024-08-01';
    await Promise.resolve();
    expect(end.minDay).toBe(dayFromIso('2024-08-10'));
    from.value = '2024-08-20';
    await Promise.resolve();
    expect(end.minDay).toBe(dayFromIso('2024-08-20'));
  });

  it('marks the range in both calendars and disables days before the start in the end calendar', async () => {
    const { start, end } = await render('', { from: '2024-08-02', to: '2024-08-05' }); // 1403/05/12 – 1403/05/15
    end.open();
    const popup = document.querySelectorAll<HTMLElement>('[kp-date-popup]')[1]!;
    const cell = (iso: string) => popup.querySelector(`button[data-day="${dayFromIso(iso)}"]`)!.parentElement!;
    expect(cell('2024-08-02').getAttribute('data-range')).toBe('start');
    expect(cell('2024-08-03').getAttribute('data-range')).toBe('inside');
    expect(cell('2024-08-05').getAttribute('data-range')).toBe('end');
    expect(cell('2024-08-06').hasAttribute('data-range')).toBe(false);
    expect(cell('2024-08-01').querySelector('button')!.getAttribute('aria-disabled')).toBe('true');
    end.close();
    start.open();
    const startPopup = document.querySelectorAll<HTMLElement>('[kp-date-popup]')[0]!;
    expect(startPopup.querySelector(`button[data-day="${dayFromIso('2024-08-04')}"]`)!.parentElement!.getAttribute('data-range')).toBe('inside');
  });

  it('opens the end calendar after the start is picked while the end is empty', async () => {
    const { start, end } = await render();
    start.open();
    const day = document.querySelectorAll<HTMLElement>('[kp-date-popup]')[0]!.querySelector<HTMLButtonElement>('button[data-day]')!;
    day.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(start.isOpen).toBe(false);
    expect(end.isOpen).toBe(true);
    expect(document.querySelectorAll('[kp-date-popup]')[1]!.contains(document.activeElement)).toBe(true); // its grid has focus
  });

  it('shows localized quick picks that set both dates in the locale calendar and fire input and change', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2024, 7, 2)); // 1403/05/12, a Friday
    const { host, from, to } = await render('presets="month last-month week"');
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('[kp-date-range-presets] button')];
    expect(buttons.map(button => button.textContent)).toEqual(['این هفته', 'این ماه', 'ماه گذشته']);
    const changes = vi.fn();
    host.addEventListener('change', changes);

    buttons[1]!.click(); // Mordad 1403: 31 days
    expect([from.value, to.value]).toEqual(['1403/05/01', '1403/05/31']);
    expect(new FormData(host.closest('form')!).get('to')).toBe('1403/05/31');
    expect(getBehavior(to, KpDate)!.value).toBe('2024-08-21');
    expect(changes).toHaveBeenCalledTimes(2);
    expect(buttons[1]!.getAttribute('aria-pressed')).toBe('true');

    buttons[0]!.click(); // the Persian week starts on Saturday
    expect([from.value, to.value]).toEqual(['1403/05/06', '1403/05/12']);
    expect(buttons[1]!.getAttribute('aria-pressed')).toBe('false');

    setLocale(en);
    expect([...host.querySelectorAll('[kp-date-range-presets] button')].map(button => button.textContent)).toEqual(['This week', 'This month', 'Last month']);
  });

  it('computes quick picks in any calendar', () => {
    const day = dayFromIso('2024-03-10')!;
    const gregory = getCalendar('gregory');
    expect(presetRange('last-month', gregory, day)).toEqual({ start: dayFromIso('2024-02-01'), end: dayFromIso('2024-02-29') });
    expect(presetRange('year', gregory, day)).toEqual({ start: dayFromIso('2024-01-01'), end: dayFromIso('2024-12-31') });
    // Esfand 1402 → Farvardin 1402 … Esfand 1402.
    expect(presetRange('year', getCalendar('persian'), day)).toEqual({ start: dayFromIso('2023-03-21'), end: dayFromIso('2024-03-19') });
  });

  it('starts the range at 00:00 and ends it at 23:59 with time, and unlinks when removed', async () => {
    document.body.innerHTML = `<div kp-date-range><input type="text" kp-date time><input type="text" kp-date time></div>`;
    flushBehaviors();
    await Promise.resolve();
    const host = document.querySelector<HTMLElement>('[kp-date-range]')!;
    const range = getBehavior(host, KpDateRange)!;
    range.setRange('2024-08-02', '2024-08-03');
    expect(range.value).toEqual({ start: '2024-08-02T00:00', end: '2024-08-03T23:59' });
    host.removeAttribute('kp-date-range');
    flushBehaviors();
    expect(range.start).toBeNull();
    expect(getBehavior(document.querySelectorAll('input')[1]!, KpDate)!.rangeLink).toBeNull();
  });
});
