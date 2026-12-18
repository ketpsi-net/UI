import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpRangeSlider } from './range-slider';

beforeAll(() => defineBehavior(KpRangeSlider));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(attributes: string, inputs = '<input type="range" name="from"><input type="range" name="to">') {
  document.body.innerHTML = `<form><div kp-range-slider ${attributes}>${inputs}</div></form>`;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-range-slider]')!;
  const [low, high] = [...host.querySelectorAll('input')] as [HTMLInputElement, HTMLInputElement];
  return { host, low, high, behavior: getBehavior(host, KpRangeSlider)! };
}

function move(input: HTMLInputElement, value: number) {
  input.value = String(value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('kp-range-slider', () => {
  it('copies min, max and step to both inputs and starts them at the two ends', () => {
    const { low, high, behavior } = render('min="0" max="1000" step="50"');
    expect([low.min, low.max, low.step, high.min, high.max, high.step]).toEqual(['0', '1000', '50', '0', '1000', '50']);
    expect(behavior.values).toEqual([0, 1000]);
  });

  it('keeps values written on the inputs and fills the track between them', () => {
    const { host, behavior } = render('min="0" max="200"', '<input type="range" value="50"><input type="range" value="150">');
    expect(behavior.values).toEqual([50, 150]);
    expect(host.style.getPropertyValue('--_range-from')).toBe('25.000%');
    expect(host.style.getPropertyValue('--_range-to')).toBe('75.000%');
  });

  it('stops a thumb at the other one, and min-gap before it', () => {
    const { low, high, behavior, host } = render('min="0" max="100"', '<input type="range" value="20"><input type="range" value="60">');
    move(low, 80);
    expect(behavior.values).toEqual([60, 60]);
    move(high, 10);
    expect(behavior.values).toEqual([60, 60]);

    // A new gap moves the low thumb down; then neither thumb can come closer than the gap.
    host.setAttribute('min-gap', '10');
    flushBehaviors();
    expect(behavior.values).toEqual([50, 60]);
    move(high, 30);
    expect(behavior.values).toEqual([50, 60]);
    move(low, 90);
    expect(behavior.values).toEqual([50, 60]);
  });

  it('puts the low thumb on top when the thumbs meet in the upper half', () => {
    const { low, high } = render('min="0" max="100"', '<input type="range" value="20"><input type="range" value="90">');
    move(low, 95);
    expect(low.hasAttribute('data-above')).toBe(true);
    move(high, 100);
    move(low, 10);
    move(high, 10);
    expect(low.hasAttribute('data-above')).toBe(false);
  });

  it('submits both values under their own names and goes back to them on reset', async () => {
    const { low, high, host, behavior } = render('min="0" max="100"', '<input type="range" name="from" value="20"><input type="range" name="to" value="60">');
    move(low, 40);
    move(high, 70);
    const data = new FormData(host.closest('form')!);
    expect([data.get('from'), data.get('to')]).toEqual(['40', '70']);
    host.closest('form')!.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(behavior.values).toEqual([20, 60]);
    expect(host.style.getPropertyValue('--_range-from')).toBe('20.000%');
  });

  it('names each thumb for its end in the locale, unless the app named it', () => {
    const { low, high, host } = render('', '<input type="range"><input type="range" aria-label="Up to">');
    expect(host.getAttribute('role')).toBe('group');
    expect(low.getAttribute('aria-label')).toBe('Minimum');
    expect(high.getAttribute('aria-label')).toBe('Up to');
    setLocale(fa);
    expect(low.getAttribute('aria-label')).toBe('کمینه');
    expect(high.getAttribute('aria-label')).toBe('Up to');
  });

  it('disables both thumbs with disabled on the host', () => {
    const { low, high, host } = render('disabled');
    expect([low.disabled, high.disabled]).toEqual([true, true]);
    host.removeAttribute('disabled');
    flushBehaviors();
    expect([low.disabled, high.disabled]).toEqual([false, false]);
  });

  it('shows the values in bubbles in the locale digits, and ticks at every step', () => {
    setLocale(fa);
    const { host, low } = render('min="0" max="100" step="10" show-value ticks', '<input type="range" value="20"><input type="range" value="80">');
    const bubbles = [...host.querySelectorAll('[kp-slider-value]')].map(bubble => bubble.textContent);
    expect(bubbles).toEqual(['۲۰', '۸۰']);
    expect(host.hasAttribute('data-ticks')).toBe(true);
    expect(host.style.getPropertyValue('--_range-ticks')).toBe('10');
    move(low, 30);
    expect(host.querySelector('[kp-slider-value]')!.textContent).toBe('۳۰');
    host.removeAttribute('show-value');
    flushBehaviors();
    expect(host.querySelector('[kp-slider-value]')).toBeNull();
  });

  it('follows values set by code', () => {
    const { host, high } = render('min="0" max="100"');
    high.value = '50';
    expect(host.style.getPropertyValue('--_range-to')).toBe('50.000%');
  });
});
