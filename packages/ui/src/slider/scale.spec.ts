import { defineBehavior, en, flushBehaviors, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpRangeSlider } from '../range-slider/range-slider';
import { formatValue, fractionAt, renderTickLabels, snapValue, trackX } from './scale';
import { KpSlider } from './slider';

beforeAll(() => {
  defineBehavior(KpSlider);
  defineBehavior(KpRangeSlider);
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const track = { x: 10, width: 216, thumb: 16, rtl: false };

describe('slider scale', () => {
  it('maps between fractions and the thumb middle, mirrored in RTL', () => {
    expect(trackX(track, 0)).toBe(18);
    expect(trackX(track, 1)).toBe(218);
    expect(trackX({ ...track, rtl: true }, 0)).toBe(218);
    expect(fractionAt(track, 118)).toBe(0.5);
    expect(fractionAt(track, 0)).toBe(0);
    expect(fractionAt({ ...track, rtl: true }, 68)).toBe(0.75);
  });

  it('snaps to the step and formats with the step decimals', () => {
    const range = { min: 0, max: 1, step: 0.25 };
    expect(snapValue(range, 0.3)).toBe(0.25);
    expect(snapValue({ min: 0, max: 1000, step: 50 }, 0.99)).toBe(1000);
    expect(formatValue(0.5, range, 'latn')).toBe('0.50');
    expect(formatValue(40, { min: 0, max: 100, step: 10 }, 'arabext')).toBe('۴۰');
  });

  it('labels every step that fits, on round steps when they do not all fit', () => {
    const scale = document.createElement('span');
    renderTickLabels(scale, { min: 0, max: 100, step: 10 }, { x: 0, width: 516, thumb: 16, rtl: false }, 'latn');
    expect([...scale.children].map(label => label.textContent)).toEqual(['0', '10', '20', '30', '40', '50', '60', '70', '80', '90', '100']);
    expect((scale.children[5] as HTMLElement).style.left).toBe('258px');
    renderTickLabels(scale, { min: 0, max: 100, step: 1 }, { x: 0, width: 216, thumb: 16, rtl: false }, 'latn');
    expect([...scale.children].map(label => label.textContent)).toEqual(['0', '20', '40', '60', '80', '100']);
    renderTickLabels(scale, { min: 0, max: 10, step: 3 }, { x: 0, width: 516, thumb: 16, rtl: false }, 'latn');
    expect([...scale.children].map(label => label.textContent)).toEqual(['0', '3', '6', '9']);
  });

  it('adds tick-labels and hover-value to kp-slider and takes them away', () => {
    setLocale(fa);
    document.body.innerHTML = '<div><input type="range" kp-slider min="0" max="100" step="10" value="40" tick-labels hover-value></div>';
    const input = document.querySelector('input')!;
    input.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 216, height: 20 });
    flushBehaviors();
    input.dispatchEvent(new Event('input'));
    const scale = document.querySelector('[kp-slider-scale]')!;
    expect(scale.getAttribute('aria-hidden')).toBe('true');
    expect(scale.firstElementChild!.textContent).toBe('۰');
    expect(input.parentElement!.style.position).toBe('relative');

    input.dispatchEvent(new PointerEvent('pointermove', { clientX: 108, pointerType: 'mouse' }));
    const hint = document.querySelector<HTMLElement>('[kp-slider-hint]')!;
    expect(hint.textContent).toBe('۵۰');
    expect(hint.hasAttribute('data-shown')).toBe(true);
    input.dispatchEvent(new PointerEvent('pointerleave'));
    expect(hint.hasAttribute('data-shown')).toBe(false);
    input.dispatchEvent(new PointerEvent('pointermove', { clientX: 20, pointerType: 'touch' }));
    expect(hint.textContent).toBe('۵۰');

    input.removeAttribute('tick-labels');
    input.removeAttribute('hover-value');
    flushBehaviors();
    expect(document.querySelector('[kp-slider-scale], [kp-slider-hint]')).toBeNull();
    expect(input.parentElement!.style.position).toBe('');
  });

  it('adds tick-labels and hover-value to kp-range-slider', () => {
    document.body.innerHTML = '<div kp-range-slider min="0" max="1000" step="50" tick-labels hover-value><input type="range"><input type="range"></div>';
    const host = document.querySelector<HTMLElement>('[kp-range-slider]')!;
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 218 });
    host.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 218, height: 20 });
    flushBehaviors();
    host.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true }));
    const labels = [...host.querySelectorAll('[kp-slider-scale] > span')].map(label => label.textContent);
    expect(labels[0]).toBe('0');
    expect(labels.at(-1)).toBe('1000');
    host.dispatchEvent(new PointerEvent('pointermove', { clientX: 9 + 0.3 * 200, pointerType: 'mouse' }));
    expect(host.querySelector('[kp-slider-hint]')!.textContent).toBe('300');
  });
});
