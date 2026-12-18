import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpRating } from './rating';

beforeAll(() => defineBehavior(KpRating));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = `<form>${html}</form>`;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-rating]')!;
  const inputs = () => [...host.querySelectorAll('input')];
  return { host, form: document.querySelector('form')!, rating: getBehavior(host, KpRating)!, inputs };
}

describe('kp-rating', () => {
  it('generates one radio per star with localized names, the first value checked, and submits the value', () => {
    const { rating, inputs, form } = render(`<fieldset kp-rating name="score" max="4" value="3"><legend>Score</legend></fieldset>`);
    expect(inputs().map(input => input.value)).toEqual(['1', '2', '3', '4']);
    expect(inputs().every(input => input.name === 'score')).toBe(true);
    expect(inputs()[1]!.getAttribute('aria-label')).toBe('2 of 4');
    expect(rating.value).toBe(3);
    expect(getFormValue(form)).toEqual({ score: '3' });
    inputs()[0]!.click();
    expect(rating.value).toBe(1);
  });

  it('defaults to five stars, gets a name when none is given and names the stars in the locale\'s digits', () => {
    setLocale(fa);
    const { inputs } = render(`<fieldset kp-rating></fieldset>`);
    expect(inputs()).toHaveLength(5);
    expect(new Set(inputs().map(input => input.name)).size).toBe(1);
    expect(inputs()[2]!.name).not.toBe('');
    expect(inputs()[2]!.getAttribute('aria-label')).toBe('۳ از ۵');
    setLocale(en);
    expect(inputs()[2]!.getAttribute('aria-label')).toBe('3 of 5');
  });

  it('rebuilds on max, sets the value from the attribute and from code', () => {
    const { host, rating, inputs } = render(`<fieldset kp-rating name="s" value="2"></fieldset>`);
    host.setAttribute('max', '3');
    flushBehaviors();
    expect(inputs()).toHaveLength(3);
    expect(rating.value).toBe(2);
    host.setAttribute('value', '3');
    flushBehaviors();
    expect(rating.value).toBe(3);
    rating.value = 1;
    expect(inputs().map(input => input.checked)).toEqual([true, false, false]);
    rating.value = null;
    expect(rating.value).toBeNull();
    rating.value = 9;
    expect(rating.value).toBeNull();
  });

  it('uses radios the author wrote and does not generate any', () => {
    const { host, rating, inputs } = render(`
      <fieldset kp-rating>
        <label><input type="radio" name="q" value="1"></label>
        <label><input type="radio" name="q" value="2" aria-label="Good"></label>
        <label><input type="radio" name="q" value="3"> Great</label>
      </fieldset>`);
    expect(inputs()).toHaveLength(3);
    expect(inputs()[0]!.getAttribute('aria-label')).toBe('1 of 3');
    expect(inputs()[1]!.getAttribute('aria-label')).toBe('Good');
    expect(inputs()[2]!.hasAttribute('aria-label')).toBe(false);
    host.setAttribute('max', '8');
    flushBehaviors();
    expect(inputs()).toHaveLength(3);
    inputs()[2]!.click();
    expect(rating.value).toBe(3);
  });

  it('clears when the chosen star is clicked or Delete is pressed, with events, unless required', () => {
    const { host, rating, inputs } = render(`<fieldset kp-rating name="s" value="2"></fieldset>`);
    const changes: string[] = [];
    host.addEventListener('change', () => changes.push(String(rating.value)));
    inputs()[1]!.click();
    expect(rating.value).toBeNull();
    expect(changes).toContain('null');
    inputs()[3]!.click();
    expect(rating.value).toBe(4);
    inputs()[3]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }));
    expect(rating.value).toBeNull();

    host.setAttribute('required', '');
    flushBehaviors();
    inputs()[1]!.click();
    inputs()[1]!.click();
    expect(rating.value).toBe(2);
    inputs()[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }));
    expect(rating.value).toBe(2);
  });

  it('asks for a rating with required, in the locale, until one is chosen', () => {
    setLocale(fa);
    const { host, rating, inputs } = render(`<fieldset kp-rating required name="s"></fieldset>`);
    expect(inputs()[0]!.validationMessage).toBe(fa.text.required);
    inputs()[2]!.click();
    expect(inputs()[0]!.validity.valid).toBe(true);
    rating.value = null;
    expect(inputs()[0]!.validity.valid).toBe(false);
    host.removeAttribute('required');
    flushBehaviors();
    flushBehaviors();
    inputs()[0]!.click();
    inputs()[0]!.click();
    expect(inputs()[0]!.validity.valid).toBe(true);
  });

  it('shows the value but changes nothing when readonly', () => {
    const { rating, inputs, host } = render(`<fieldset kp-rating name="s" value="2" readonly></fieldset>`);
    inputs()[3]!.click();
    expect(rating.value).toBe(2);
    inputs()[1]!.click();
    expect(rating.value).toBe(2);
    const down = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    inputs()[1]!.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    host.removeAttribute('readonly');
    flushBehaviors();
    inputs()[3]!.click();
    expect(rating.value).toBe(4);
  });

  it('disables the stars with disabled on a div, and gives it a radiogroup role', () => {
    const { host, inputs } = render(`<div kp-rating name="s" disabled aria-label="Score"></div>`);
    expect(host.getAttribute('role')).toBe('radiogroup');
    expect(inputs().every(input => input.disabled)).toBe(true);
    host.removeAttribute('disabled');
    flushBehaviors();
    expect(inputs().some(input => input.disabled)).toBe(false);
  });

  it('restores the initial value on form reset', async () => {
    const { rating, inputs, form } = render(`<fieldset kp-rating name="s" value="2"></fieldset>`);
    inputs()[4]!.click();
    form.reset();
    await Promise.resolve();
    expect(rating.value).toBe(2);
    inputs()[1]!.click();
    expect(rating.value).toBeNull();
  });
});
