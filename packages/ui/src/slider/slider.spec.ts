import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpSlider } from './slider';

beforeAll(() => defineBehavior(KpSlider));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(attributes: string) {
  document.body.innerHTML = `<div><input type="range" kp-slider id="share" ${attributes}><output for="share"></output></div>`;
  flushBehaviors();
  const input = document.querySelector('input')!;
  return { input, behavior: getBehavior(input, KpSlider)!, output: document.querySelector('output')! };
}

describe('kp-slider', () => {
  it('fills the track up to the value, also when code sets it', () => {
    const { input, output } = render('min="0" max="200" value="50"');
    expect(input.style.getPropertyValue('--_slider-fill')).toBe('25.000%');
    expect(output.value).toBe('50');

    input.value = '200';
    expect(input.style.getPropertyValue('--_slider-fill')).toBe('100.000%');
    input.value = '100';
    input.dispatchEvent(new Event('input'));
    expect(input.style.getPropertyValue('--_slider-fill')).toBe('50.000%');
  });

  it('draws ticks for a few steps only', () => {
    const { input } = render('min="0" max="100" step="10" ticks');
    expect(input.hasAttribute('data-ticks')).toBe(true);
    expect(input.style.getPropertyValue('--_slider-ticks')).toBe('10');
    input.setAttribute('step', '1');
    flushBehaviors();
    expect(input.hasAttribute('data-ticks')).toBe(false);
  });

  it('shows the value in a bubble, in the locale digits, and removes it', () => {
    setLocale(fa);
    const { input } = render('min="0" max="100" value="40" show-value');
    const bubble = () => document.querySelector('[kp-slider-value]');
    expect(bubble()!.textContent).toBe('۴۰');
    expect(input.nextElementSibling).toBe(bubble());
    input.removeAttribute('show-value');
    flushBehaviors();
    expect(bubble()).toBeNull();
  });
});
